import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,History,Loader2,RefreshCw} from 'lucide-react';
import {useAppLocale} from '../../lib/locale';
import {FEATURE_AUDIT_PAGE_SIZE,loadFeatureAdmin,setFeatureState,setFeatureGrant,type FeatureAdminSnapshot,type FeatureAudit} from '../../lib/featureFlagsAdminApi';
import type {AdminUserListItem} from '../../types';
import GoldAiAdminPanel from './GoldAiAdminPanel';

type Change={kind:'global'|'individual';actor:string;feature:string;label:string;userId:string|null;userLabel:string;enabled:boolean;readKey:string};
type Loaded={key:string;data:FeatureAdminSnapshot};
const actionButton='rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const userName=(u:AdminUserListItem)=>u.currentUsername||u.email||u.userId;

// The parent exposes this section only to the owner. Every server read/write
// independently checks the owner role; the prop is not an authorization boundary.
export default function FeatureFlagsAdminCenter({users,usersLoading=false,initialUserId=null,initialFeatureKey=null}:{users:AdminUserListItem[];usersLoading?:boolean;initialUserId?:string|null;initialFeatureKey?:string|null}){
 const eu=useAppLocale()==='eu';
 const t=(es:string,basque:string)=>eu?basque:es;
 const [featureKey,setFeatureKey]=useState<string|null>(initialFeatureKey);
 const [selected,setSelected]=useState(initialUserId??'');
 const [page,setPage]=useState(0);
 const [revision,setRevision]=useState(0);
 const [loaded,setLoaded]=useState<Loaded|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [failedKey,setFailedKey]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [pending,setPending]=useState<Change|null>(null);
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 // Reuse the current page of the real, searchable student list. A selection
 // that leaves the page is no longer actionable. Self is explicitly opt-in.
 const actorId=loaded?.data.actorId??null;
 const chosen=selected==='self'?actorId:users.some(u=>u.userId===selected)?selected:null;
 const targetId=usersLoading?null:chosen;
 const readKey=JSON.stringify([featureKey,targetId,page,revision]);
 const snapshot=loaded?.key===readKey&&loaded.data.targetUserId===targetId?loaded.data:null;
 const reading=!snapshot&&failedKey!==readKey;
 const feature=snapshot?.feature;
 const userLabel=selected==='self'?t('Mi cuenta','Nire kontua'):users.find(u=>u.userId===targetId)?userName(users.find(u=>u.userId===targetId)!):'';
 const currentPending=pending?.readKey===readKey?pending:null;
 const gold=feature?.feature_key==='gold_learning';
 const memory=(feature?.feature_key??initialFeatureKey)==='memory_learning';
 const limitReached=!!(gold&&snapshot&&snapshot.grantCount>=1&&!snapshot.granted);
 const cannotActivate=!!(gold&&snapshot&&!feature?.enabled&&snapshot.grantCount!==1);
 useEffect(()=>{
   let active=true;
   setError(null);setFailedKey(null);setPending(null);
   void loadFeatureAdmin(featureKey,targetId,page).then(data=>{
     if(!active)return;
     // A changed target must never be treated as the current selection.
     if(selected==='self'&&targetId&&data.actorId!==targetId){setSelected('');setLoaded(null);return;}
     if(data.targetUserId!==targetId){setFailedKey(readKey);setError('Lectura no coincidente.');return;}
     setLoaded({key:readKey,data});
   },()=>{
     if(active){setFailedKey(readKey);setError(t('No se ha podido cargar la configuración experimental.','Ezin izan da konfigurazio esperimentala kargatu.'));}
   });
   return()=>{active=false;};
 },[featureKey,targetId,page,revision,readKey]);
 const reload=()=>{setPending(null);setRevision(n=>n+1);};
 const queue=(kind:Change['kind'])=>{
   if(!snapshot||!feature||busy||lock.current||(kind==='individual'&&(!targetId||usersLoading||limitReached))||(kind==='global'&&cannotActivate))return;
   setNotice(null);
   setPending({kind,actor:snapshot.actorId,feature:feature.feature_key,label:feature.label,userId:kind==='individual'?targetId:null,userLabel,enabled:kind==='global'?!feature.enabled:!snapshot.granted,readKey});
 };
 const apply=async()=>{
   const action=currentPending;
   if(!action||!snapshot||!feature||lock.current||busy||action.actor!==snapshot.actorId||action.feature!==feature.feature_key||(action.kind==='individual'&&(action.userId!==targetId||!targetId||usersLoading)))return;
   lock.current=true;setBusy(true);setError(null);setNotice(null);setPending(null);
   try{
     if(action.kind==='global')await setFeatureState(action.actor,action.feature,action.enabled);
     else await setFeatureGrant(action.actor,action.feature,action.userId!,action.enabled);
     if(alive.current)setNotice(t('Cambio confirmado por el servidor.','Zerbitzariak aldaketa baieztatu du.'));
   }catch{
     if(alive.current)setNotice(t('No se ha podido confirmar el cambio. Consulta el estado actualizado antes de repetirlo.','Ezin izan da aldaketa baieztatu. Egiaztatu egoera berriro saiatu aurretik.'));
   }finally{
     lock.current=false;
     if(alive.current){setBusy(false);reload();}
   }
 };
 const auditLabel=(a:FeatureAudit)=>{
   if(a.action==='feature_created')return t('Funcionalidad registrada','Funtzionalitatea erregistratuta');
   if(a.action==='feature_removed')return t('Funcionalidad retirada','Funtzionalitatea kenduta');
   if(a.action==='grant_removed')return t('Autorización eliminada','Baimena ezabatuta');
   if(a.action==='feature_changed')return a.new_enabled?t('Activación global','Aktibazio globala'):t('Desactivación global','Desaktibazio globala');
   return a.new_enabled?t('Autorización concedida','Baimena emanda'):t('Autorización revocada / desactivada','Baimena kenduta / desaktibatuta');
 };
 const identity=(id:string|null)=>id===null?t('Sistema','Sistema'):id===snapshot?.actorId?t('Mi cuenta','Nire kontua'):users.find(u=>u.userId===id)?userName(users.find(u=>u.userId===id)!):id;
 const auditDate=(s:string)=>{const d=new Date(s);return Number.isFinite(d.getTime())?d.toLocaleString(eu?'eu-ES':'es-ES'):'—';};
 return <section aria-label={t('Funcionalidades experimentales','Funtzionalitate esperimentalak')} className="rounded-3xl border border-indigo-100 bg-white p-5 shadow-sm space-y-4 sm:p-6">
   <div className="flex flex-wrap items-start justify-between gap-3">
     <div><h3 className="flex items-center gap-2 text-lg font-black text-indigo-900"><ShieldCheck size={22} aria-hidden="true"/>{memory?t('Permisos MEMORIA','MEMORIA baimenak'):t('Permisos GOLD-LEARNING','GOLD-LEARNING baimenak')}</h3>
     <p className="mt-1 text-sm text-slate-600">{memory?t('Selecciona los alumnos que podrán utilizar MEMORIA, concede su permiso individual y habilita el módulo globalmente. Puedes retirar el acceso en cualquier momento.','Hautatu MEMORIA erabiliko duten ikasleak, eman banakako baimena eta gaitu modulua globalki. Baimena edozein unetan ken dezakezu.'):t('1. Selecciona un alumno con acceso C1. 2. Concede su permiso individual. 3. Activa el piloto cuando esté autorizado.','1. Hautatu C1 sarbidea duen ikaslea. 2. Eman banakako baimena. 3. Aktibatu pilotua baimena emandakoan.')}</p></div>
     <button type="button" className={actionButton} onClick={reload} disabled={busy||reading}><RefreshCw size={15} className="inline mr-2" aria-hidden="true"/>{t('Actualizar permisos','Baimenak eguneratu')}</button>
   </div>
   {notice&&<p role="status" className="text-sm text-slate-700">{notice}</p>}
   {reading?<p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin"/>{t('Consultando permisos…','Baimenak kontsultatzen…')}</p>:error?<div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error} <button type="button" className={actionButton} onClick={reload}>{t('Reintentar','Saiatu berriro')}</button></div>:!feature?<p className="text-sm text-slate-600">{t('No hay funcionalidades registradas.','Ez dago erregistratutako funtzionalitaterik.')}</p>:<>
     <label className="block text-xs font-bold text-slate-600">{t('Funcionalidad','Funtzionalitatea')}
       <select aria-label={t('Funcionalidad','Funtzionalitatea')} value={feature.feature_key} disabled={busy} onChange={e=>{setFeatureKey(e.target.value);setPage(0);setPending(null);setNotice(null);}} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
         {snapshot.flags.map(f=><option key={f.feature_key} value={f.feature_key}>{f.label}</option>)}
       </select>
     </label>
     <div className="grid gap-3 sm:grid-cols-2">
       <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-600">{t('Estado global','Egoera globala')}</p><p className="mt-1 text-xl font-black text-slate-900">{feature.enabled?t('Habilitada','Gaituta'):t('Deshabilitada','Desgaituta')}</p>
         <button type="button" className={actionButton+' mt-3'} disabled={busy||cannotActivate} onClick={()=>queue('global')}>{feature.enabled?t('Desactivar globalmente','Globalki desgaitu'):t('Activar globalmente','Globalki gaitu')}</button></div>
       <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-600">{t('Autorizaciones concedidas','Emandako baimenak')}</p><p className="mt-1 text-xl font-black text-slate-900">{snapshot.grantCount}</p><p className="mt-2 text-xs text-slate-600">{gold?t('Máximo: un alumno. El acceso efectivo requiere también acceso C1 y motor habilitado.','Gehienez: ikasle bat. C1 sarbidea eta motor aktiboa ere behar dira.'):memory?t('Sin límite de alumnos. Cada autorización es individual y exige activación global.','Ikasle kopurua mugagabea da. Banakako baimena eta aktibazio globala behar dira.'):t('No equivale a usuarios con acceso efectivo.','Ez da sarbide eraginkorra duten erabiltzaileen kopurua.')}</p></div>
     </div>
     {gold&&cannotActivate&&<p className="text-sm text-slate-600">{t('Para activar el piloto, debe haber exactamente una autorización individual concedida.','Pilotua aktibatzeko, banakako baimen bakarra egon behar da.')}</p>}
     {feature.description&&<p className="text-sm text-slate-600">{feature.description}</p>}
     {feature.feature_key==='gold_ai'&&<GoldAiAdminPanel key={snapshot.actorId} actorId={snapshot.actorId}/>}
     <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
       <label className="block text-xs font-bold text-slate-600">{t('Usuario destinatario','Erabiltzaile hartzailea')}
         <select aria-label={t('Usuario destinatario','Erabiltzaile hartzailea')} value={selected==='self'?'self':targetId??''} disabled={busy||usersLoading} onChange={e=>{setSelected(e.target.value);setPending(null);setNotice(null);}} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
           <option value="">{t('Selecciona un usuario','Hautatu erabiltzaile bat')}</option>
           <option value="self">{t('Mi cuenta (administrador propietario)','Nire kontua (administratzaile jabea)')}</option>
           {users.filter(u=>u.userId!==snapshot.actorId).map(u=><option key={u.userId} value={u.userId}>{userName(u)}{u.email&&u.email!==userName(u)?' · '+u.email:''}</option>)}
         </select>
       </label>
       <p className="text-xs text-slate-500">{memory?t('Usa el buscador de alumnos. El permiso MEMORIA no amplía el acceso a otras oposiciones.','Erabili ikasleen bilatzailea. MEMORIA baimenak ez du beste oposizioetarako sarbidea zabaltzen.'):t('Usa el buscador de alumnos de esta página. La autorización no sustituye al acceso a la oposición C1.','Erabili orri honetako bilatzailea. Baimenak ez du C1 oposiziorako sarbidea ordezkatzen.')}</p>
       {targetId&&<><p className="break-all text-xs text-slate-500">{targetId}</p><p className="text-sm font-bold">{snapshot.granted?t('Autorización concedida','Baimena emanda'):t('Sin autorización','Baimenik gabe')}</p>{memory&&<p className="text-xs font-semibold text-slate-600">{feature.enabled&&snapshot.granted?t('Permiso MEMORIA efectivo','MEMORIA baimen eraginkorra'):t('Acceso a MEMORIA desactivado','MEMORIA sarbidea desgaituta')}</p>}
       <button type="button" className={actionButton} disabled={busy||usersLoading||limitReached} onClick={()=>queue('individual')}>{snapshot.granted?t('Revocar autorización','Baimena kendu'):t('Conceder autorización','Baimena eman')}</button>{limitReached&&<p className="text-sm text-amber-800">{t('Ya hay una autorización concedida. Revoca el permiso anterior antes de autorizar a otro alumno.','Baimen bat emanda dago. Kendu aurreko baimena beste ikasle bati eman aurretik.')}</p>}</>}
     </div>
     {currentPending&&<div role="group" aria-label={t('Confirmar cambio','Aldaketa baieztatu')} className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
       <p className="font-bold text-sm text-amber-950">{currentPending.kind==='global'?(currentPending.enabled?t('Activar globalmente','Globalki gaitu'):t('Desactivar globalmente','Globalki desgaitu')):(currentPending.enabled?t('Conceder autorización a','Baimena eman honi'):t('Revocar autorización a','Baimena kendu honi'))+' '+currentPending.userLabel} · {currentPending.label}</p>
       <p className="text-sm text-amber-950">{t('Este cambio modifica permisos reales de la base de datos. El motor experimental necesita también su protección en servidor.','Aldaketak datu-baseko benetako baimenak aldatzen ditu. Motor esperimentalak zerbitzariko babesa ere behar du.')}</p>
       <div className="flex flex-wrap gap-2"><button type="button" className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={()=>void apply()} disabled={busy}>{t('Confirmar cambio','Aldaketa baieztatu')}</button><button type="button" className={actionButton} onClick={()=>setPending(null)} disabled={busy}>{t('Cancelar cambio','Aldaketa bertan behera utzi')}</button></div>
     </div>}
     <div className="border-t border-slate-100 pt-4 space-y-3">
       <h4 className="flex items-center gap-2 font-bold text-slate-900"><History size={17} aria-hidden="true"/>{t('Historial administrativo','Administrazio-historia')}</h4>
       {snapshot.audit.length===0?<p className="text-sm text-slate-500">{t('Sin actuaciones en esta página.','Ez dago jarduketarik orri honetan.')}</p>:<div className="divide-y divide-slate-100">{snapshot.audit.map(a=><div key={a.audit_id} className="py-2 text-sm"><p className="font-semibold text-slate-800">{auditLabel(a)}</p><p className="break-all text-xs text-slate-600">{auditDate(a.occurred_at)} · {t('Autor','Egilea')}: {identity(a.actor_user_id)}{a.subject_user_id?' · '+t('Destinatario','Hartzailea')+': '+identity(a.subject_user_id):''}</p></div>)}</div>}
       <div className="flex items-center justify-between gap-2"><button type="button" className={actionButton} onClick={()=>{setPage(n=>Math.max(0,n-1));setPending(null);}} disabled={busy||page===0}>{t('Anterior','Aurrekoa')}</button><span className="text-xs text-slate-600">{page+1} / {Math.max(1,Math.ceil(snapshot.auditCount/FEATURE_AUDIT_PAGE_SIZE))}</span><button type="button" className={actionButton} onClick={()=>{setPage(n=>n+1);setPending(null);}} disabled={busy||(page+1)*FEATURE_AUDIT_PAGE_SIZE>=snapshot.auditCount}>{t('Siguiente','Hurrengoa')}</button></div>
     </div>
   </>}
 </section>;
}
