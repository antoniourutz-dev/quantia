// GL-03: experimental priority layer. No writes, no global score, no exam forecast.
import type { FamilyQuestion } from './goldFamilyEvidence';
import {buildGoldKnowledgeProfile} from './goldKnowledgeProfile';
import {goldStudyDay} from './goldStudyDay';
import type { ScoredActivity } from './c1CaseProgress';

export type HistoricalSignal = 'direct_candidate'|'thematic_candidate'|'ivap_origin'|'unknown';
export type PriorityReason = 'repair'|'confirm'|'discover'|'retention';
export type PriorityQuestion = FamilyQuestion & { historicalSignal: HistoricalSignal };
export type PriorityCandidate = {
  family:string; questionId:string; reason:PriorityReason; historicalSignal:HistoricalSignal;
  lastAnsweredAt:number|null; manualAnchor?:string; failureStreak?:number; reviewDueAt?:number;
};
const signalRank:Record<HistoricalSignal,number>={direct_candidate:0,thematic_candidate:1,ivap_origin:2,unknown:3};
const isCandidateArray=(v:unknown):boolean=>Array.isArray(v)&&v.some(x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0);
// These are editorial candidate signals, NOT verified historic frequencies.
export function classifyIvapSignal(metadata:unknown):HistoricalSignal {
  if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return 'unknown';
  const m=metadata as Record<string,unknown>;
  if(isCandidateArray(m.historic_direct_rule_candidates))return 'direct_candidate';
  if(isCandidateArray(m.historic_battery_candidates)||isCandidateArray(m.historic_battery_related))return 'thematic_candidate';
  if(typeof m.release==='string'&&/^IVAP-T\d{2}-GOLD-\d+$/.test(m.release))return 'ivap_origin';
  return 'unknown';
}

