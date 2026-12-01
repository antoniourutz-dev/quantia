/** Staging-only authenticated gateway. Never import from the Vite client. */
import { createClient } from '@supabase/supabase-js';
import { Buffer } from 'node:buffer';

export type LocalConfig={url:string;anonKey:string;serviceKey:string};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const authOptions={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function localClients(cfg:LocalConfig){
 const url=new URL(cfg.url);
 if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||url.port!=='54321'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!cfg.anonKey||!cfg.serviceKey||cfg.anonKey===cfg.serviceKey)throw Error('Only the disposable local Supabase is permitted');
 return {
  service:createClient(cfg.url,cfg.serviceKey,{auth:authOptions}),
  client:(token?:string)=>createClient(cfg.url,cfg.anonKey,{auth:authOptions,...(token?{global:{headers:{Authorization:'Bearer '+token}}}:{})})
 };
}
function sessionId(token:string):string|null{
 // Called only after Auth has verified the token and returned the user.
 try{const p=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));return uuid(p.session_id)?p.session_id:null;}catch{return null;}
}
export function createStagingGateway(cfg:LocalConfig){
 const {service,client}=localClients(cfg);
 return async function handle(request:Request):Promise<Response>{
  try{
   const token=request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
   if(!token||token.length>8192)return reply(401,{error:'Authentication required'});
   const {data:auth,error:authError}=await service.auth.getUser(token);
   const user=auth.user?.id,session=sessionId(token);
   if(authError||!uuid(user)||!session)return reply(401,{error:'Invalid session'});
   const {data:active,error:sessionError}=await service.rpc('learning_memory_session_active',{p_user:user,p_session:session});
   if(sessionError)return reply(503,{error:'Session validation unavailable'});
   if(active!==true)return reply(401,{error:'Inactive session'});
   const path=new URL(request.url).pathname;
   if(path==='/catalog'&&request.method==='GET'){
    const {data,error}=await service.rpc('learning_memory_catalog_for',{p_user:user});
    return error?reply(503,{error:'Catalog unavailable'}):reply(200,data);
   }
   if(path==='/history'&&request.method==='GET'){
    const {data,error}=await client(token).from('learning_memory_attempts').select('*').eq('user_id',user).order('exposed_at').order('attempt_id').range(0,500);
    if(error||!data)return reply(503,{error:'History unavailable'});
    if(data.length>500)return reply(413,{error:'Staging history limit reached'});
    return reply(200,data);
   }
   if(request.method!=='POST'||!['/open','/submit'].includes(path))return reply(404,{error:'Not found'});
   if(!request.headers.get('content-type')?.startsWith('application/json'))return reply(415,{error:'Expected JSON'});
   const raw=await request.text();if(raw.length>4096)return reply(413,{error:'Request too large'});
   let body:unknown;try{body=JSON.parse(raw);}catch{return reply(400,{error:'Invalid JSON'});}
   if(!object(body)||!uuid(body.attemptId))return reply(400,{error:'Invalid attempt'});
   const allowed=path==='/open'?['attemptId','catalogId']:['attemptId','optionId'];
   if(Object.keys(body).some(k=>!allowed.includes(k)))return reply(400,{error:'Unexpected field'});
   if(path==='/open'){
    if(!uuid(body.catalogId))return reply(400,{error:'Invalid activity'});
    const {data,error}=await service.rpc('learning_memory_open_content',{p_user:user,p_activity:body.catalogId,p_attempt:body.attemptId});
    if(error)return reply(error.code==='42501'?403:409,{error:'Activity unavailable or attempt conflict'});
    return reply(200,data);
   }
   if(typeof body.optionId!=='string'||!body.optionId.trim()||body.optionId.length>200)return reply(400,{error:'Invalid option'});
   const {data,error}=await service.rpc('learning_memory_submit',{p_user:user,p_attempt:body.attemptId,p_option:body.optionId});
   if(error)return reply(error.code==='42501'?403:409,{error:'Submission rejected'});
   const row=Array.isArray(data)?data[0]:data;
   return reply(200,row);
  }catch{return reply(503,{error:'Staging gateway unavailable'});}
 };
}
