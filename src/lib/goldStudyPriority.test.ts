import { describe,it,expect } from 'vitest';
import { rankGoldCandidates, classifyIvapSignal, buildGoldStudyPriority, type PriorityCandidate, type PriorityQuestion } from './goldStudyPriority';
const mk=(family:string,reason:PriorityCandidate['reason'],historicalSignal:PriorityCandidate['historicalSignal'],lastAnsweredAt:number|null=null,questionId=family):PriorityCandidate=>({family,reason,historicalSignal,lastAnsweredAt,questionId});
const now=Date.parse('2026-12-03T12:00:00Z'),day=86400000;
const q=(id:string,family:string,extra:Partial<PriorityQuestion>={}):PriorityQuestion=>({id,family,direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown',...extra});
const e=(questionId:string,days:number,isCorrect:boolean,sessionId='s')=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
describe('GL-03 ranking policy',()=>{
 it('repair beats historical confirmation',()=>expect(rankGoldCandidates([mk('a','confirm','direct_candidate'),mk('b','repair','unknown')],1)[0].family).toBe('b'));
 it('historical signal breaks equal priority',()=>expect(rankGoldCandidates([mk('a','repair','unknown'),mk('b','repair','thematic_candidate')],1)[0].family).toBe('b'));
 it('unknown is eligible',()=>expect(rankGoldCandidates([mk('u','discover','unknown')],1)).toHaveLength(1));
 it('reserves one of three slots for discovery',()=>expect(rankGoldCandidates([mk('a','repair','direct_candidate'),mk('b','repair','thematic_candidate'),mk('c','repair','unknown'),mk('d','discover','unknown')],3).map(x=>x.family)).toEqual(['a','b','d']));
 it('does not duplicate family or question',()=>expect(rankGoldCandidates([mk('a','repair','unknown',null,'1'),mk('a','confirm','unknown',null,'2'),mk('b','confirm','unknown',null,'1'),mk('c','discover','unknown',null,'3')],5)).toHaveLength(2));
 it('older evidence first within equal priority',()=>expect(rankGoldCandidates([mk('a','retention','unknown',20),mk('b','retention','unknown',10)],1)[0].family).toBe('b'));
 it('zero and invalid budgets',()=>{expect(rankGoldCandidates([mk('a','repair','unknown')],0)).toEqual([]);expect(rankGoldCandidates([mk('a','repair','unknown')],NaN)).toEqual([]);});
 it('stable ties and short pool',()=>expect(rankGoldCandidates([mk('z','repair','unknown'),mk('a','repair','unknown')],10).map(x=>x.family)).toEqual(['a','z']));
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
