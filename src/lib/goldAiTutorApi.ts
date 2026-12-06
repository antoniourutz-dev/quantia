import { getFreshSessionForFunctionInvoke } from './quantia/cloudHelpers';
import { getSafeSupabaseSession, supabase } from './supabaseClient';
import { supabaseAnonKey, supabaseUrl } from './supabaseConfig';
import { attemptKey, readAttempt } from './simulacroAttempt';
import type { OptionKey } from '../types';

export type ReviewPhase = 'transfer' | 'retention';
export type TutorAction =
  | { action:'probe'|'teach'; sessionId:string; questionId:string }
  | { action:'begin'; cycleId:string }
  | { action:'due' }
  | { action:'availability' }
  | { action:'answer'; cycleId:string; phase:ReviewPhase; selected:OptionKey };
export type Lesson = {
  status:'lesson'; cycleId:string; stage:'learn'|'practice'|'scheduled'|'finished'|'practical'; dueAt:string|null;
  lesson:{ status:'ok'; explanation:string; contrast:string; remember:string; selfCheck:string;
    source:{versionId:string;label:string;lawReference:string;quote:string} };
};
export type ReviewQuestion = {
  status:'question'; cycleId:string; phase:ReviewPhase; text:string;
  options:{id:OptionKey;text:string}[]; previousExposure:boolean;
};
export type Grade = {
  status:'graded'; phase:ReviewPhase; correct:boolean; correctOption:OptionKey;
  dueAt:string|null; explanation:string; lawReference:string;
};
export type TutorResponse = Lesson|ReviewQuestion|Grade|{status:'available'}|{status:'none'}|{status:'unavailable'};
const record=(x:unknown):Record<string,unknown>|null =>
  x && typeof x==='object' && !Array.isArray(x)?x as Record<string,unknown>:null;
const text=(x:unknown,max:number):x is string=>typeof x==='string' && x.length>0 && x.length<=max;
const date=(x:unknown):x is string|null=>x===null||(typeof x==='string'&&Number.isFinite(Date.parse(x)));
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const option=(x:unknown):x is OptionKey=>x==='a'||x==='b'||x==='c'||x==='d';
const phase=(x:unknown):x is ReviewPhase=>x==='transfer'||x==='retention';

export function parseTutorResponse(value:unknown):TutorResponse {
  const r=record(value);
  if(!r) return {status:'unavailable'};
  if(r.status==='available'||r.status==='none') return {status:r.status};
  if(r.status==='lesson'){
    const l=record(r.lesson), s=record(l?.source);
    if(l?.status==='ok' && s && uuid(r.cycleId) && uuid(s.versionId) && date(r.dueAt) &&
      (r.stage==='learn'||r.stage==='practice'||r.stage==='scheduled'||r.stage==='finished'||(r.stage==='practical'&&r.dueAt===null)) &&
      text(l.explanation,1600)&&(l.contrast===''||text(l.contrast,600))&&text(l.remember,400)&&text(l.selfCheck,500)&&
      text(s.label,350)&&text(s.lawReference,500)&&text(s.quote,350)){
      return {status:'lesson',cycleId:r.cycleId,stage:r.stage,dueAt:r.dueAt,
        lesson:{status:'ok',explanation:l.explanation,contrast:l.contrast as string,remember:l.remember,selfCheck:l.selfCheck,
          source:{versionId:s.versionId,label:s.label,lawReference:s.lawReference,quote:s.quote}}};
    }
  }
  if(r.status==='question'&&uuid(r.cycleId)&&phase(r.phase)&&text(r.text,4000)&&
     typeof r.previousExposure==='boolean'&&Array.isArray(r.options)&&r.options.length===4){
    const choices=r.options.map(record);
    if(choices.every(o=>o&&option(o.id)&&text(o.text,2000))&&new Set(choices.map(o=>o?.id)).size===4){
      return {status:'question',cycleId:r.cycleId,phase:r.phase,text:r.text,previousExposure:r.previousExposure,
        options:choices.map(o=>({id:o!.id as OptionKey,text:o!.text as string}))};
    }
  }
  if(r.status==='graded'&&phase(r.phase)&&typeof r.correct==='boolean'&&option(r.correctOption)&&
      date(r.dueAt)&&text(r.explanation,8000)&&text(r.lawReference,500)){
    return {status:'graded',phase:r.phase,correct:r.correct,correctOption:r.correctOption,
      dueAt:r.dueAt,explanation:r.explanation,lawReference:r.lawReference};
  }
  return {status:'unavailable'};
}

// UI flag is only a display hint; server performs the real authorization.
// A grant or revocation is re-read server-side for every action.
export const goldAiUiEnabled = (curriculum:string) =>
  import.meta.env.VITE_GOLD_AI_PILOT_UI!=='false' && curriculum==='gv_adm_c1_2026';

// Permission and service availability are deliberately separate: an authorized
// learner must see a recoverable status even when the tutor service is offline.
export async function checkGoldAiPermission(userId:string):Promise<boolean>{
  try{
    if((await getSafeSupabaseSession())?.user.id!==userId)return false;
    const checks=await Promise.all(['gold_learning','gold_ai'].map(p_feature_key=>
      supabase.rpc('kuantia_feature_enabled',{p_feature_key})));
    if(!checks.every(r=>!r.error&&r.data===true)||(await getSafeSupabaseSession())?.user.id!==userId)return false;
    return !readAttempt(attemptKey(userId,'gv_adm_c1_2026'));
  }catch{return false;}
}
export async function checkGoldAiAccess(userId:string):Promise<boolean>{
  return await checkGoldAiPermission(userId)&&(await callGoldAi(userId,{action:'availability'})).status==='available';
}
export const isGoldAiBankQuestion = (id:string) => /^[1-9]\d{0,14}$/.test(id);

export async function callGoldAi(userId:string, action:TutorAction, signal?:AbortSignal):Promise<TutorResponse>{
  if(signal?.aborted || readAttempt(attemptKey(userId,'gv_adm_c1_2026'))) return {status:'unavailable'};
  try{
    const session=await getFreshSessionForFunctionInvoke();
    if(signal?.aborted || session.user.id!==userId)
      return {status:'unavailable'};
    const response=await fetch(supabaseUrl.replace(/\/$/,'')+'/functions/v1/gold-ai',{
      method:'POST',headers:{authorization:'Bearer '+session.access_token,apikey:supabaseAnonKey,'content-type':'application/json'},
      body:JSON.stringify(action),signal,cache:'no-store',
    });
    if(!response.ok || signal?.aborted) return {status:'unavailable'};
    const parsed=parseTutorResponse(await response.json());
    const current=await getSafeSupabaseSession();
    if(signal?.aborted || current?.user.id!==userId || readAttempt(attemptKey(userId,'gv_adm_c1_2026')))
      return {status:'unavailable'};
    return parsed;
  }catch{return {status:'unavailable'};}
}
