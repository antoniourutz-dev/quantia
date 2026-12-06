import {buildGoldFamilyEvidence,type FamilyEvidence,type FamilyQuestion} from './goldFamilyEvidence';
import type {ScoredActivity} from './c1CaseProgress';
import {buildGoldMemory,type GoldMemoryEntry} from './goldMemory';

export type GoldKnowledgeStatus='unseen'|'difficulty'|'initial'|'needs_confirmation'|'varied_spaced';
export type GoldKnowledgeEntry=FamilyEvidence&{
 status:GoldKnowledgeStatus;
 availableIndependentUnits:number;
 independentWrongUnits:number;
 observedSessions:number;
 lastEvidenceAt:number|null;
 suggestedReviewAt:number|null;
 reviewDue:boolean;
 memory?:GoldMemoryEntry;
};
export type GoldKnowledgeSummary={
 total:number;unseen:number;difficulty:number;initial:number;needsConfirmation:number;
 variedSpaced:number;reviewDue:number;deferred:number;
};
const unit=(q:FamilyQuestion)=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id;
/**
 * Rebuild the model from persisted, owner-scoped scored activity. No reading
 * confirmations, client scores, repetitions or unapproved items invent mastery.
 * Suggested intervals are experimental and do not replace the server's deferrals.
 */
export function buildGoldKnowledgeProfile(questions:readonly FamilyQuestion[],activity:readonly ScoredActivity[],now:number):GoldKnowledgeEntry[]{
 if(!Number.isFinite(now))return [];
 const pool=new Map(questions.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>[q.id,q]));
 const observations=new Map<string,{sessions:Set<string>;last:number}>();
 for(const e of activity){
   const q=pool.get(e.questionId),at=Date.parse(e.answeredAt);
   if(!q||!e.sessionId||typeof e.isCorrect!=='boolean'||!Number.isFinite(at)||at>now)continue;
   const item=observations.get(q.family)??{sessions:new Set<string>(),last:-Infinity};
   item.sessions.add(e.sessionId);item.last=Math.max(item.last,at);observations.set(q.family,item);
 }
 const memory=buildGoldMemory([...pool.values()],activity,now);
 return buildGoldFamilyEvidence([...pool.values()],activity,now).map(f=>{
   const observed=observations.get(f.family),last=observed?.last??null;
   const status:GoldKnowledgeStatus=f.state==='reinforce'?'difficulty':f.state==='single_item'?'initial':f.state==='multiple_items'?'needs_confirmation':f.state;
   const schedule=memory.get(f.family);
   const suggestedReviewAt=schedule?.nextReviewAt??null;
   return {...f,status,availableIndependentUnits:new Set(f.questionIds.map(id=>unit(pool.get(id)!))).size,
    independentWrongUnits:new Set(f.incorrectIds.map(id=>unit(pool.get(id)!))).size,
    observedSessions:observed?.sessions.size??0,lastEvidenceAt:last,suggestedReviewAt,
    reviewDue:suggestedReviewAt!==null&&suggestedReviewAt<=now,memory:schedule};
 });
}
export function summarizeGoldKnowledge(profile:readonly GoldKnowledgeEntry[],deferred:ReadonlySet<string>=new Set()):GoldKnowledgeSummary{
 const s:GoldKnowledgeSummary={total:profile.length,unseen:0,difficulty:0,initial:0,needsConfirmation:0,variedSpaced:0,reviewDue:0,deferred:0};
 for(const f of profile){
   if(f.status==='unseen')s.unseen++;
   if(f.status==='difficulty')s.difficulty++;
   if(f.status==='initial')s.initial++;
   if(f.status==='needs_confirmation')s.needsConfirmation++;
   if(f.status==='varied_spaced')s.variedSpaced++;
   if(deferred.has(f.family))s.deferred++;else if(f.reviewDue)s.reviewDue++;
 }
 return s;
}
