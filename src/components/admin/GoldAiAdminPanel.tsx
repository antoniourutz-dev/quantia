import {useEffect,useRef,useState} from 'react';
import {getFreshSessionForFunctionInvoke} from '../../lib/quantia/cloudHelpers';
import {getSafeSupabaseSession} from '../../lib/supabaseClient';
import {supabaseUrl,supabaseAnonKey} from '../../lib/supabaseConfig';

type Lesson={explanation:string;contrast:string;remember:string;selfCheck:string;source:{quote:string;lawReference:string}};
type Candidate={id:string;context:null|{statement:string;options:Record<string,string>;correct:string;selected:string;explanation:string;lawReference:string;sourceLabel:string;excerpt:string};
 approved:boolean;transferId:string;retentionId:string;state:string;lesson:Lesson|null;attempts:number;revisionAttempts?:number;charged:number|null};
type Coverage={enabled:boolean;own:number;academy:number;eligible:number;topics:number;missing:number};
type State={coverage?:Coverage;status:'ok';configured:boolean;model:string;engineEnabled:boolean;budget:number;spent:number;grantCount:number;candidates:Candidate[];message?:string};
type Action={action:'status'|'stop'|'contract'}|{action:'validate';questionId:string}|{action:'activate';confirmReviewed:true}|{action:'expand';confirmExpansion:true};
const btn='rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 disabled:opacity-50';
async function request(actor:string,body:Action,signal:AbortSignal):Promise<State>{
 const s=await getFreshSessionForFunctionInvoke();if(s.user.id!==actor||signal.aborted)throw Error('Sesión cambiada.');
 const r=await fetch(supabaseUrl.replace(/\/$/,'')+'/functions/v1/gold-ai-admin',{method:'POST',signal,cache:'no-store',
 headers:{authorization:'Bearer '+s.access_token,apikey:supabaseAnonKey,'content-type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok)throw Error('No se ha podido consultar el servicio.');
 const data=await r.json();
 if(signal.aborted||(await getSafeSupabaseSession())?.user.id!==actor||data?.status!=='ok'||!Array.isArray(data.candidates))
   throw Error('Estado del piloto no confirmado.');
 return data as State;
}
export default function GoldAiAdminPanel({actorId}:{actorId:string}){
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reviewed,setReviewed]=useState(false),[expansionReviewed,setExpansionReviewed]=useState(false);
 const current=useRef<AbortController|null>(null);
 const run=async(body:Action)=>{
   if(current.current)return;
   const c=new AbortController();current.current=c;setBusy(true);setError('');setReviewed(false);setExpansionReviewed(false);
   try{const data=await request(actorId,body,c.signal);if(!c.signal.aborted)setState(data);}
   catch(e){if(!c.signal.aborted){setState(null);setError(e instanceof Error?e.message:'Servicio no disponible.');}}
   finally{if(current.current===c){current.current=null;if(!c.signal.aborted)setBusy(false);}}
 };
 useEffect(()=>{setState(null);setError('');setReviewed(false);void run({action:'status'});return()=>{current.current?.abort();current.current=null;};},[actorId]);
 const ready=!!state&&state.configured&&state.grantCount===1&&state.candidates.length===3&&
   state.candidates.every(x=>x.context&&x.state==='completed'&&x.lesson);
 return <section aria-label="Activación del tutor GOLD AI" className="rounded-2xl border border-indigo-200 bg-slate-50 p-4 space-y-3">
  <h4 className="font-black text-indigo-900">Activación del tutor GOLD AI · Beta privada</h4>
  <p className="text-sm text-slate-600">El permiso del alumno y el motor de IA son independientes. Revisa las tres preguntas y sus ejemplos antes de activar el tutor. Las pruebas utilizan material propio, sin datos de alumnos, y cuentan dentro del presupuesto del piloto.</p>
  <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:'status'})}>{busy?'Consultando…':'Actualizar estado del tutor'}</button>
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  {state&&<>
    <div className="text-sm space-y-1">
      <p><b>Motor:</b> {state.engineEnabled?'Habilitado':'Desactivado'}</p>
      <p><b>Configuración OpenAI:</b> {state.configured?'Clave y modelo presentes; la generación verifica la conexión':'Pendiente de configuración'}</p>
      <p><b>Modelo:</b> {state.model}</p>
      <p><b>Consumo estimado contabilizado y reservas:</b> {(Number(state.spent)/1e6).toFixed(4)} $ / {(Number(state.budget)/1e6).toFixed(2)} $</p>
      <p><b>Permisos individuales:</b> {state.grantCount} (el piloto exige uno y acceso GOLD-LEARNING C1).</p>
    </div>
    {state.message&&<p role="status" className="text-sm font-bold">{state.message}</p>}
    {state.coverage&&<div className="rounded-xl border bg-white p-3 space-y-2 text-sm">
      <h5 className="font-bold text-indigo-900">Cobertura del temario C1</h5>
      <p>{state.coverage.topics} temas · {state.coverage.eligible.toLocaleString('es-ES')} de {state.coverage.own.toLocaleString('es-ES')} preguntas propias auditadas con enlace directo al manual vigente.</p>
      <p className="text-xs text-slate-600">{state.coverage.missing} propias necesitan completar su enlace documental. {state.coverage.academy} de academia permanecen fuera del envío a IA.</p>
      <p><b>Ampliación:</b> {state.coverage.enabled&&state.engineEnabled?'Habilitada':'Desactivada'}</p>
      <p className="text-xs text-slate-600">La ayuda se genera solo al solicitarla tras un fallo, nunca durante el simulacro. Se reutiliza para el mismo alumno y contexto sin volver a pagar. Los pares de retención siguen requiriendo revisión específica.</p>
      {state.coverage.enabled?<button type="button" className={btn} disabled={busy} onClick={()=>void run({action:'contract'})}>Volver al piloto de tres preguntas</button>:<>
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={expansionReviewed} disabled={busy||!state.engineEnabled||!state.configured||state.coverage.eligible===0} onChange={e=>setExpansionReviewed(e.target.checked)}/>Autorizo utilizar las correspondencias directas del banco propio auditado con el manual publicado. Entiendo que el ejemplo generado es complementario y no una nueva auditoría jurídica.</label>
        <button type="button" className="rounded-xl bg-indigo-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={busy||!expansionReviewed||!state.engineEnabled||!state.configured||state.coverage.eligible===0} onClick={()=>void run({action:'expand',confirmExpansion:true})}>Habilitar cobertura de todo C1 disponible</button>
        {!state.engineEnabled&&<p className="text-xs text-slate-500">Activa primero el piloto con los tres ejemplos ya revisados.</p>}
      </>}
    </div>}
    {state.candidates.map(c=><details key={c.id} className="rounded-xl border bg-white p-3 space-y-2">
      <summary className="font-bold cursor-pointer text-sm">Pregunta {c.id} · {c.lesson?'Ejemplo disponible':c.state==='reserved'?'Reserva pendiente':c.state==='not_tested'?'Sin probar':c.state==='rejected'?'Respuesta descartada':c.state==='uncertain'?'Consumo pendiente de conciliación':'Revisar prueba'}</summary>
      {!c.context?<p className="text-sm text-rose-700">La versión documental ha cambiado. Se requiere revisión.</p>:<>
        <p className="text-sm font-bold">{c.context.statement}</p>
        <div className="text-sm space-y-1">{Object.entries(c.context.options).map(([id,label])=><p key={id}>{id.toUpperCase()}. {label}{id===c.context?.correct?' · Correcta':''}</p>)}</div>
        <p className="text-xs">Error de prueba: {c.context.selected.toUpperCase()}. Comprobaciones posteriores: {c.transferId} y {c.retentionId}.</p>
        <p className="text-sm whitespace-pre-wrap">{c.context.explanation}</p>
        <p className="text-xs text-slate-600">Intentos totales: {c.attempts}. {c.charged!==null?'Último consumo estimado: '+(Number(c.charged)/1e6).toFixed(6)+' $.':'Sin consumo confirmado.'}</p>
        {c.state==='rejected'&&<p role="status" className="text-sm text-rose-700">La respuesta fue descartada por la validación. El consumo no se elimina. No se repite automáticamente.</p>}
        <details><summary className="cursor-pointer text-sm font-bold">{c.context.sourceLabel} · {c.context.lawReference}</summary><p className="text-xs whitespace-pre-wrap">{c.context.excerpt}</p></details>
        {c.lesson?<div className="rounded-xl bg-indigo-50 p-3 text-sm space-y-2">
          <p className="font-bold">Respuesta real del tutor (pendiente de tu revisión)</p>
          <p className="whitespace-pre-wrap">{c.lesson.explanation}</p>{c.lesson.contrast&&<p><b>Contraste:</b> {c.lesson.contrast}</p>}
          <p><b>Recuerda:</b> {c.lesson.remember}</p><p><b>Reflexión:</b> {c.lesson.selfCheck}</p>
          <p className="text-xs whitespace-pre-wrap"><b>Cita:</b> {c.lesson.source.quote}</p>
        </div>:<button type="button" className={btn} disabled={busy||!state.configured||state.engineEnabled||c.state==='reserved'||c.state==='uncertain'||c.state==='completed'||(c.revisionAttempts??c.attempts)>=1||c.attempts>=3||state.spent+650000>state.budget} onClick={()=>void run({action:'validate',questionId:c.id})}>{c.attempts>0?'Probar versión corregida (consume API)':'Generar ejemplo real (consume API)'}</button>}
      </>}
    </details>)}
    {state.engineEnabled?<button type="button" className={btn} disabled={busy} onClick={()=>void run({action:'stop'})}>Detener motor GOLD AI</button>:<>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={reviewed} disabled={!ready||busy} onChange={e=>setReviewed(e.target.checked)}/>He revisado las fuentes, las soluciones, las tres explicaciones generadas y las comprobaciones propuestas. Autorizo esta beta limitada, con contenido generado no equivalente al banco auditado.</label>
      <button type="button" className="rounded-xl bg-indigo-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={!ready||!reviewed||busy} onClick={()=>void run({action:'activate',confirmReviewed:true})}>Aprobar fuentes y habilitar tutor</button>
    </>}
  </>}
 </section>;
}
