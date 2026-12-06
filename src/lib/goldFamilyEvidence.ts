// GOLD-LEARNING 001: pure, read-only experimental evidence model.
import type { ScoredActivity } from './c1CaseProgress';

export type FamilyQuestion = {
  id: string;
  family: string;
  operation?: string | null;
  redundancyGroup?: string | null;
  direct: boolean;
  reserved: boolean;
  inCase: boolean;
  assessment: boolean;
  manualAnchor?: string;
};
export type FamilyState = 'unseen' | 'reinforce' | 'single_item' | 'multiple_items' | 'varied_spaced';
export type FamilyEvidence = {
  family: string;
  state: FamilyState;
  independentCorrectUnits: number;
  questionIds: string[];
  unansweredIds: string[];
  incorrectIds: string[];
  transferVerified: false;
  nextAction: {kind:'variant'; questionId:string} | {kind:'review'; questionId:string; anchor?:string} | null;
};
const DAY = 86400000;
export function buildGoldFamilyEvidence(
  questions: readonly FamilyQuestion[],
  activity: readonly ScoredActivity[],
  now: number,
): FamilyEvidence[] {
  // Caller must supply the already authorized, approved, shared C1 snapshot.
  // Never query or expose reserved assessment data in this module.
  const pool = new Map(questions.filter(q=>q.id && q.family && q.direct && !q.reserved && !q.inCase && !q.assessment).map(q=>[q.id,q]));
  const sessions = new Map<string,ScoredActivity>();
  for (const e of activity) {
    const ts = Date.parse(e.answeredAt);
    if(!pool.has(e.questionId)||!e.sessionId||!Number.isFinite(ts)||ts>now||typeof e.isCorrect!=='boolean')continue;
    const k=JSON.stringify([e.questionId,e.sessionId]);
    const old=sessions.get(k);
    if(!old||ts>Date.parse(old.answeredAt)||(ts===Date.parse(old.answeredAt)&&!e.isCorrect))sessions.set(k,e);
  }
  const latest = new Map<string,ScoredActivity>();
  for(const e of sessions.values()){
    const old=latest.get(e.questionId);
    if(!old||Date.parse(e.answeredAt)>Date.parse(old.answeredAt)||(Date.parse(e.answeredAt)===Date.parse(old.answeredAt)&&!e.isCorrect))latest.set(e.questionId,e);
  }
  const families = new Map<string,FamilyQuestion[]>();
  for(const q of pool.values()){
    const g=families.get(q.family)??[];
    g.push(q);families.set(q.family,g);
  }
  return [...families].map(([family,qs]):FamilyEvidence=>{
    const unit=(q:FamilyQuestion)=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id;
    const correct=qs.filter(q=>latest.get(q.id)?.isCorrect===true);
    const incorrect=qs.filter(q=>latest.get(q.id)?.isCorrect===false);
    const unanswered=qs.filter(q=>!latest.has(q.id));
    const units=new Set(correct.map(unit));
    const varied=correct.some(a=>a.operation==='reconocimiento'&&correct.some(b=>
      b.operation==='aplicacion'&&unit(a)!==unit(b)&&latest.get(a.id)!.sessionId!==latest.get(b.id)!.sessionId&&
      Math.abs(Date.parse(latest.get(a.id)!.answeredAt)-Date.parse(latest.get(b.id)!.answeredAt))>=DAY));
    const state:FamilyState=incorrect.length?'reinforce':!correct.length?'unseen':units.size<2?'single_item':varied?'varied_spaced':'multiple_items';
    // Unanswered means no scored response in the supplied history, not proven novelty.
    const usedUnits=new Set(qs.filter(q=>latest.has(q.id)).map(unit));
    const variant=unanswered.find(q=>!usedUnits.has(unit(q)));
    const wrong=incorrect[0];
    const nextAction:FamilyEvidence['nextAction']=
      state==='reinforce'&&wrong
        ? variant?{kind:'variant',questionId:variant.id}:{kind:'review',questionId:wrong.id,anchor:wrong.manualAnchor}
        : (state==='single_item'||state==='unseen')&&variant
          ? {kind:'variant',questionId:variant.id}:null;
    return {family,state,independentCorrectUnits:units.size,questionIds:qs.map(q=>q.id),unansweredIds:unanswered.map(q=>q.id),
      incorrectIds:incorrect.map(q=>q.id),transferVerified:false,nextAction};
  });
}
