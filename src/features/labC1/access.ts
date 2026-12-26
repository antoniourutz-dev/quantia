import { createClient } from '@supabase/supabase-js';
import { supabaseAnonKey,supabaseConfigError,supabaseUrl } from '../../lib/supabaseConfig';
import { buildLegacyInternalEmails } from '../../lib/authUsername';
import type { C1CoachBootstrapPayload } from '../../lib/c1TrainingProgressApi';
import type { Question } from '../../types';
import type { Attempt } from '../kuantia3/record';
import type { StudyAnnotation,StudyProgress } from '../studyTopics/types';
import type { AudioProgress,Episode } from '../audio/audioModel';
import { allowed,audioObject } from './guard';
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
    .select('id,code,topic_number,title,study_documents(id,kind,title,sort_order,study_document_versions(id,status,version,version_date,word_count,normative_note,sources_note))')
    .eq('curriculum_key',curriculum).eq('status','published')
    .eq('study_documents.study_document_versions.status','published').order('topic_number');
  if(error||!data?.length)throw Error('No se ha podido cargar el temario publicado.');
  return data.map(t=>({id:t.id,code:t.code,title:t.title,number:t.topic_number,
    resources:t.study_documents.sort((a,b)=>a.sort_order-b.sort_order).flatMap(d=>
      d.study_document_versions.filter(v=>v.status==='published')
        .map(v=>({id:v.id,documentId:d.id,version:v.version,kind:d.kind,title:d.title,
          words:v.word_count,date:v.version_date,note:v.normative_note,sources:v.sources_note}))),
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

async function sameAccount(uid:string){
  const session=await client.auth.getSession();
  return !session.error&&session.data.session?.user.id===uid;
}
export async function memoryAccess(uid:string){
  if(!await sameAccount(uid))return false;
  const result=await client.rpc('kuantia_feature_enabled',{p_feature_key:'memory_learning'});
  return !result.error&&result.data===true&&await sameAccount(uid);
}

// The player writes its local position under a separate account namespace.
// Only the published catalogue for the current pupil may request a playback URL.
export function makeAudio(uid:string,topics:Topic[],history:boolean):typeof import('../audio/audioApi'){
  const byId=new Map(topics.map(t=>[t.id,t]));
  let published=new Set<string>();
  return {
    async listAudioEpisodes(){
      const episodes:Episode[]=[];
      for(let offset=0;;offset+=500){
        const {data,error}=await client.from('study_audio_topic_links')
          .select('topic_id,study_topics!inner(id,curriculum_key,status),study_audio_episodes!inner(id,title,object_path,duration_seconds,version,episode_number)')
          .eq('study_topics.curriculum_key',curriculum).eq('study_topics.status','published')
          .eq('study_audio_episodes.status','published')
          .order('topic_id').order('episode_id').range(offset,offset+499);
        if(error||!data)throw Error('No se pudo cargar el catálogo de audio.');
        for(const row of data){
          const topic=byId.get(row.topic_id);
          const ep=row.study_audio_episodes as unknown as Episode;
          if(topic&&ep&&audioObject.test(ep.object_path))
            episodes.push({...ep,topicId:topic.id,topicNumber:topic.number,topicTitle:topic.title});
        }
        if(data.length<500)break;
      }
      published=new Set(episodes.map(e=>e.object_path));
      return episodes.sort((a,b)=>a.topicNumber-b.topicNumber||a.episode_number-b.episode_number||a.id.localeCompare(b.id));
    },
    async listAudioProgress(){
      if(!history)return [];
      const {data,error}=await client.from('user_audio_progress')
        .select('episode_id,position_seconds,completed,updated_at').eq('user_id',uid).order('episode_id');
      if(error)throw error;
      return (data??[]) as AudioProgress[];
    },
    async saveAudioProgress(){/* Lab progress stays in this browser. */},
    async getAudioUrl(path){
      await verify(uid);
      if(!published.has(path))throw Error('Episodio no publicado.');
      const {data,error}=await client.storage.from('kuantia-audio').createSignedUrl(path,3600);
      if(error||!data?.signedUrl)throw Error('No se pudo abrir el audio.');
      const url=new URL(data.signedUrl);
      if(url.origin!==new URL(supabaseUrl).origin||url.pathname!=='/storage/v1/object/sign/kuantia-audio/'+path||!await sameAccount(uid))
        throw Error('Audio no disponible.');
      return url.href;
    },
  };
}

export async function publishedAtlas(id:string){
  const {data,error}=await client.from('study_document_versions').select('body_json').eq('id',id).eq('status','published').single();
  if(error)throw Error('El esquema ha cambiado. Actualiza el catálogo.');
  return data.body_json;
}

export async function searchBank(term:string){
  const literal=term.replace(/[\\%_*]/g,' ').trim();
  if(literal.length<3)throw Error('Escribe al menos tres letras para buscar en los enunciados.');
  const ids=new Set<string>();
  for(let offset=0;;offset+=500){
    const {data,error}=await client.from('preguntas').select('id').eq('curriculum_key',curriculum)
      .eq('audit_status','approved').is('private_owner_user_id',null).ilike('pregunta','%'+literal+'%')
      .order('id').range(offset,offset+499);
    if(error||!data)throw Error('No se pudo completar la búsqueda.');
    data.forEach(item=>ids.add(String(item.id)));
    if(data.length<500)return ids;
  }
}

// Never query all oppositions. Filter by the pupil and document IDs from the
// assigned published catalogue. Small batches keep REST URLs within proxy limits.
export async function savedMarks(uid:string,ids:string[]){
  const rows:StudyAnnotation[]=[];
  for(let i=0;i<ids.length;i+=60){
    for(let start=0;;start+=500){
      const {data,error}=await client.from('user_study_annotations')
        .select('id,documentId:document_id,versionId:version_id,kind,color,spans,anchorBlock:anchor_block,quote,note,sectionAnchor:section_anchor,sectionTitle:section_title,createdAt:created_at,updatedAt:updated_at')
        .eq('user_id',uid).in('document_id',ids.slice(i,i+60)).order('id').range(start,start+499);
      if(error||!data)throw Error('No se pudieron leer las marcas de tu cuenta.');
      rows.push(...data as StudyAnnotation[]);
      if(data.length<500)break;
    }
  }
  return rows;
}
export async function savedReading(uid:string,ids:string[]){
  const rows:StudyProgress[]=[];
  for(let i=0;i<ids.length;i+=60){
    const {data,error}=await client.from('user_study_progress')
      .select('documentId:document_id,versionId:version_id,progress,lastBlock:last_block,completedAt:completed_at,updatedAt:updated_at')
      .eq('user_id',uid).in('document_id',ids.slice(i,i+60));
    if(error||!data)throw Error('No se pudo leer el progreso de tu cuenta.');
    rows.push(...data as StudyProgress[]);
  }
  return rows;
}

export type OlderMark={line:number;start:number;end:number};
export type OlderNotes=Map<string,{note:string;marks:OlderMark[]}>;
export async function savedQuestionNotes(uid:string,ids:string[],signal:AbortSignal){
  await verify(uid);
  const out:OlderNotes=new Map();
  const valid=[...new Set(ids.filter(id=>/^\d+$/.test(id)))];
  // Each response is limited to 120 approved identifiers and the current account.
  // Never copy account notes into the local notebook.
  for(let i=0;i<valid.length;i+=120){
    const part=valid.slice(i,i+120);
    const [notes,highlights]=await Promise.all([
      client.from('user_notes').select('question_id,content').eq('user_id',uid).in('question_id',part).abortSignal(signal),
      client.from('user_highlights_v2').select('question_id,content_type,answer_index,spans').eq('user_id',uid).in('question_id',part).abortSignal(signal),
    ]);
    if(notes.error||highlights.error)throw Error('No se pudieron consultar tus anotaciones.');
    for(const row of notes.data){
      const id=String(row.question_id);
      if(part.includes(id)&&typeof row.content==='string'&&row.content.trim())out.set(id,{note:row.content,marks:[]});
    }
    for(const row of highlights.data){
      const id=String(row.question_id);
      if(!part.includes(id)||!Array.isArray(row.spans))continue;
      const line=row.content_type==='question'?0:row.content_type==='explanation'?5:
        row.content_type==='answer'&&Number.isInteger(row.answer_index)&&row.answer_index>=0&&row.answer_index<4?row.answer_index+1:-1;
      if(line<0)continue;
      const entry=out.get(id)??{note:'',marks:[]};
      for(const s of row.spans){
        if(!s||!Number.isInteger(s.start_index)||!Number.isInteger(s.end_index)||s.start_index<0||s.end_index<=s.start_index)continue;
        entry.marks.push({line,start:s.start_index,end:s.end_index});
      }
      if(entry.marks.length)out.set(id,entry);
    }
  }
  if(!(await sameAccount(uid)))throw Error();
  return out;
}
