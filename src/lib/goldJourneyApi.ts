import {getSafeSupabaseSession,supabase} from './supabaseClient';
import {getQuestionOriginContext,allowedQuestionOrigins} from './questionOriginPreference';
import {checkGoldPilotAccess,loadGoldSequentialCoach as loadGoldPersonalCoach} from './goldCoachApi';
import type {GoldCoachPlan,GoldPlanItem,GoldManualTarget,GoldTopicChoice,GoldSectionChoice} from './goldCoachPlan';
import type {GoldDailyPlan} from './goldDailyPlanner';
import type {GoldKnowledgeMap} from './goldKnowledgeMap';
import type {GoldReviewOverview} from './goldReview';
import {getStudyVersionBody} from '../features/studyTopics/studyTopicsApi';
import {hasGoldManualAnchor,goldManualHeading} from './goldCoachPlan';
import {mapQuestion} from './quantiaMappers';
import type {Question} from '../types';

export type GoldJourneyPhase='reading'|'ready'|'practicing'|'feedback'|'closed'|'invalidated';
export type GoldJourney={
 id:string;kind:'focus'|'mixed';phase:GoldJourneyPhase;focus_question_id:number|null;
 family:string|null;topic_number:number|null;manual_version_id:string|null;manual_anchor:string|null;
 question_ids:number[];focus_question_ids?:number[]|null;round:number;reviewed_at:string|null;deferred_at:string|null;
 evidence?:Array<{question_id:string;correct:boolean}>;
 session_id:string|null;launched_at:string|null;answered_count:number|null;correct_count:number|null;
 revisit_after:string|null;
 /** Presentation-only title from the exact published source, never evidence. */
 objective_label?:string;
};
export type GoldJourneyState={journey:GoldJourney|null;deferred_focus_ids:string[]};
export type GoldLaunch={journeyId:string;sessionId:string;startedAt:string;questions:Question[];title:string};
export type GoldLaunchCallback=(launch:GoldLaunch)=>void;
export type GoldReaderContext=GoldManualTarget&{onLocate?:()=>boolean;hasRenderedTarget?:()=>boolean};
export type GuidedGoldCoach={journey:GoldJourney|null;plan:GoldCoachPlan<GoldPlanItem>|null;dailyPlan?:GoldDailyPlan;topicChoices?:GoldTopicChoice[];sectionChoices?:GoldSectionChoice[];knowledgeMap?:GoldKnowledgeMap;reviewOverview?:GoldReviewOverview};

