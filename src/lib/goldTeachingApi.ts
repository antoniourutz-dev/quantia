import {getSafeSupabaseSession,supabase} from './supabaseClient';
import {getQuestionOriginContext,allowedQuestionOrigins} from './questionOriginPreference';
import {getGoldJourney,journeyManual} from './goldJourneyApi';
import {checkGoldPilotAccess} from './goldCoachApi';
import {mapQuestion} from './quantiaMappers';
import {getCloudQuestionActivityRows} from './quantia/sessionStatsApi';
import {GOLD_CURRICULUM} from './goldCoachPlan';
import {buildGoldTeachingSupport,type GoldTeachingQuestion,type GoldTeachingSupportModel,type GoldTeachingObservation} from './goldTeaching';

export async function loadGoldTeachingSupport(userId:string,journeyId:string,phase:'reading'|'feedback'):Promise<GoldTeachingSupportModel|null>{
 const before=await getQuestionOriginContext();
 if(!userId||before.userId!==userId||(await getSafeSupabaseSession())?.user.id!==userId)throw Error('Contexto de estudio no válido.');
 // Revalidate the exact active journey; a stale result or arbitrary client id
 // cannot choose the source, phase, or focus of the teaching intervention.
 const {journey:j}=await getGoldJourney(userId);
 if(!j||j.id!==journeyId||j.phase!==phase||j.kind!=='focus'||!journeyManual(j)||j.focus_question_id==null)throw Error('El itinerario ha cambiado.');
 const ids=j.question_ids.map(String),focusId=String(j.focus_question_id);
 const focus=new Set((j.focus_question_ids??j.question_ids).map(String));
 if(!ids.includes(focusId)||!focus.has(focusId)||new Set(ids).size!==ids.length||ids.length>5||[...focus].some(id=>!ids.includes(id)))throw Error('Objetivo GOLD no válido.');
 const {data,error}=await supabase.from('gold_training_questions_v1').select('*').in('id',ids).in('question_origin',allowedQuestionOrigins(before.preference));
 if(error)throw error;
 const questions:GoldTeachingQuestion[]=[],seen=new Set<string>();
 for(const row of data??[]){
   const q=mapQuestion(row),g=row.audit_metadata?.gold_families_v1;
   if(!q||!ids.includes(q.id)||seen.has(q.id)||q.correctAnswer===null||q.auditIncident||
      !g?.canonical_family_key||g.source_version_id!==j.manual_version_id||g.rule_id!==j.manual_anchor||
      (g.canonical_family_key===j.family)!==focus.has(q.id))throw Error('Material GOLD no válido.');
   seen.add(q.id);questions.push({id:q.id,stem:q.text,operation:typeof g.cognitive_operation==='string'?g.cognitive_operation:null,
      explanation:q.explanation,reference:typeof row.ley_referencia==='string'?row.ley_referencia:null,isFocus:focus.has(q.id)});
 }
 if(seen.size!==ids.length)throw Error('El material ha cambiado.');
 let observations:GoldTeachingObservation[]=[];
 if(phase==='reading'&&j.round>=2){
   // This is the existing owner-scoped history, not an inferred psychological
   // diagnosis and not necessarily the immediately preceding GOLD session.
   const rows=await getCloudQuestionActivityRows(GOLD_CURRICULUM,userId);
   observations=rows.flatMap(r=>String(r.user_id)===userId&&r.surface==='test'&&typeof r.is_correct==='boolean'&&r.answered_at&&r.session_id&&ids.includes(String(r.question_id))?
     [{questionId:String(r.question_id),sessionId:String(r.session_id),answeredAt:String(r.answered_at),isCorrect:r.is_correct}]:[]);
 }
 const after=await getQuestionOriginContext();
 if(after.userId!==userId||after.preference!==before.preference||(await getSafeSupabaseSession())?.user.id!==userId||!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
 return buildGoldTeachingSupport({phase,round:j.round,focusQuestionId:focusId,questions,observations,confirmed:j.evidence,now:Date.now()});
}
