import { describe,it,expect } from 'vitest';
import { rankGoldCandidates, classifyIvapSignal, buildGoldStudyPriority, goldTopicKey, type PriorityCandidate, type PriorityQuestion, type TopicCoverage } from './goldStudyPriority';
const mk=(family:string,reason:PriorityCandidate['reason'],historicalSignal:PriorityCandidate['historicalSignal'],lastAnsweredAt:number|null=null,questionId=family):PriorityCandidate=>({family,reason,historicalSignal,lastAnsweredAt,questionId});
const now=Date.parse('2026-12-03T12:00:00Z'),day=86400000;
const q=(id:string,family:string,extra:Partial<PriorityQuestion>={}):PriorityQuestion=>({id,family,direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown',...extra});
const e=(questionId:string,days:number,isCorrect:boolean,sessionId='s')=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});

// Previous full-pool policy kept as a small-input oracle. The optimized queues
// must preserve its exact selection order, including stable ties and fallbacks.
function referenceRanking(candidates:readonly PriorityCandidate[],limit:number,coverage:ReadonlyMap<string,TopicCoverage>=new Map()):PriorityCandidate[]{
 const size=Number.isFinite(limit)?Math.max(0,Math.trunc(limit)):0;
 if(!size)return [];
 const signalRank={direct_candidate:0,thematic_candidate:1,ivap_origin:2,unknown:3};
 const order={repair:0,confirm:1,discover:2,retention:3};
 const stable=(a:PriorityCandidate,b:PriorityCandidate)=>a.family.localeCompare(b.family)||a.questionId.localeCompare(b.questionId);
 const compareAge=(a:PriorityCandidate,b:PriorityCandidate)=>(a.lastAnsweredAt??-Infinity)-(b.lastAnsweredAt??-Infinity);
 const review=candidates.filter(c=>c.reason==='repair'||c.reason==='confirm').sort((a,b)=>order[a.reason]-order[b.reason]||(b.failureStreak??0)-(a.failureStreak??0)||signalRank[a.historicalSignal]-signalRank[b.historicalSignal]||compareAge(a,b)||stable(a,b));
 const retention=candidates.filter(c=>c.reason==='retention').sort((a,b)=>compareAge(a,b)||signalRank[a.historicalSignal]-signalRank[b.historicalSignal]||stable(a,b));
 const discovery=candidates.filter(c=>c.reason==='discover');
 const due=candidates.filter(c=>Number.isFinite(c.reviewDueAt)).sort((a,b)=>a.reviewDueAt!-b.reviewDueAt!||order[a.reason]-order[b.reason]||stable(a,b));
 const result:PriorityCandidate[]=[],families=new Set<string>(),ids=new Set<string>();
 const counts=new Map<string,number>(),totals=new Map<string,number>(),distinct=new Set<string>();
 for(const c of candidates){if(distinct.has(c.family))continue;distinct.add(c.family);const key=goldTopicKey(c.family);totals.set(key,(totals.get(key)??0)+1);}
 const available=(c:PriorityCandidate)=>!families.has(c.family)&&!ids.has(c.questionId);
 const ratio=(c:PriorityCandidate)=>{const key=goldTopicKey(c.family),value=coverage.get(key);return ((value?.seen??0)+(counts.get(key)??0))/Math.max(1,value?.total??totals.get(key)??1);};
 const cycle=['review','review','discovery','retention','review'] as const;
 for(let i=0;i<size;i++){
  const preferred=cycle[i%cycle.length],r=review.find(available),t=retention.find(available);
  const d=discovery.filter(available).sort((a,b)=>ratio(a)-ratio(b)||signalRank[a.historicalSignal]-signalRank[b.historicalSignal]||stable(a,b))[0];
  const c=(i%5===0||preferred==='retention'?due.find(available):undefined)??(preferred==='review'?r:preferred==='retention'?t:d)??r??t??d;
  if(!c)break;
  result.push(c);families.add(c.family);ids.add(c.questionId);
  if(c.reason==='discover'){const key=goldTopicKey(c.family);counts.set(key,(counts.get(key)??0)+1);}
 }
 return result;
}
describe('GL-03 ranking policy',()=>{
 it('repair beats historical confirmation',()=>expect(rankGoldCandidates([mk('a','confirm','direct_candidate'),mk('b','repair','unknown')],1)[0].family).toBe('b'));
 it('historical signal breaks equal priority',()=>expect(rankGoldCandidates([mk('a','repair','unknown'),mk('b','repair','thematic_candidate')],1)[0].family).toBe('b'));
 it('unknown is eligible',()=>expect(rankGoldCandidates([mk('u','discover','unknown')],1)).toHaveLength(1));
 it('reserves one of three slots for discovery',()=>expect(rankGoldCandidates([mk('a','repair','direct_candidate'),mk('b','repair','thematic_candidate'),mk('c','repair','unknown'),mk('d','discover','unknown')],3).map(x=>x.family)).toEqual(['a','b','d']));
 it('does not duplicate family or question',()=>expect(rankGoldCandidates([mk('a','repair','unknown',null,'1'),mk('a','confirm','unknown',null,'2'),mk('b','confirm','unknown',null,'1'),mk('c','discover','unknown',null,'3')],5)).toHaveLength(2));
 it('older evidence first within equal priority',()=>expect(rankGoldCandidates([mk('a','retention','unknown',20),mk('b','retention','unknown',10)],1)[0].family).toBe('b'));
 it('zero and invalid budgets',()=>{expect(rankGoldCandidates([mk('a','repair','unknown')],0)).toEqual([]);expect(rankGoldCandidates([mk('a','repair','unknown')],NaN)).toEqual([]);});
 it('stable ties and short pool',()=>expect(rankGoldCandidates([mk('z','repair','unknown'),mk('a','repair','unknown')],10).map(x=>x.family)).toEqual(['a','z']));
 it('matches the previous policy across mixed lanes, coverage, due dates and shared identities',()=>{
  const reasons:PriorityCandidate['reason'][]=['repair','confirm','discover','retention'];
  const signals:PriorityCandidate['historicalSignal'][]=['direct_candidate','thematic_candidate','ivap_origin','unknown'];
  for(let seed=1;seed<=40;seed++){
   let state=seed;
   const next=(max:number)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%max;};
   const coverage=new Map<string,TopicCoverage>();
   for(let topic=1;topic<=34;topic++)if(next(3))coverage.set('T'+String(topic).padStart(2,'0'),{total:next(50),seen:next(30)});
   const candidates=Array.from({length:80},(_,index):PriorityCandidate=>({
    family:next(5)?'GF-T'+String(next(34)+1).padStart(2,'0')+'-F'+next(12):'unassigned-'+next(4),
    questionId:'id-'+next(55),reason:reasons[next(4)],historicalSignal:signals[next(4)],
    lastAnsweredAt:next(3)?next(12)*day:null,reviewDueAt:next(3)?undefined:next(8)*day,
    failureStreak:next(4),manualAnchor:'input-position-'+index,
   }));
   for(const limit of [0,1,3,5,13,39,100,12.9]){
    expect(rankGoldCandidates(candidates,limit,coverage)).toEqual(referenceRanking(candidates,limit,coverage));
   }
  }
 });
 it('preserves stable ties and skips discoveries consumed through other lanes or topics',()=>{
  const candidates:PriorityCandidate[]=[
   {...mk('GF-T34-é','discover','unknown',null,'shared'),manualAnchor:'first'},
   {...mk('GF-T34-e\u0301','discover','unknown',null,'shared'),manualAnchor:'second'},
   {...mk('GF-T01-DUE','discover','unknown',null,'due'),reviewDueAt:1},
   mk('GF-T02-REPAIR','repair','unknown',null,'shared'),
   mk('GF-T01-DUE','retention','direct_candidate',0,'other'),
   mk('GF-T03-NEXT','discover','thematic_candidate',null,'shared'),
   mk('GF-T34-NEW','discover','unknown'),mk('GF-T01-NEW','discover','direct_candidate'),
  ];
  for(const coverage of [new Map<string,TopicCoverage>(),new Map([['T34',{total:0,seen:-1}],['T01',{total:2,seen:1}]])]){
   for(const limit of [1,3,5,20])expect(rankGoldCandidates(candidates,limit,coverage)).toEqual(referenceRanking(candidates,limit,coverage));
  }
 });
});
describe('GL-03 source signals',()=>{
 it('distinguishes candidate types and origin',()=>{expect(classifyIvapSignal({historic_direct_rule_candidates:[72]})).toBe('direct_candidate');expect(classifyIvapSignal({historic_battery_related:[99]})).toBe('thematic_candidate');expect(classifyIvapSignal({release:'IVAP-T07-GOLD-001'})).toBe('ivap_origin');});
 it('empty arrays and malformed provenance stay unknown',()=>{expect(classifyIvapSignal({historic_direct_rule_candidates:[],historic_battery_related:['foo']})).toBe('unknown');expect(classifyIvapSignal(null)).toBe('unknown');});
});
describe('GL-03 existing coach integration contract',()=>{
 it('offers another family variant despite repeated correct item',()=>expect(buildGoldStudyPriority([q('a','f'),q('b','f')],[e('a',6,true,'1'),e('a',3,true,'2')],5,now)).toMatchObject([{family:'f',questionId:'b',reason:'confirm'}]));
 it('defers a family answered today',()=>expect(buildGoldStudyPriority([q('a','f'),q('b','f')],[e('a',0,false)],5,now)).toEqual([]));
 it('excludes incomplete, reserved, case and assessment rows',()=>expect(buildGoldStudyPriority([q('a','a',{direct:false}),q('b','b',{reserved:true}),q('c','c',{inCase:true}),q('d','d',{assessment:true}),q('e','e')],[],10,now).map(x=>x.questionId)).toEqual(['e']));
 it('chooses fresh independent variant after a prior failure',()=>expect(buildGoldStudyPriority([q('a','f'),q('b','f')],[e('a',1,false)],5,now)).toMatchObject([{questionId:'b',reason:'repair'}]));
 it('does not call an exhausted single family mastered',()=>expect(buildGoldStudyPriority([q('a','f')],[e('a',3,true,'1'),e('a',1,true,'2')],5,now)).toEqual([]));
});