// GL-05.1: coverage of available families, not a measure of mastery.
export type TopicCoverage = {total:number;seen:number};
export function goldTopicKey(family:string):string {
 return /^GF-(T\d{2})-/.exec(family)?.[1]??'unassigned';
}
export function rankGoldCandidates(candidates:readonly PriorityCandidate[],limit:number,coverage:ReadonlyMap<string,TopicCoverage>=new Map()):PriorityCandidate[]{
 const size=Number.isFinite(limit)?Math.max(0,Math.trunc(limit)):0;
 if(!size)return [];
 const order={repair:0,confirm:1,discover:2,retention:3};
 const stable=(a:PriorityCandidate,b:PriorityCandidate)=>a.family.localeCompare(b.family)||a.questionId.localeCompare(b.questionId);
 const compareAge=(a:PriorityCandidate,b:PriorityCandidate)=>(a.lastAnsweredAt??-Infinity)-(b.lastAnsweredAt??-Infinity);
 const review=candidates.filter(c=>c.reason==='repair'||c.reason==='confirm').sort((a,b)=>order[a.reason]-order[b.reason]||(b.failureStreak??0)-(a.failureStreak??0)||signalRank[a.historicalSignal]-signalRank[b.historicalSignal]||compareAge(a,b)||stable(a,b));
 const retention=candidates.filter(c=>c.reason==='retention').sort((a,b)=>compareAge(a,b)||signalRank[a.historicalSignal]-signalRank[b.historicalSignal]||stable(a,b));
 const due=candidates.filter(c=>Number.isFinite(c.reviewDueAt)).sort((a,b)=>a.reviewDueAt!-b.reviewDueAt!||order[a.reason]-order[b.reason]||stable(a,b));
 const result:PriorityCandidate[]=[],families=new Set<string>(),ids=new Set<string>();
 const counts=new Map<string,number>(),totals=new Map<string,number>();
 const distinct=new Set<string>();
 for(const c of candidates){if(distinct.has(c.family))continue;distinct.add(c.family);const k=goldTopicKey(c.family);totals.set(k,(totals.get(k)??0)+1);}
 const available=(c:PriorityCandidate)=>!families.has(c.family)&&!ids.has(c.questionId);
 const ratio=(k:string)=>{
   const v=coverage.get(k);
   return ((v?.seen??0)+(counts.get(k)??0))/Math.max(1,v?.total??totals.get(k)??1);
 };
 // Availability only decreases. Each ordered lane can therefore skip consumed
 // families/IDs once, including discoveries selected through the due lane.
 const head=(items:readonly PriorityCandidate[])=>{
   let index=0;
   return ()=>{while(index<items.length&&!available(items[index]))index++;return items[index];};
 };
 const nextReview=head(review),nextRetention=head(retention),nextDue=head(due);
 type DiscoveryEntry={candidate:PriorityCandidate;index:number};
 const discovery=new Map<string,{items:DiscoveryEntry[];position:number}>();
 const compareDiscovery=(a:DiscoveryEntry,b:DiscoveryEntry)=>
   signalRank[a.candidate.historicalSignal]-signalRank[b.candidate.historicalSignal]||
   stable(a.candidate,b.candidate)||a.index-b.index;
 for(const [index,candidate] of candidates.entries())if(candidate.reason==='discover'){
   const topic=goldTopicKey(candidate.family),queue=discovery.get(topic)??{items:[],position:0};
   queue.items.push({candidate,index});discovery.set(topic,queue);
 }
 for(const queue of discovery.values())queue.items.sort(compareDiscovery);
 const nextDiscovery=()=>{
   let best:DiscoveryEntry|undefined,bestRatio=0;
   // Every item in one topic has the same changing coverage ratio. Only its
   // first available item can win; sorting the entire remaining pool per slot
   // made a complete 34-topic plan quadratic in its number of families.
   for(const [topic,queue] of discovery){
     while(queue.position<queue.items.length&&!available(queue.items[queue.position].candidate))queue.position++;
     const entry=queue.items[queue.position];
     if(!entry)continue;
     const value=ratio(topic);
     if(!best||(value-bestRatio||compareDiscovery(entry,best))<0){best=entry;bestRatio=value;}
   }
   return best?.candidate;
 };
 // 3 review, 1 discovery, 1 retention per five slots, with fallback
 // to available work. Coverage is adjusted after each discovery.
 const cycle=['review','review','discovery','retention','review'] as const;
 for(let i=0;i<size;i++){
   const preferred=cycle[i%cycle.length];
   const r=nextReview(),t=nextRetention(),d=nextDiscovery();
   // Give a due review the first slot, while preserving the discovery quota.
   const c=(i%5===0||preferred==='retention'?nextDue():undefined)??(preferred==='review'?r:preferred==='retention'?t:d)??r??t??d;
   if(!c)break;
   result.push(c);families.add(c.family);ids.add(c.questionId);
   if(c.reason==='discover'){const k=goldTopicKey(c.family);counts.set(k,(counts.get(k)??0)+1);}
 }
 return result;
}