export function journeyManual(j:GoldJourney):GoldManualTarget|null{
 return j.kind==='focus'&&j.topic_number!==null&&j.manual_anchor&&j.manual_version_id
   ?{topicNumber:j.topic_number,anchor:j.manual_anchor,versionId:j.manual_version_id}:null;
}
export function sameGoldManual(a:GoldManualTarget|null,b:GoldManualTarget|null):boolean{
 return !!a&&!!b&&a.topicNumber===b.topicNumber&&a.anchor===b.anchor&&a.versionId===b.versionId;
}
export function readGoldChoice(userId:string):boolean{
 try{
   const key='kuantia.gold-learning.pilot:'+userId;
   return (sessionStorage.getItem(key)??localStorage.getItem(key))==='1';
 }catch{return false;}
}
export function saveGoldChoice(userId:string,value:boolean){
 const key='kuantia.gold-learning.pilot:'+userId;
 try{sessionStorage.setItem(key,value?'1':'0');}catch{/* optional */}
 try{localStorage.setItem(key,value?'1':'0');}catch{/* optional */}
}
async function context(userId:string){
 const origin=await getQuestionOriginContext();
 if(!userId||origin.userId!==userId||(await getSafeSupabaseSession())?.user.id!==userId)throw Error('El usuario activo ha cambiado.');
 return origin;
}
async function rpc(userId:string,action:string,args:Record<string,unknown>={}):Promise<GoldJourneyState>{
 const before=await context(userId);
 const {data,error}=await supabase.rpc('gold_journey_v1',{p_action:action,p_origins:allowedQuestionOrigins(before.preference),...args});
 if(error)throw error;
 const after=await context(userId);
 if(before.preference!==after.preference)throw Error('La selección de preguntas ha cambiado.');
 if(!data||typeof data!=='object'||!Array.isArray(data.deferred_focus_ids))throw Error('Respuesta GOLD no válida.');
 return data as GoldJourneyState;
}
export async function getGoldJourney(userId:string):Promise<GoldJourneyState>{
 const state=await rpc(userId,'get');
 const j=state.journey,manual=j&&journeyManual(j);
 if(!j||!manual)return state;
 let label:string|null=null;
 try{label=goldManualHeading(await getStudyVersionBody(manual.versionId),manual.anchor);}catch{/* The verified itinerary remains available with a neutral topic label. */}
 await context(userId);
 if(!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
 return label?{...state,journey:{...j,objective_label:label}}:state;
}
export type GoldCoachLoadOptions={
 onSavedJourney?:(journey:GoldJourney)=>void;
 includeDailyPlan?:boolean;
 includeKnowledgeMap?:boolean;
 freshIndex?:boolean;
 topicNumber?:number;
 epigraph?:string;
 anchor?:string;
 reviewOnly?:true;
 examDay?:string;
};
export async function loadGuidedGoldCoach(userId:string,minutes:number,options:GoldCoachLoadOptions={}):Promise<GuidedGoldCoach>{
 const state=await getGoldJourney(userId);
 const planningOptions={...(options.freshIndex?{freshIndex:true}:{}),...(options.topicNumber!==undefined?{topicNumber:options.topicNumber}:{}),...(options.epigraph!==undefined?{epigraph:options.epigraph}:{}),...(options.anchor!==undefined?{anchor:options.anchor}:{}),...(options.includeKnowledgeMap?{mapDeferredFocusIds:new Set(state.deferred_focus_ids)}:{}),...(options.reviewOnly?{reviewOnly:true as const}:{}),...(options.examDay?{examDay:options.examDay}:{})};
 const prepare=(ids:Set<string>)=>Object.keys(planningOptions).length?loadGoldPersonalCoach(userId,minutes,new Set(),ids,planningOptions):loadGoldPersonalCoach(userId,minutes,new Set(),ids);
 if(state.journey){
   // The authorized saved assignment is usable before its optional overview.
   options.onSavedJourney?.(state.journey);
   if(options.includeDailyPlan===false)return {journey:state.journey,plan:null};
   // The daily overview is optional while resuming a server-saved objective.
   // A bank outage must not discard the assigned session or create another one.
   let dailyPlan:GoldDailyPlan|undefined,topicChoices:GoldTopicChoice[]|undefined,sectionChoices:GoldSectionChoice[]|undefined,knowledgeMap:GoldKnowledgeMap|undefined,reviewOverview:GoldReviewOverview|undefined;
   try{
     const overview=await prepare(new Set([...state.deferred_focus_ids,...state.journey.question_ids.map(String)]));
     dailyPlan=overview.gold?.planner;topicChoices=overview.gold?.topicChoices;sectionChoices=overview.gold?.sectionChoices;knowledgeMap=overview.gold?.knowledgeMap;reviewOverview=overview.gold?.reviewOverview;
   }catch{
     await context(userId);
     if(!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
   }
   return {journey:state.journey,plan:null,...(dailyPlan?{dailyPlan}:{}),...(topicChoices?{topicChoices}:{}),...(sectionChoices?{sectionChoices}:{}),...(knowledgeMap?{knowledgeMap}:{}),...(reviewOverview?{reviewOverview}:{})};
 }
 const plan=await prepare(new Set(state.deferred_focus_ids));
 return {journey:null,plan,dailyPlan:plan.gold?.planner,...(plan.gold?.topicChoices?{topicChoices:plan.gold.topicChoices}:{}),...(plan.gold?.sectionChoices?{sectionChoices:plan.gold.sectionChoices}:{}),...(plan.gold?.knowledgeMap?{knowledgeMap:plan.gold.knowledgeMap}:{}),...(plan.gold?.reviewOverview?{reviewOverview:plan.gold.reviewOverview}:{})};
}
export async function beginGoldJourney(userId:string,plan:GoldCoachPlan<GoldPlanItem>):Promise<GoldJourney>{
 const intervention=plan.gold.intervention;
 if(plan.kind!=='study'&&plan.kind!=='practice')throw Error('No hay práctica pendiente.');
 const state=plan.kind==='study'&&intervention
   ?await rpc(userId,'begin_study_section',{p_focus_id:Number(intervention.questionId)})
   :plan.kind==='practice'&&plan.theory.length
    ?await rpc(userId,'begin_practice',{p_question_ids:plan.theory.map(q=>Number(q.id))})
    :null;
 if(!state?.journey)throw Error('No se pudo guardar el objetivo.');
 return state.journey;
}
export async function verifyGoldManual(userId:string,j:GoldJourney){
 const manual=journeyManual(j);
 if(!manual||!await checkGoldPilotAccess(userId))throw Error('El apartado no está disponible.');
 const body=await getStudyVersionBody(manual.versionId);
 if(!hasGoldManualAnchor(body,manual.anchor))throw Error('El apartado ha cambiado. Actualiza el itinerario.');
 await context(userId);
 return manual;
}
export async function reviewGoldJourney(userId:string,id:string,reviewed:boolean):Promise<GoldJourney>{
 const state=await rpc(userId,'review',{p_journey_id:id,p_reviewed:reviewed});
 if(!state.journey||state.journey.id!==id||state.journey.phase!=='ready')throw Error('El itinerario ha cambiado.');
 return state.journey;
}
export async function verifyGoldRouteManual(userId:string,manual:GoldManualTarget){
 if(!await checkGoldPilotAccess(userId))throw Error('El apartado no está disponible.');
 if(!hasGoldManualAnchor(await getStudyVersionBody(manual.versionId),manual.anchor))throw Error('El apartado ha cambiado.');
 await context(userId);
 if(!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
 return manual;
}
export async function launchGoldJourney(userId:string,j:GoldJourney):Promise<{journey:GoldJourney;launch:GoldLaunch|null}>{
 const before=await context(userId);
 if(j.session_id){
   const {readQueuedPracticeSessionSyncs}=await import('./practiceSessionSyncQueue');
   const pending=()=>readQueuedPracticeSessionSyncs(userId).some(item=>item.payload.session.id===j.session_id);
   if(pending()){
     await import('./quantia/sessionStatsApi').then(m=>m.retryPendingPracticeSessionsInCloud(userId));
     if(pending())throw Error('Las respuestas están pendientes de sincronización.');
   }
 }
 const {journey:current}=await rpc(userId,'launch_section',{p_journey_id:j.id});
 if(!current||current.id!==j.id)throw Error('El itinerario ha cambiado.');
 if(current.phase!=='practicing')return {journey:current,launch:null};
 const ids=current.question_ids.map(String);
 const focusIds=current.focus_question_ids==null?null:new Set(current.focus_question_ids.map(String));
 if(focusIds&&(current.kind!=='focus'||!focusIds.size||focusIds.size!==current.focus_question_ids!.length||!focusIds.has(String(current.focus_question_id))||[...focusIds].some(id=>!ids.includes(id))))throw Error('Objetivo GOLD no válido.');
 if(!current.session_id||!current.launched_at||!ids.length||new Set(ids).size!==ids.length)throw Error('Sesión GOLD no válida.');
 const {data,error}=await supabase.from('gold_training_questions_v1').select('*').in('id',ids).in('question_origin',allowedQuestionOrigins(before.preference));
 if(error)throw error;
 const found=new Map<string,Question>();
 for(const row of data??[]){
   const q=mapQuestion(row);
   if(!q||!ids.includes(q.id)||q.correctAnswer===null||found.has(q.id))throw Error('Material GOLD no válido.');
   if(current.kind==='focus'){
     const meta=row.audit_metadata?.gold_families_v1;
     const isFocus=meta?.canonical_family_key===current.family;
     if(!meta?.canonical_family_key||meta.source_version_id!==current.manual_version_id||meta.rule_id!==current.manual_anchor||
       isFocus!==(focusIds?focusIds.has(q.id):true))throw Error('El objetivo ha cambiado.');
   }
   found.set(q.id,q);
 }
 if(found.size!==ids.length)throw Error('El bloque protegido ha cambiado. Vuelve a preparar tu itinerario.');
 const after=await context(userId);
 if(after.preference!==before.preference||!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
 return {journey:current,launch:{journeyId:current.id,sessionId:current.session_id,startedAt:current.launched_at,
  questions:ids.map(id=>found.get(id)!),title:current.kind==='focus'?'GOLD-LEARNING · Comprobación dirigida':'GOLD-LEARNING · Aprendizaje dirigido'}};
}
export const advanceGoldJourney=(userId:string,id:string)=>rpc(userId,'advance',{p_journey_id:id});
