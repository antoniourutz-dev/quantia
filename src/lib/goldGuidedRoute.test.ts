import {describe,it,expect} from 'vitest';
import {buildGoldCoachPlan,type GoldEligible} from './goldCoachPlan';
import {buildGoldGuidedRoutePlan,createGoldGuidedRoutePlanner} from './goldGuidedRoute';
import type {ScoredActivity} from './c1CaseProgress';
import type {Question} from '../types';
const now=Date.parse('2026-12-05T12:00:00Z');
const item=(id:string,topic=1,rule=1,family=id,unit?:string):GoldEligible=>({id,topicNumber:topic,versionId:'v'+topic,manualAnchor:'T'+String(topic).padStart(2,'0')+'-E01-R'+String(rule).padStart(3,'0'),family:'F'+family,redundancyGroup:unit,historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false});
const question=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const event=(id:string,correct=true,days=0,session='s'+id):ScoredActivity=>({questionId:id,isCorrect:correct,sessionId:session,answeredAt:new Date(now-days*86400000).toISOString()});
const plan=(pool:GoldEligible[],activity:ScoredActivity[]=[],deferred=new Set<string>(),order:string[]=[])=>{
 const questions=pool.map(q=>question(q.id));
 return buildGoldGuidedRoutePlan(buildGoldCoachPlan(questions,pool,activity,20,now,new Set(),deferred),questions,pool,activity,now,deferred,order);
};
describe('Ordered guided learning route',()=>{
 it('starts with reading in the first section, never the least-practiced random topic',()=>{
  const p=plan([item('3',3),item('2',1,2),item('1')]);
  expect(p.kind).toBe('study');expect(p.gold.manual?.topicNumber).toBe(1);expect(p.gold.manual?.anchor).toContain('R001');
  expect(p.gold.route).toMatchObject({stage:'learning',position:1,checkedSections:0,totalSections:3});
  expect(p.theory.map(q=>q.id)).toEqual(['1']);
 });
 it('follows heading order from the published manual rather than the numeric rule identifier',()=>{
  const p=plan([item('1'),item('2',1,2)],[],new Set(),['T01-E01-R002','T01-E01-R001']);
  expect(p.gold.manual?.anchor).toBe('T01-E01-R002');
 });
 it('reuses the prepared result if published headings preserve the effective section order',()=>{
  const pool=[item('1'),item('2',1,2),item('3',2)],questions=pool.map(q=>question(q.id)),activity=[event('1',false)];
  const base=buildGoldCoachPlan(questions,pool,activity,20,now);
  const prepare=createGoldGuidedRoutePlanner(base,questions,pool,activity,now);
  const first=prepare();
  expect(prepare(['T01-E01-R001','T01-E01-R002','T01-E01-R999'])).toBe(first);
  const reordered=prepare(['T01-E01-R002','T01-E01-R001']);
  expect(reordered.gold.manual?.anchor).toBe('T01-E01-R002');
  expect(reordered).toEqual(buildGoldGuidedRoutePlan(base,questions,pool,activity,now,new Set(),['T01-E01-R002','T01-E01-R001']));
  expect(reordered.gold.route?.checkedSections).toBe(first.gold.route?.checkedSections);
 });
 it('requires independent initial evidence for every family before moving to another section',()=>{
  const pool=[item('1',1,1,'a'),item('2',1,1,'a'),item('3',1,2)];
  expect(plan(pool,[event('1')]).gold.manual?.anchor).toBe('T01-E01-R001');
  expect(plan(pool,[event('1'),event('2')]).gold.manual?.anchor).toBe('T01-E01-R002');
 });
 it('does not count duplicate variants as independent understanding',()=>{
  const p=plan([item('1',1,1,'a','same'),item('2',1,1,'a','same'),item('3',1,1,'a','other'),item('4',2)], [event('1'),event('2')]);
  expect(p.gold.route?.checkedSections).toBe(0);expect(p.gold.manual?.topicNumber).toBe(1);
 });
 it('keeps unresolved errors in the same section despite exceeding the daily goal',()=>{
  const pool=[item('1'),item('2',1,2),...Array.from({length:14},(_,i)=>item(String(i+10),2,i+1))];
  const activity=[event('1',false),...pool.slice(2).map(q=>event(q.id))];
  const p=plan(pool,activity);expect(p.gold.planner!.estimatedCompletedMinutes).toBeGreaterThan(20);
  expect(p.kind).toBe('study');expect(p.gold.manual?.anchor).toBe('T01-E01-R001');expect(p.gold.route?.position).toBe(1);
 });
 it('continues with the next actionable section without crediting a deferred unresolved section',()=>{
  const pool=[item('1'),item('2',2)],history=[event('1',false)];
  const p=plan(pool,history,new Set(['1']));
  expect(p.kind).toBe('study');expect(p.gold.route?.stage).toBe('learning');expect(p.gold.manual?.topicNumber).toBe(2);
  expect(p.gold.route?.checkedSections).toBe(0);expect(p.theory.map(q=>q.id)).toEqual(['2']);
  expect(p.description).toMatch(/Volveremos/);
  const resumed=plan(pool,[...history,event('2')]);
  expect(resumed.gold.manual?.topicNumber).toBe(1);expect(resumed.gold.route?.checkedSections).toBe(1);
 });
 it('waits only when every remaining incomplete section is deferred, without inventing evidence',()=>{
  const p=plan([item('1'),item('2',2)],[event('1',false)],new Set(['1','2']));
  expect(p.kind).toBe('waiting');expect(p.gold.route?.stage).toBe('waiting');
  expect(p.gold.manual?.topicNumber).toBe(1);expect(p.gold.route?.checkedSections).toBe(0);expect(p.theory).toEqual([]);
 });
 it('can work another pending family in the same section while one focus is deferred',()=>{
  const p=plan([item('1'),item('2'),item('3',2)],[],new Set(['1']));
  expect(p.kind).toBe('study');expect(p.gold.intervention?.questionId).toBe('2');expect(p.gold.manual?.topicNumber).toBe(1);
 });
 it('permits spaced review only from previously checked sections',()=>{
  const pool=[item('1'),item('2',1,2),item('3',2)];
  const p=plan(pool,[event('1',true,10),event('2',false)]);
  expect(p.gold.route?.stage).toBe('review');expect(p.theory.map(q=>q.id)).toEqual(['1']);
  expect(p.gold.manual?.topicNumber).toBe(1);
  const after=plan(pool,[event('1',true,10),event('2',false),{...event('1',true),answeredAt:new Date(now+1).toISOString()}]);
  // Future events never count as a completed review.
  expect(after.gold.route?.stage).toBe('review');
 });
 it('does not certify mastery or require an unbounded same-day exercise loop after the initial check',()=>{
  const p=plan([item('1')],[event('1')]);
  expect(p.kind).toBe('waiting');expect(p.gold.route).toMatchObject({stage:'complete',checkedSections:1,totalSections:1});
  expect(p.description).toMatch(/comprobación inicial/);expect(p.description).not.toMatch(/dominado/);
 });
 it('never draws questions outside the authorized current manual section',()=>{
  const p=plan([item('1'),{...item('2'),reserved:true},item('3',2)]);
  expect(p.theory.map(q=>q.id)).toEqual(['1']);expect(p.gold.route?.totalSections).toBe(2);
 });
 it('fills complementary places with unchecked families, not already correct ones',()=>{
  const pool=Array.from({length:10},(_,i)=>item(String(i+1)));
  const p=plan(pool,pool.slice(0,4).map(q=>event(q.id)));
  expect(p.gold.intervention?.questionId).toBe('5');
  expect(p.theory.map(q=>q.id)).toEqual(['6','7','8','9','5']);
 });
 it('does not reinsert a deferred family as a complementary question',()=>{
  const pool=Array.from({length:6},(_,i)=>item(String(i+1)));
  const p=plan(pool,[event('1',false)],new Set(['1']));
  expect(p.theory.map(q=>q.id)).not.toContain('1');
  expect(p.gold.route?.checkedSections).toBe(0);
 });
 it('does not prioritize an unanswered paraphrase of a correctly answered unit',()=>{
  const pool=[item('1',1,1,'shared','same'),item('2',1,1,'shared','same'),item('3',1,1,'shared','new'),item('4',1,1,'other')];
  const p=plan(pool,[event('1')]);
  expect(p.gold.intervention?.questionId).toBe('3');
  expect(p.theory.map(q=>q.id)).toEqual(['4','3']);
  expect(p.gold.route?.checkedSections).toBe(0);
 });
 it('still requires explicit correction of a previously failed redundant item',()=>{
  const pool=[item('1',1,1,'shared','same'),item('2',1,1,'shared','same'),item('3',1,2)];
  const p=plan(pool,[event('1'),event('2',false)]);
  expect(p.gold.intervention?.questionId).toBe('2');
  expect(p.gold.route?.checkedSections).toBe(0);
  expect(plan(pool,[event('1'),event('2',false,1,'failed'),event('2',true,0,'repair'),event('3')]).gold.route?.checkedSections).toBe(2);
 });
 it('does not defer a pending independent unit after a successful earlier focus',()=>{
  const pool=[item('1',1,1,'shared'),item('2',1,2,'shared'),item('3',1,2,'other')];
  const p=plan(pool,[event('1')],new Set(['1']));
  expect(p.gold.manual?.anchor).toBe('T01-E01-R002');
  expect(p.theory.map(q=>q.id)).toEqual(['3','2']);
  expect(p.gold.route?.checkedSections).toBe(0);
  const completed=plan(pool,[event('1'),event('2'),event('3')],new Set(['1']));
  expect(completed.gold.route?.checkedSections).toBe(2);
 });
 it('still defers an unresolved failed focus even when another unit was correct',()=>{
  const pool=[item('1',1,1,'shared'),item('2',1,2,'shared'),item('3',1,3)];
  const p=plan(pool,[event('1'),event('2',false)],new Set(['2']));
  expect(p.theory.map(q=>q.id)).toEqual(['3']);
  expect(p.gold.route?.checkedSections).toBe(0);
 });
 it('moves to the anchor with missing independent evidence for a cross-anchor family',()=>{
  const pool=[item('1',1,1,'shared'),item('2',1,2,'shared'),item('3',1,3)];
  const p=plan(pool,[event('1')]);
  expect(p.gold.manual?.anchor).toBe('T01-E01-R002');
  expect(p.theory.map(q=>q.id)).toEqual(['2']);
  expect(p.gold.route?.checkedSections).toBe(0);
  expect(plan(pool,[event('1'),event('2')]).gold.route?.checkedSections).toBe(2);
 });
 it('walks all 34 topics in section order, rebuilding from confirmed activity after every block',()=>{
  const pool=Array.from({length:34},(_,i)=>[item(String(i*4+1),i+1,1,'t'+i+'a'),item(String(i*4+2),i+1,1,'t'+i+'a'),item(String(i*4+3),i+1,2,'t'+i+'b'),item(String(i*4+4),i+1,2,'t'+i+'b')]).flat();
  const history:ScoredActivity[]=[];let previous=0;
  for(let n=0;n<68;n++){
   const p=plan(pool,history);
   expect(p.gold.route?.stage).toBe('learning');expect(p.gold.route!.position).toBe(previous+1);
   expect(p.gold.manual?.topicNumber).toBe(Math.floor(n/2)+1);expect(p.kind).toBe('study');
   for(const q of p.theory)history.push({...event(q.id),sessionId:'block-'+n,answeredAt:new Date(now-100000+n*1000).toISOString()});
   previous=p.gold.route!.position;
  }
  const complete=plan(pool,history);expect(complete.gold.route).toMatchObject({stage:'complete',checkedSections:68,totalSections:68});
  expect(complete.budget).toBe(20);expect(complete.gold.planner!.estimatedCompletedMinutes).toBeGreaterThan(20);
 });
});
