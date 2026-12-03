// GL-03: experimental priority layer. No writes, no global score, no exam forecast.
import { buildGoldFamilyEvidence, type FamilyQuestion } from './goldFamilyEvidence';
import { buildC1MasteryMission } from './c1MasteryMission';
import type { ScoredActivity } from './c1CaseProgress';

export type HistoricalSignal = 'direct_candidate'|'thematic_candidate'|'ivap_origin'|'unknown';
export type PriorityReason = 'repair'|'confirm'|'discover'|'retention';
export type PriorityQuestion = FamilyQuestion & { historicalSignal: HistoricalSignal };
export type PriorityCandidate = {
  family:string; questionId:string; reason:PriorityReason; historicalSignal:HistoricalSignal;
  lastAnsweredAt:number|null; manualAnchor?:string;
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

export function rankGoldCandidates(candidates: readonly PriorityCandidate[], limit: number): PriorityCandidate[] {
  const size=Number.isFinite(limit)?Math.max(0,Math.trunc(limit)):0;
  if(!size)return [];
  const order={repair:0,confirm:1,discover:2,retention:3};
  const signal={direct_candidate:0,thematic_candidate:1,ivap_origin:2,unknown:3};
  const sorted=[...candidates].sort((a,b)=>order[a.reason]-order[b.reason]||signal[a.historicalSignal]-signal[b.historicalSignal]||(a.lastAnsweredAt??-Infinity)-(b.lastAnsweredAt??-Infinity)||a.family.localeCompare(b.family)||a.questionId.localeCompare(b.questionId));
  const result: PriorityCandidate[]=[];
  const families=new Set<string>();
  const ids=new Set<string>();
  const add=(c: PriorityCandidate)=>{if(result.length>=size||families.has(c.family)||ids.has(c.questionId))return;result.push(c);families.add(c.family);ids.add(c.questionId);};
  // Every three slots reserve one for unexplored material when available.
  const discovery=sorted.filter(c=>c.reason==='discover');
  const other=sorted.filter(c=>c.reason!=='discover');
  let i=0,j=0;
  while(result.length<size&&(i<other.length||j<discovery.length)){
    const takeDiscovery=(result.length%3===2&&j<discovery.length)||i>=other.length;
    if(takeDiscovery)add(discovery[j++]);else add(other[i++]);
  }
  return result;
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
  const start=new Date(now);start.setHours(0,0,0,0);
  const today=new Set(valid.filter(e=>Date.parse(e.answeredAt)>=start.getTime()).map(e=>e.questionId));
  const ready=new Set(buildC1MasteryMission(eligible,valid,now,eligible.length).batch.filter(q=>!today.has(q.id)).map(q=>q.id));
  const last=new Map<string,number>();
  for(const e of valid)last.set(e.questionId,Math.max(last.get(e.questionId)??-Infinity,Date.parse(e.answeredAt)));
  // GL-04 pilot: re-open retained items after seven days without a family answer.
  // This is a conservative experimental interval, not a mastery claim.
  const evidence=buildGoldFamilyEvidence(eligible,valid,now);
  const candidates:PriorityCandidate[]=[];
  for(const f of evidence){
    const members=f.questionIds.map(id=>byId.get(id)!).filter(Boolean);
    const lastFamilyAnswer=members.reduce<number|null>((v,q)=>last.has(q.id)?Math.max(v??-Infinity,last.get(q.id)!):v,null);
    const longTermDue=lastFamilyAnswer!==null&&now-lastFamilyAnswer>=7*86400000;
    const available=members.filter(q=>ready.has(q.id)||(longTermDue&&last.has(q.id)));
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
    candidates.push({family:f.family,questionId:question.id,reason,historicalSignal,lastAnsweredAt,manualAnchor:question.manualAnchor});
  }
  return rankGoldCandidates(candidates,limit);
}
