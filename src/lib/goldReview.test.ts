import {describe,it,expect} from 'vitest';
import {buildGoldReviewSnapshot,buildGoldReviewPlan,isGoldExamDay} from './goldReview';
import {buildGoldCoachPlan,type GoldEligible,type GoldPlanningItem} from './goldCoachPlan';
import type {ScoredActivity} from './c1CaseProgress';
const day=86400000,now=Date.parse('2026-12-05T12:00:00Z');
const q=(id:string,family:string,extra:Partial<GoldEligible>={}):GoldEligible=>({id,family,topicNumber:1,versionId:'v1',manualAnchor:'T01-E01-R001',historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false,...extra});
const a=(questionId:string,sessionId:string,days:number,isCorrect:boolean):ScoredActivity=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
const build=(pool:GoldEligible[],activity:ScoredActivity[],scope=pool,deferred=new Set<string>(),blocked=new Set<string>(),exam?:string)=>buildGoldReviewSnapshot(pool,scope,activity,now,deferred,blocked,exam);
describe('GL-TEMA-06 review calendar and candidate selection',()=>{
 it('counts unique observed families, respects future dates and excludes untouched or reserved material',()=>{
   const pool=[q('a','due'),q('b','due'),q('c','future'),q('d','unseen'),q('e','reserved',{reserved:true}),q('f','deferred'),q('g','active')];
   const activity=[a('a','s1',4,true),a('c','s2',0,true),a('e','s3',4,true),a('f','s4',4,true),a('g','s5',4,true),a('d','future',-1,true)];
   const r=build(pool,activity,pool,new Set(['f']),new Set(['f','g']));
   expect(r.overview).toMatchObject({observed:4,due:2,available:1,deferred:1,activeBlocked:1,dates:[{day:'2026-12-06',count:1}],dueVariantAvailable:1});
   expect(r.candidates.map(c=>c.questionId)).toEqual(['b']);
 });
 it('keeps canonical family timing across a rule boundary and respects cooldown and deferral elsewhere in the family',()=>{
   const pool=[q('a','shared',{operation:'reconocimiento'}),q('b','shared',{operation:'aplicacion',manualAnchor:'T01-E01-R002'})];
   const history=[a('a','s1',4,true)];
   expect(build(pool,history,[pool[1]]).candidates[0]).toMatchObject({questionId:'b',variant:true});
   expect(build(pool,[...history,a('a','s2',0,true)],[pool[1]]).candidates).toEqual([]);
   expect(build(pool,history,[pool[1]],new Set(['a']),new Set(['a'])).overview).toMatchObject({deferred:1,available:0});
 });
 it('repairs the unresolved original item before using a different variant',()=>{
   const pool=[q('a','wrong'),q('b','wrong'),q('c','new')];
   const r=build(pool,[a('a','s1',4,false)]);
   expect(r.candidates.map(c=>c.questionId)).toEqual(['a']);expect(r.candidates[0].difficulty).toBe(true);
 });
 it('prefers a different independent unit and operation over an older redundant paraphrase',()=>{
   const pool=[q('a','f',{redundancyGroup:'g',operation:'reconocimiento'}),q('b','f',{redundancyGroup:'g',operation:'reconocimiento'}),q('c','f',{operation:'aplicacion'})];
   const r=build(pool,[a('b','s1',9,true),a('c','s2',7,true),a('a','s3',4,true)]);
   // Third credited retrieval may have a seven-day interval. Advance time to
   // the actual due date rather than forcing an early practice.
   const later=buildGoldReviewSnapshot(pool,pool,[a('b','s1',9,true),a('c','s2',7,true),a('a','s3',4,true)],now+8*day,new Set(),new Set());
   expect(r.overview.observed).toBe(1);expect(later.candidates[0]).toMatchObject({questionId:'c',variant:true});
 });
 it('flags repeated single-unit evidence, not mastery or a probability of forgetting',()=>{
   const pool=[q('a','f',{redundancyGroup:'g'}),q('b','f',{redundancyGroup:'g'})];
   const r=build(pool,[a('a','s1',12,true),a('b','s2',9,true),a('a','s3',5,true)]);
   expect(r.overview).toMatchObject({limitedEvidence:1,repeatedOnly:1,dueVariantAvailable:0});
   expect(r.candidates).toHaveLength(1);
 });
 it('uses the optional exam date only to prioritize already due families and reports later revisions',()=>{
   const pool=[q('a','old'),q('b','wrong'),q('c','future')];
   const history=[a('a','s1',10,true),a('b','s2',2,false),a('c','s3',0,true)];
   expect(build(pool,history).candidates.map(c=>c.questionId)).toEqual(['a','b']);
   const exam=build(pool,history,pool,new Set(),new Set(),'2026-12-05');
   expect(exam.overview).toMatchObject({daysToExam:0,examPriority:true,afterExam:1});
   expect(exam.candidates.map(c=>c.questionId)).toEqual(['b','a']);
   expect(build(pool,history,pool,new Set(),new Set(),'2026-12-04').overview.examPriority).toBe(false);
   expect(isGoldExamDay('2027-02-29')).toBe(false);expect(isGoldExamDay('2028-02-29')).toBe(true);
 });
 it('uses the Madrid study date at a day boundary and never selects a future review on the same calendar day',()=>{
   const pool=[q('a','f')];
   const at=Date.parse('2026-12-05T23:30:00Z'),history=[{questionId:'a',sessionId:'s',answeredAt:'2026-12-05T12:00:00Z',isCorrect:true}];
   const r=buildGoldReviewSnapshot(pool,pool,history,at,new Set(),new Set());
   expect(r.overview).toMatchObject({dayKey:'2026-12-06',available:0,dates:[{day:'2026-12-06',count:1}]});
 });
 it('returns at most five distinct due families and no discovery fallback when all are blocked',()=>{
   const pool=Array.from({length:8},(_,i)=>q(String(i+1),'f'+i));
   const questions:GoldPlanningItem[]=pool.map(q=>({id:q.id,planningOnly:true}));
   const activity=pool.slice(0,7).map((q,i)=>a(q.id,'s'+i,3,true));
   const base=buildGoldCoachPlan(questions,pool,activity,20,now);
   const p=buildGoldReviewPlan(base,questions,build(pool,activity));
   expect(p.gold.reviewOnly).toBe(true);expect(p.theory).toHaveLength(5);
   expect(new Set(p.theory.map(q=>q.id)).size).toBe(5);expect(p.theory.some(q=>q.id==='8')).toBe(false);
   const locked=new Set(pool.map(q=>q.id)),empty=buildGoldReviewPlan(base,questions,build(pool,activity,pool,locked,locked));
   expect(empty.kind).toBe('waiting');expect(empty.theory).toEqual([]);expect(empty.gold.planner?.blocks).toEqual([]);
 });
});
