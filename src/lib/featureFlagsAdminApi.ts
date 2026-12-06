// FF-03: administrative API. All mutations run with the authenticated caller,
// never service-role credentials. FF-02 RLS/RPCs enforce owner authorization.
import {getSafeSupabaseSession,supabase} from './supabaseClient';
import {getFreshSessionForFunctionInvoke} from './quantia/cloudHelpers';
const notifyMemoryChange=(key:string)=>{if(key==='memory_learning'&&typeof window!=='undefined')window.dispatchEvent(new Event('quantia:memory-access-changed'));};
export type FeatureFlag={feature_key:string;label:string;description:string;opposition_id:string|null;enabled:boolean};
export type FeatureAudit={audit_id:number;feature_key:string;actor_user_id:string|null;subject_user_id:string|null;action:string;previous_enabled:boolean|null;new_enabled:boolean|null;occurred_at:string};
export type FeatureAdminSnapshot={actorId:string;targetUserId:string|null;flags:FeatureFlag[];feature:FeatureFlag|null;granted:boolean;grantCount:number;audit:FeatureAudit[];auditCount:number;page:number};
export const FEATURE_AUDIT_PAGE_SIZE=25;
async function assertOwner(expectedActor?:string):Promise<string>{
 const session=await getFreshSessionForFunctionInvoke();
 const actor=session.user.id;
 if(expectedActor&&actor!==expectedActor)throw Error('Sesión administrativa cambiada.');
 const owner=await supabase.rpc('quantia_is_owner');
 if(owner.error||owner.data!==true)throw Error('Acceso administrativo denegado.');
 if((await getSafeSupabaseSession())?.user.id!==actor)throw Error('Sesión administrativa cambiada.');
 return actor;
}
function assertResult(result:{error:unknown}){
 if(result.error)throw Error('No se ha podido consultar o guardar la configuración experimental.');
}
export async function loadFeatureAdmin(featureKey:string|null,targetUserId:string|null,page=0):Promise<FeatureAdminSnapshot>{
 const actorId=await assertOwner();
 const registry=await supabase.from('kuantia_feature_flags').select('feature_key,label,description,opposition_id,enabled').order('feature_key');
 assertResult(registry);
 const flags=(registry.data??[]) as FeatureFlag[];
 const feature=featureKey===null?flags[0]??null:flags.find(f=>f.feature_key===featureKey)??null;
 if(featureKey!==null&&!feature)throw Error('La funcionalidad seleccionada ya no está disponible.');
 const safePage=Number.isSafeInteger(page)?Math.max(0,page):0;
 if(!feature)return {actorId,targetUserId,flags,feature,granted:false,grantCount:0,audit:[],auditCount:0,page:0};
 const key=feature.feature_key;
 const [count,grant,audit]=await Promise.all([
   supabase.from('kuantia_feature_grants').select('user_id',{count:'exact',head:true}).eq('feature_key',key).eq('enabled',true),
   targetUserId?supabase.from('kuantia_feature_grants').select('enabled').eq('feature_key',key).eq('user_id',targetUserId).maybeSingle():Promise.resolve({data:null,error:null}),
   supabase.from('kuantia_feature_audit').select('audit_id,feature_key,actor_user_id,subject_user_id,action,previous_enabled,new_enabled,occurred_at',{count:'exact'}).eq('feature_key',key).order('occurred_at',{ascending:false}).order('audit_id',{ascending:false}).range(safePage*FEATURE_AUDIT_PAGE_SIZE,(safePage+1)*FEATURE_AUDIT_PAGE_SIZE-1),
 ]);
 for(const r of [count,grant,audit])assertResult(r);
 if(typeof count.count!=='number'||typeof audit.count!=='number')throw Error('Lectura de autorizaciones incompleta.');
 await assertOwner(actorId);
 return {actorId,targetUserId,flags,feature,granted:grant.data?.enabled===true,grantCount:count.count,audit:(audit.data??[]) as FeatureAudit[],auditCount:audit.count,page:safePage};
}
export async function setFeatureState(actorId:string,featureKey:string,enabled:boolean):Promise<void>{
 await assertOwner(actorId);
 const r=await supabase.rpc('kuantia_set_feature_state',{p_feature_key:featureKey,p_enabled:enabled});
 assertResult(r);
 if(r.data!==enabled)throw Error('No se ha confirmado el cambio global.');
 await assertOwner(actorId);
 notifyMemoryChange(featureKey);
}
export async function setFeatureGrant(actorId:string,featureKey:string,userId:string,enabled:boolean):Promise<void>{
 await assertOwner(actorId);
 const r=await supabase.rpc('kuantia_set_feature_grant',{p_feature_key:featureKey,p_user_id:userId,p_enabled:enabled});
 assertResult(r);
 if(r.data!==enabled)throw Error('No se ha confirmado el cambio individual.');
 await assertOwner(actorId);
 notifyMemoryChange(featureKey);
}