export type GoldStudyIntervention={family:string;questionId:string;failures:number;lastErrorAt:number;manualAnchor:string;basis?:'item_streak'|'family_errors'};
// Count consecutive failed sessions for the SAME item. Distinct event IDs
// or multiple attempts within a session do not establish persistent error.
// An intervening correct response resets that item's streak.
export function goldFailureStreaks(questions:readonly PriorityQuestion[],activity:readonly ScoredActivity[],now:number):Map<string,{failures:number;lastErrorAt:number}>{
 const allowed=new Set(questions.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>q.id));
 const byQuestion=new Map<string,Map<string,ScoredActivity>>();
 for(const e of activity){
   const at=Date.parse(e.answeredAt);
   if(!allowed.has(e.questionId)||!e.sessionId||typeof e.isCorrect!=='boolean'||!Number.isFinite(at)||at>now)continue;
   const sessions=byQuestion.get(e.questionId)??new Map<string,ScoredActivity>(),old=sessions.get(e.sessionId);
   if(!old||at>Date.parse(old.answeredAt)||(at===Date.parse(old.answeredAt)&&!e.isCorrect))sessions.set(e.sessionId,e);
   byQuestion.set(e.questionId,sessions);
 }
 const out=new Map<string,{failures:number;lastErrorAt:number}>();
 for(const [id,sessions] of byQuestion){
   let failures=0,lastErrorAt=0;
   for(const e of [...sessions.values()].sort((a,b)=>Date.parse(a.answeredAt)-Date.parse(b.answeredAt)||Number(b.isCorrect)-Number(a.isCorrect)||a.sessionId.localeCompare(b.sessionId))){
     if(e.isCorrect){failures=0;lastErrorAt=0;}else{failures++;lastErrorAt=Date.parse(e.answeredAt);}
   }
   if(failures)out.set(id,{failures,lastErrorAt});
 }
 return out;
}
export function findGoldStudyIntervention(questions:readonly PriorityQuestion[],activity:readonly ScoredActivity[],now:number):GoldStudyIntervention|null{
 if(!Number.isFinite(now))return null;
 const streaks=goldFailureStreaks(questions,activity,now);
 const candidates:GoldStudyIntervention[]=questions.flatMap(q=>{
   const s=streaks.get(q.id);
   return q.direct&&!q.reserved&&!q.inCase&&!q.assessment&&q.family&&q.manualAnchor&&s&&s.failures>=2?
      [{family:q.family,questionId:q.id,failures:s.failures,lastErrorAt:s.lastErrorAt,manualAnchor:q.manualAnchor,basis:'item_streak' as const}]:[];
 });
 // A persistent difficulty may involve distinct questions, not just repetition.
 // Require two independent wrong units in separate sessions, in the same anchored
 // section, with the most recent result for each item still wrong.
 const valid=questions.filter(q=>q.direct&&!q.reserved&&!q.inCase&&!q.assessment&&q.family&&q.manualAnchor);
 const latest=new Map<string,ScoredActivity>(),ids=new Set(valid.map(q=>q.id));
 for(const e of activity){
   const at=Date.parse(e.answeredAt),old=latest.get(e.questionId);
   if(!ids.has(e.questionId)||!e.sessionId||typeof e.isCorrect!=='boolean'||!Number.isFinite(at)||at>now)continue;
   if(!old||at>Date.parse(old.answeredAt)||(at===Date.parse(old.answeredAt)&&!e.isCorrect))latest.set(e.questionId,e);
 }
 const groups=new Map<string,PriorityQuestion[]>();
 for(const q of valid){
   const e=latest.get(q.id);
   if(!e||e.isCorrect||now-Date.parse(e.answeredAt)>14*86400000)continue;
   const key=JSON.stringify([q.family,q.manualAnchor]),g=groups.get(key)??[];g.push(q);groups.set(key,g);
 }
 for(const group of groups.values()){
   const independent=(q:PriorityQuestion)=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id;
   const units=new Set(group.map(independent)),sessions=new Set(group.map(q=>latest.get(q.id)!.sessionId));
   if(units.size<2||sessions.size<2)continue;
   // At least one pair must establish both independence conditions together.
   if(!group.some(a=>group.some(b=>independent(a)!==independent(b)&&latest.get(a.id)!.sessionId!==latest.get(b.id)!.sessionId)))continue;
   const focus=[...group].sort((a,b)=>Date.parse(latest.get(b.id)!.answeredAt)-Date.parse(latest.get(a.id)!.answeredAt)||a.id.localeCompare(b.id))[0];
   if(candidates.some(c=>c.family===focus.family&&c.manualAnchor===focus.manualAnchor))continue;
   candidates.push({family:focus.family,questionId:focus.id,failures:units.size,lastErrorAt:Date.parse(latest.get(focus.id)!.answeredAt),manualAnchor:focus.manualAnchor!,basis:'family_errors'});
 }
 return candidates.sort((a,b)=>b.failures-a.failures||b.lastErrorAt-a.lastErrorAt||a.family.localeCompare(b.family)||a.questionId.localeCompare(b.questionId))[0]??null;
}

