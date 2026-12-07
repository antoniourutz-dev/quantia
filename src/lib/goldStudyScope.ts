import {isGoldTopicNumber} from './goldCurriculum';
import type {GoldCoachPlan,GoldPlanItem} from './goldCoachPlan';
import type {GoldJourney} from './goldJourneyApi';

const key=(userId:string)=>'kuantia.gold-learning.scope.v1:gv_adm_c1_2026:'+userId;
/** A local study preference, never an authorization, assignment or learning record. */
export function readGoldStudyScope(userId:string):number|null{
 if(!userId)return null;
 try{
  const raw=localStorage.getItem(key(userId));
  if(!raw||!/^\d+$/.test(raw))return null;
  const topic=Number(raw);return isGoldTopicNumber(topic)?topic:null;
 }catch{return null;}
}
export function saveGoldStudyScope(userId:string,topicNumber:number|null):boolean{
 if(!userId||(topicNumber!==null&&!isGoldTopicNumber(topicNumber)))return false;
 try{localStorage.setItem(key(userId),topicNumber===null?'integral':String(topicNumber));return true;}catch{return false;}
}

/** An active assignment created concurrently wins over the requested plan.
 * Do not auto-launch it as if it were the student's new scoped choice. */
export function matchesGoldScopedPlan(journey:GoldJourney,plan:GoldCoachPlan<GoldPlanItem>,topicNumber:number|null):boolean{
 if(topicNumber===null)return true;
 if(plan.gold.manual?.topicNumber!==topicNumber)return false;
 if(journey.kind==='focus')return plan.kind==='study'&&journey.topic_number===topicNumber&&
  journey.manual_version_id===plan.gold.manual.versionId&&journey.manual_anchor===plan.gold.manual.anchor&&
  String(journey.focus_question_id)===plan.gold.intervention?.questionId;
 if(plan.kind!=='practice'||journey.question_ids.length!==plan.theory.length)return false;
 const ids=new Set(plan.theory.map(q=>q.id));
 return ids.size===plan.theory.length&&new Set(journey.question_ids).size===journey.question_ids.length&&journey.question_ids.every(id=>ids.has(String(id)));
}
