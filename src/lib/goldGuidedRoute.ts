import type {ScoredActivity} from './c1CaseProgress';
import {buildGoldKnowledgeProfile,type GoldKnowledgeEntry} from './goldKnowledgeProfile';
import {buildGoldStudyPriority} from './goldStudyPriority';
import {goldStudyDay} from './goldStudyDay';
import {buildGoldReviewSnapshot} from './goldReview';
import {goldTeachingSection,type GoldCoachPlan,type GoldPlanItem,type GoldEligible,type GoldLearningRoute} from './goldCoachPlan';

// Initial verification of the available material, never a claim of mastery.
// Two independent correct units when available; one-item families remain limited evidence.
export const goldInitiallyChecked=(f:GoldKnowledgeEntry)=>f.status!=='unseen'&&f.status!=='difficulty'&&
 f.independentCorrectUnits>=Math.min(2,f.availableIndependentUnits);
const sectionKey=(q:GoldEligible)=>JSON.stringify([q.topicNumber,q.versionId,q.manualAnchor]);

/** Sequential learning layered on the existing protected assignments and confirmed history. */
export function createGoldGuidedRoutePlanner<Q extends GoldPlanItem>(base:GoldCoachPlan<Q>,questions:Q[],metadata:GoldEligible[],activity:ScoredActivity[],now:number,deferredFocusIds:ReadonlySet<string>=new Set(),canonical?:{metadata:readonly GoldEligible[];activity:readonly ScoredActivity[]}):(anchorOrder?:readonly string[])=>GoldCoachPlan<Q>{
 const byQuestion=new Map(questions.filter(q=>!('correctAnswer' in q)||q.correctAnswer!==null).map(q=>[q.id,q]));
 const pool=metadata.filter(q=>byQuestion.has(q.id)&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment&&q.manualAnchor);
 const byId=new Map(pool.map(q=>[q.id,q]));
 const valid=activity.filter(e=>byId.has(e.questionId)&&e.sessionId&&typeof e.isCorrect==='boolean'&&Number.isFinite(Date.parse(e.answeredAt))&&Date.parse(e.answeredAt)<=now);
 const profile=buildGoldKnowledgeProfile(pool,valid,now),byFamily=new Map(profile.map(f=>[f.family,f]));
 const grouped=new Map<string,GoldEligible[]>();
 for(const q of pool){const key=sectionKey(q),section=grouped.get(key)??[];section.push(q);grouped.set(key,section);}
 const incorrectIds=new Set(profile.flatMap(f=>f.incorrectIds));
 const unansweredIds=new Set(profile.flatMap(f=>f.unansweredIds));
 const unitKey=(q:GoldEligible)=>JSON.stringify([q.family,q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id]);
 // The initial check is local to the selected material. A correct answer to
 // an identical redundancy unit in another rule is still the same evidence;
 // an unresolved local error always needs an explicit correction.
 const scopeFamilies=new Set(pool.map(q=>q.family));
 const evidencePool=canonical?canonical.metadata.filter(q=>scopeFamilies.has(q.family)):pool;
 const evidence=canonical?buildGoldKnowledgeProfile(evidencePool,canonical.activity,now):profile;
 const evidenceByFamily=new Map(evidence.map(f=>[f.family,f]));
 const unavailable=new Set(evidence.flatMap(f=>[...f.incorrectIds,...f.unansweredIds]));
 const correctUnits=new Set(evidencePool.filter(q=>!unavailable.has(q.id)).map(unitKey));
 const unitsByFamily=new Map<string,Set<string>>();
 for(const q of pool){const units=unitsByFamily.get(q.family)??new Set<string>();units.add(unitKey(q));unitsByFamily.set(q.family,units);}
 const initiallyChecked=(family:string)=>{
   const f=byFamily.get(family)!;
   if(!canonical)return goldInitiallyChecked(f);
   const units=unitsByFamily.get(family)!;
   return f.incorrectIds.length===0&&[...units].filter(u=>correctUnits.has(u)).length>=Math.min(2,units.size);
 };
 const pendingBySection=new Map([...grouped].map(([key,section])=>[key,[...new Set(section.map(q=>q.family))].filter(f=>!initiallyChecked(f))]));
 const pendingIn=(section:GoldEligible[])=>pendingBySection.get(sectionKey(section[0]))!;
 // An unanswered paraphrase of an already checked unit is not independent
 // evidence. A previously wrong item still needs an explicit correct answer.
 const freshIds=new Set(pool.filter(q=>unansweredIds.has(q.id)&&!correctUnits.has(unitKey(q))).map(q=>q.id));
 // A family can span more than one anchor. A correct item at this anchor
 // cannot supply missing independent evidence located in another section.
 const needsLocalEvidence=(section:GoldEligible[],family:string)=>{
  return section.some(q=>q.family===family&&(incorrectIds.has(q.id)||freshIds.has(q.id)));
 };
 const checked=(section:GoldEligible[])=>pendingIn(section).length===0;
 // A successful prior block may have scheduled review before all independent
 // units were checked (including units in a different manual anchor).
 // Only suppress a pending family if its deferred focus is still unresolved.
 const deferredFamilies=new Set(evidencePool.filter(q=>deferredFocusIds.has(q.id)&&(
  goldInitiallyChecked(evidenceByFamily.get(q.family)!)||unavailable.has(q.id)
 )).map(q=>q.family));
 const last=[...valid].sort((a,b)=>Date.parse(b.answeredAt)-Date.parse(a.answeredAt)||a.sessionId.localeCompare(b.sessionId))[0];
 const lastSession=last?valid.filter(e=>e.sessionId===last.sessionId):[];
 const sessionStart=lastSession.length?Math.min(...lastSession.map(e=>Date.parse(e.answeredAt))):now;
 const before=buildGoldKnowledgeProfile(pool,valid.filter(e=>Date.parse(e.answeredAt)<sessionStart&&e.sessionId!==last?.sessionId),now);
 const beforeMap=new Map(before.map(f=>[f.family,f]));
 const lastWasReview=lastSession.length>0&&lastSession.every(e=>goldInitiallyChecked(beforeMap.get(byId.get(e.questionId)!.family)!));
 // A published manual may reorder headings. Reuse the evidence prepared above,
 // and avoid a second plan build entirely if effective section order is identical.
 let previous:{order:string;plan:GoldCoachPlan<Q>}|null=null;
 return (anchorOrder=[])=>{
 const order=new Map(anchorOrder.map((anchor,i)=>[anchor,i]));
 const sections=[...grouped.values()].sort((a,b)=>a[0].topicNumber-b[0].topicNumber||
  (order.get(a[0].manualAnchor!)??Infinity)-(order.get(b[0].manualAnchor!)??Infinity)||a[0].manualAnchor!.localeCompare(b[0].manualAnchor!));
 const orderKey=JSON.stringify(sections.map(s=>sectionKey(s[0])));
 if(previous?.order===orderKey)return previous.plan;
 const firstPending=sections.findIndex(s=>!checked(s));
 // A server-scheduled deferral is not a pass. Continue with the next
 // actionable section and return to the earliest pending section when possible.
 const actionable=sections.findIndex(s=>pendingIn(s).some(f=>!deferredFamilies.has(f)&&needsLocalEvidence(s,f)));
 const frontier=actionable>=0?actionable:firstPending;
 const skippedDeferred=firstPending>=0&&frontier>firstPending;
 const checkedSections=sections.filter(checked).length;
 const earlier=firstPending<0?sections:sections.slice(0,firstPending);
 const earlierKeys=new Set(earlier.map(s=>sectionKey(s[0])));
 const earlierPool=pool.filter(q=>earlierKeys.has(sectionKey(q))&&!deferredFamilies.has(q.family));
 const reviews=canonical?buildGoldReviewSnapshot(evidencePool,earlierPool,canonical.activity,now,deferredFocusIds,deferredFocusIds).candidates:
   buildGoldStudyPriority(earlierPool,valid,pool.length,now)
    .filter(c=>byFamily.get(c.family)?.reviewDue).sort((a,b)=>(a.reviewDueAt??Infinity)-(b.reviewDueAt??Infinity)||a.family.localeCompare(b.family));
 const review=(frontier<0||last&&!lastWasReview)?reviews[0]:undefined;
 const section=review?sections.find(s=>sectionKey(s[0])===sectionKey(byId.get(review.questionId)!)):frontier<0?undefined:sections[frontier];
 let stage:GoldLearningRoute['stage']=review?'review':section?'learning':pool.length?'complete':'unavailable';
 let ids:string[]=[],focus:GoldEligible|undefined;
 const pending=section?pendingIn(section):[];
 if(stage==='review'&&section){ids=reviews.filter(c=>sectionKey(byId.get(c.questionId)!)===sectionKey(section![0])).slice(0,5).map(c=>c.questionId);}
 else if(section){
  const family=pending.find(f=>!deferredFamilies.has(f)&&needsLocalEvidence(section,f));
  if(!family)stage='waiting';
  else{
   const familyQuestions=section.filter(q=>q.family===family);
   const wrong=familyQuestions.find(q=>incorrectIds.has(q.id));
   const fresh=familyQuestions.find(q=>freshIds.has(q.id));
   focus=wrong??fresh??familyQuestions[0];
   ids=goldTeachingSection(pool,focus,{
    pendingFamilies:new Set(pending),deferredFamilies,
    unansweredIds:freshIds,incorrectIds,
   });
  }
 }
 const target=section?{topicNumber:section[0].topicNumber,versionId:section[0].versionId,anchor:section[0].manualAnchor!}:null;
 const route:GoldLearningRoute={stage,checkedSections,totalSections:sections.length,position:section?sections.indexOf(section)+1:sections.length,topicNumber:target?.topicNumber??null,anchor:target?.anchor??null,versionId:target?.versionId??null,pendingFamilies:pending.length};
 const kind=stage==='learning'?'study':stage==='review'?'practice':stage==='unavailable'?'empty':'waiting';
 const title=stage==='learning'?'Estudia este apartado':stage==='review'?'Repasamos lo anterior':stage==='waiting'?'Sigamos con este apartado':stage==='complete'?'Tu recorrido sigue en repaso':'No hay apartados disponibles';
 const description=stage==='learning'?(skippedDeferred?'Seguimos con el siguiente apartado disponible. Volveremos a los anteriores cuando toque su comprobación.':'Primero leeremos el apartado; después comprobaremos lo aprendido.'):stage==='review'?'Recordaremos un apartado ya trabajado antes de retomar el recorrido.':stage==='waiting'?'Este apartado sigue pendiente. Puedes estudiarlo mientras llega su próxima comprobación.':stage==='complete'?'Has realizado la comprobación inicial del material disponible. Los próximos repasos comprobarán su retención.':'Aún no hay material autorizado para preparar el recorrido.';
 const planner=base.gold.planner;
 const lane=stage==='review'?'review':section?.some(q=>byFamily.get(q.family)?.status==='difficulty')?'repair':'advance';
 const minutes=ids.length*(stage==='review'?1:2),reserve=stage==='learning'?minutes*2:minutes;
 const blocks=ids.length&&target?[{id:'guided-'+stage,kind:lane as 'review'|'repair'|'advance',mode:stage==='learning'?'study' as const:'practice' as const,estimatedMinutes:minutes,reservedMinutes:reserve,questionIds:ids,topicNumbers:[target.topicNumber],reason:description}]:[];
 const signature=JSON.stringify(['guided-route-v1',goldStudyDay(now).dayKey,base.budget,route,ids,last?.answeredAt??null]);
 const result:GoldCoachPlan<Q>={...base,kind,title,description,theory:ids.map(id=>byQuestion.get(id)!),study:target?{topicNumber:target.topicNumber,anchor:target.anchor}:null,estimatedMinutes:minutes,
  gold:{...base.gold,route,manual:target,objectiveLabel:undefined,
   intervention:focus&&target?{key:signature,family:focus.family,questionId:focus.id,failures:byFamily.get(focus.family)!.independentWrongUnits,lastErrorAt:byFamily.get(focus.family)!.lastEvidenceAt??0,manual:target}:null,
   planner:planner?{...planner,learningRoute:route,blocks,nextBlockId:blocks[0]?.id??null,signature,plannedMinutes:reserve,additionalMode:planner.estimatedCompletedMinutes>=planner.budgetMinutes,
    topics:planner.topics.map(t=>({...t,plannedQuestions:target?.topicNumber===t.topicNumber?ids.length:0})),
    lanes:planner.lanes.map(l=>({...l,plannedMinutes:l.kind===lane?reserve:0,questionCount:l.kind===lane?ids.length:0,allocatedMinutes:l.completedMinutes+(l.kind===lane?reserve:0)}))}:undefined}};
 previous={order:orderKey,plan:result};
 return result;
 };
}
export function buildGoldGuidedRoutePlan<Q extends GoldPlanItem>(base:GoldCoachPlan<Q>,questions:Q[],metadata:GoldEligible[],activity:ScoredActivity[],now:number,deferredFocusIds:ReadonlySet<string>=new Set(),anchorOrder:readonly string[]=[]):GoldCoachPlan<Q>{
 return createGoldGuidedRoutePlanner(base,questions,metadata,activity,now,deferredFocusIds)(anchorOrder);
}