// Reuses existing C1 readiness/cooldown and owner-scoped scored activity.
// Caller must intersect with the current authorized theory snapshot, validate
// reservations and assessment exclusion, and provide only safe metadata.
export function buildGoldStudyPriority(
  questions: readonly PriorityQuestion[], activity: readonly ScoredActivity[], limit:number, now:number,
):PriorityCandidate[] {
  if(!Number.isFinite(now))return [];
  const eligible=[...new Map(questions.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>[q.id,q])).values()];
  const byId=new Map(eligible.map(q=>[q.id,q]));
  const valid=activity.filter(e=>byId.has(e.questionId)&&e.sessionId&&typeof e.isCorrect==='boolean'&&Number.isFinite(Date.parse(e.answeredAt))&&Date.parse(e.answeredAt)<=now);
  const start=goldStudyDay(now).start;
  const today=new Set(valid.filter(e=>Date.parse(e.answeredAt)>=start).map(e=>e.questionId));
  const last=new Map<string,number>();
  for(const e of valid)last.set(e.questionId,Math.max(last.get(e.questionId)??-Infinity,Date.parse(e.answeredAt)));
  // GOLD-MEMORY controls when an observed family is eligible again.
  const evidence=buildGoldKnowledgeProfile(eligible,valid,now);
  const candidates:PriorityCandidate[]=[];
  const streaks=goldFailureStreaks(eligible,valid,now);
  const coverage=new Map<string,TopicCoverage>();
  for(const f of evidence){const key=goldTopicKey(f.family),entry=coverage.get(key)??{total:0,seen:0};entry.total++;if(f.state!=='unseen')entry.seen++;coverage.set(key,entry);}
  for(const f of evidence){
    const members=f.questionIds.map(id=>byId.get(id)!).filter(Boolean);
    if(f.state!=='unseen'&&!f.reviewDue)continue;
    const available=members;
    if(!available.length)continue;
    const preferred=f.nextAction&&available.find(q=>q.id===f.nextAction?.questionId);
    // If the family has a wrong answer today, defer the whole family until a new day.
    // Avoid instant feedback leakage into a different item in the same family.
    if(members.some(q=>today.has(q.id)))continue;
    const usedUnits=new Set(members.filter(q=>last.has(q.id)).map(q=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id));
    const independentVariant=available.find(q=>!last.has(q.id)&&!usedUnits.has(q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id));
    const question=preferred||independentVariant||available.find(q=>f.incorrectIds.includes(q.id))||[...available].sort((a,b)=>(last.get(a.id)??-Infinity)-(last.get(b.id)??-Infinity)||a.id.localeCompare(b.id))[0];
    const reason:PriorityReason=f.state==='reinforce'?'repair':f.state==='unseen'?'discover':independentVariant?'confirm':'retention';
    const historicalSignal=members.reduce<HistoricalSignal>((best,q)=>signalRank[q.historicalSignal]<signalRank[best]?q.historicalSignal:best,'unknown');
    const lastAnsweredAt=members.reduce<number|null>((v,q)=>last.has(q.id)?Math.max(v??-Infinity,last.get(q.id)!):v,null);
    candidates.push({family:f.family,questionId:question.id,reason,historicalSignal,lastAnsweredAt,manualAnchor:question.manualAnchor,failureStreak:Math.max(0,...members.map(q=>streaks.get(q.id)?.failures??0)),reviewDueAt:f.reviewDue?f.suggestedReviewAt??undefined:undefined});
  }
  return rankGoldCandidates(candidates,limit,coverage);
}
