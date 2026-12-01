import { describe,it,expect } from 'vitest';
import { activityKey,conceptKey } from './learningEngine';
import { emptyLedger,expose,exposeCase,submitItem,submitCase,pilotItems,pilotPlan,pilotConcepts,pilotCatalog,caseActivities } from './pilotSession';
const day=(n:number)=>new Date(Date.UTC(2026,11,n,12)).toISOString();
const get=(id:string)=>pilotItems.find(i=>i.ref.id===id)!;
function answer(ledger:ReturnType<typeof emptyLedger>,id:string,attempt:string,n:number,pass=true){
 const item=get(id),key=activityKey(item.ref),at=day(n);
 return submitItem(expose(ledger,key,attempt,at),{id:attempt,activityKey:key,at,assisted:false,answerId:pass?item.correctId:item.options.find(o=>o.id!==item.correctId)!.id}).ledger;
}
describe('LE-02 cross-topic learning session',()=>{
 it('records realistic browser UUID attempt IDs without exceeding the kernel limit',()=>{
  const l=answer(emptyLedger(),'c-r','pilot-00000000-0000-4000-8000-000000000001',1,false);
  expect(l.events[0].id.length).toBeLessThanOrEqual(200);
  expect(pilotPlan(l,day(1)).plan[0].reason).toBe('recent-error');
 });
 it('starts a single plan across three real source topics and five concepts',()=>{
  const {states,plan}=pilotPlan(emptyLedger(),day(1));
  expect(states).toHaveLength(5);expect(new Set(states.map(s=>s.concept.topic)).size).toBe(3);
  expect(plan.every(p=>p.reason==='unassessed'&&p.activity?.kind==='recall')).toBe(true);
  expect(pilotCatalog).toHaveLength(18);
 });
 it('combines constitutional, clock and spatial results without mixing concept identities',()=>{
  let l=answer(emptyLedger(),'g-r','a',1);
  l=answer(l,'c-r','b',1,false);l=answer(l,'s-r','c',1);
  const {states,plan}=pilotPlan(l,day(1));
  expect(states.find(s=>s.concept.conceptId==='reinforced-protection')?.lastObjectiveResult).toBe('pass');
  expect(states.find(s=>s.concept.conceptId==='three-clocks')?.lastObjectiveResult).toBe('fail');
  expect(states.find(s=>s.concept.conceptId==='keyboard')?.dueDay).toBeNull();
  expect(plan[0].reason).toBe('recent-error');
  expect(plan[0].concept.conceptId).toBe('three-clocks');
  expect(pilotPlan(l,day(2)).plan.filter(p=>p.reason==='due')).toHaveLength(3);
 });
 it('applies the same spaced policy across three different topics',()=>{
  let l=emptyLedger();
  for(const [i,id] of ['g-r','c-r','s-r'].entries())l=answer(l,id,'r'+i,1);
  for(const [i,id] of ['g-d','c-d','s-d'].entries())l=answer(l,id,'d'+i,2);
  const states=pilotPlan(l,day(2)).states.filter(s=>s.delayedIndependentPasses===1);
  expect(states).toHaveLength(3);expect(states.every(s=>s.dueDay==='2026-12-05')).toBe(true);
 });
 it('excludes abandoned variants from independent evidence and plan',()=>{
  let l=answer(emptyLedger(),'g-r','a',1);
  const item=get('g-d'),key=activityKey(item.ref);
  l=expose(l,key,'abandoned',day(2));
  expect(pilotPlan(l,day(2)).plan.find(p=>p.concept.conceptId==='reinforced-protection')?.activity).toBeNull();
  l=answer(l,'g-d','b',2);
  const s=pilotPlan(l,day(2)).states.find(s=>s.concept.conceptId==='reinforced-protection')!;
  expect(s.delayedIndependentPasses).toBe(0);expect(s.dueDay).toBe('2026-12-02');
 });
 it('keeps failures actionable on a previously exposed item',()=>{
  let l=answer(emptyLedger(),'g-r','a',1);
  l=answer(l,'g-r','b',1,false);
  expect(pilotPlan(l,day(1)).states.find(s=>s.concept.conceptId==='reinforced-protection')?.lastObjectiveResult).toBe('fail');
 });
 it('records each concept from one multiple-fault scenario exactly once',()=>{
  let l=exposeCase(emptyLedger(),'case',day(1));
  const result=submitCase(l,'case',day(1),[{targetId:'chair',ruleId:'chair'},{targetId:'footrest',ruleId:'chair'}]);
  l=result.ledger;
  expect(result.report).toMatchObject({detected:1,correctRules:1,omitted:1,falseAlarms:1});
  expect(l.events).toHaveLength(3);
  expect(new Set(l.events.map(e=>conceptKey(e.concept))).size).toBe(3);
  expect(l.events.filter(e=>e.result==='fail')).toHaveLength(2);
  expect(()=>submitCase(l,'case',day(1),[])).toThrow('Completed');
 });
 it('does not credit a case shown and abandoned as novel in a later attempt',()=>{
  let l=exposeCase(emptyLedger(),'abandoned',day(1));l=exposeCase(l,'retry',day(2));
  const r=submitCase(l,'retry',day(2),[{targetId:'chair',ruleId:'chair'},{targetId:'keyboard',ruleId:'keyboard'}]);
  expect(pilotPlan(r.ledger,day(2)).states.every(s=>s.transferIndependentPasses===0)).toBe(true);
  expect(caseActivities.length).toBe(3);
 });
 it('rejects fabricated responses, missing exposures and future exposure',()=>{
  const key=activityKey(get('g-r').ref);
  expect(()=>submitItem(emptyLedger(),{id:'a',activityKey:key,at:day(1),assisted:false,answerId:'0'})).toThrow();
  const l=expose(emptyLedger(),key,'a',day(2));
  expect(()=>pilotPlan(l,day(1))).toThrow('Future exposure');
  expect(()=>submitItem(l,{id:'a',activityKey:key,at:day(2),assisted:false,answerId:'nonexistent'})).toThrow('Invalid answer');
  expect(pilotConcepts.every(c=>c.ref.manualVersionId.length===36)).toBe(true);
 });
});
