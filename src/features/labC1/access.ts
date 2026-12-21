import { createClient } from '@supabase/supabase-js';
import { supabaseAnonKey,supabaseConfigError,supabaseUrl } from '../../lib/supabaseConfig';
import { buildLegacyInternalEmails } from '../../lib/authUsername';
import type { C1CoachBootstrapPayload } from '../../lib/c1TrainingProgressApi';
import type { Question } from '../../types';
import type { Attempt } from '../kuantia3/record';
import { allowed } from './guard';
import { catalogue,curriculum,hydrate,type Topic,type Resource,type Row } from './catalogue';

const guarded:typeof fetch=async(input,init)=>{
  const req=new Request(input,init);
  if(!allowed(new URL(supabaseUrl).origin,new URL(req.url),req.method))throw Error('Operación no disponible en pruebas.');
  return fetch(req,{cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit'});
};
// In-memory auth, independent of the installed app, without deep-link recovery.
const client=createClient(supabaseUrl,supabaseAnonKey,{global:{fetch:guarded},auth:{
  storageKey:'kuantia.c1.lab.auth.v1',persistSession:false,detectSessionInUrl:false,autoRefreshToken:true,
}});
export const closeSession=()=>client.auth.signOut({scope:'local'});
export function onSignOut(fn:()=>void){
  return client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')fn();}).data.subscription;
}
async function authenticate(name:string,password:string){
  const username=name.trim();
  if(!username.includes('@')){
    const res=await guarded(supabaseUrl+'/functions/v1/login-with-username',{
      method:'POST',headers:{'Content-Type':'application/json',apikey:supabaseAnonKey},
      body:JSON.stringify({username,password}),
    }).catch(()=>null);
    if(res?.ok){
      const data=await res.json();
      if(data?.access_token&&data.refresh_token){
        const result=await client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
        if(result.data.user&&!result.error)return result.data.user;
      }
    }
    if(res?.status===429)throw Error('Espera unos minutos antes de volver a intentarlo.');
  }
  for(const email of buildLegacyInternalEmails(username)){
    const {data,error}=await client.auth.signInWithPassword({email,password});
    if(!error&&data.user)return data.user;
    if(error?.status===429)break;
  }
  throw Error('Comprueba tu usuario y contraseña de Kuantia y vuelve a intentarlo.');
}

export async function verify(id:string){
  const user=await client.auth.getUser();
  if(user.error||user.data.user?.id!==id||user.data.user?.app_metadata?.role==='restricted_question_bank_viewer')
    throw Error('No se pudo validar la sesión para esta oposición.');
  const {data,error}=await client.rpc('student_access_scope');
  if(error||!(data?.manager===true||(data?.manager===false&&Array.isArray(data.keys)&&data.keys.includes(curriculum))))
    throw Error('Necesitas una cuenta con acceso a Administrativo C1 del Gobierno Vasco.');
}

async function sharedIndex(){
  const ids=new Set<string>();
  let cursor=0;
  for(;;){
    const {data,error}=await client.from('preguntas').select('id').eq('curriculum_key',curriculum)
      .eq('audit_status','approved').is('private_owner_user_id',null).gt('id',cursor).order('id').limit(1000);
    if(error||!data)throw Error('No se ha podido validar el catálogo de preguntas.');
    if(!data.length)return ids;
    const next=Number(data[data.length-1].id);
    if(!Number.isSafeInteger(next)||next<=cursor)throw Error('Índice de preguntas incompleto.');
    data.forEach(row=>ids.add(String(row.id)));
    cursor=next;
  }
}
async function loadTopics():Promise<Topic[]>{
  const {data,error}=await client.from('study_topics')
    .select('id,topic_number,title,study_documents(kind,title,sort_order,study_document_versions(id,status,version))')
    .eq('curriculum_key',curriculum).eq('status','published')
    .eq('study_documents.study_document_versions.status','published').order('topic_number');
  if(error||!data?.length)throw Error('No se ha podido cargar el temario publicado.');
  return data.map(t=>({id:t.id,title:t.title,number:t.topic_number,
    resources:t.study_documents.sort((a,b)=>a.sort_order-b.sort_order).flatMap(d=>
      d.study_document_versions.filter(v=>v.status==='published')
        .map(v=>({id:v.id,version:v.version,kind:d.kind,title:d.title}))),
  }));
}

export async function connect(username:string,password:string){
  if(supabaseConfigError)throw Error('La vista de pruebas no tiene configurado el acceso.');
  const user=await authenticate(username,password);
  await verify(user.id);
  const [bootstrap,topics,allowedIds,results]=await Promise.all([
    client.rpc('get_c1_personal_coach_bootstrap',{p_origin_preference:'all'}),
    loadTopics(),sharedIndex(),
    client.from('c1_aptitude_results').select('family,outcome,finished_at,duration_ms')
      .eq('user_id',user.id).order('finished_at',{ascending:false}).limit(400),
  ]);
  if(bootstrap.error||!bootstrap.data)throw Error('No se ha podido cargar el itinerario de C1.');
  const pack=catalogue(bootstrap.data as C1CoachBootstrapPayload,topics,allowedIds,user.id);
  return {...pack,attempts:(results.data??[]) as Attempt[],missingSkills:!!results.error};
}
export type Pack=Awaited<ReturnType<typeof connect>>;

export async function documentBody(resource:Resource){
  const {data,error}=await client.from('study_document_versions').select('body_md')
    .eq('id',resource.id).eq('status','published').single();
  if(error||!data?.body_md?.trim())throw Error('El documento ha cambiado o no está disponible. Actualiza el catálogo.');
  return String(data.body_md);
}

export async function loadBlock(theory:Question[],practical:string[]=[]){
  const stubs=new Map(theory.map(q=>[q.id,q]));
  const ids=[...stubs.keys(),...practical];
  if(!ids.length||new Set(ids).size!==ids.length||ids.length>120)throw Error('Selección no disponible.');
  const result:Question[]=[];
  for(let i=0;i<ids.length;i+=40){
    const part=ids.slice(i,i+40);
    const {data,error}=await client.from('preguntas')
      .select('id,numero,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,explicacion,explicacion_editorial,question_origin,ley_referencia,audit_status,curriculum_key,private_owner_user_id')
      .eq('curriculum_key',curriculum).eq('audit_status','approved').is('private_owner_user_id',null).in('id',part);
    if(error||!data)throw Error('No se pudo verificar el bloque de preguntas. Inténtalo otra vez.');
    const rows=new Map((data as Row[]).map(row=>[String(row.id),row]));
    result.push(...part.map(id=>hydrate(rows.get(id),stubs.get(id))));
  }
  return result;
}
