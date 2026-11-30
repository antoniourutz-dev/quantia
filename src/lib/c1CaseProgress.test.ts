import {describe,it,expect} from 'vitest';
import {summarizeC1Cases,summarizeC1Theory,type ScoredActivity} from './c1CaseProgress';
const cases=[{id:'a',title:'A',caseNumber:1,questionIds:['1','2']},{id:'b',title:'B',caseNumber:2,questionIds:['3','4']}];
const now=Date.parse('2026-11-30T12:00:00Z');
const event=(sessionId:string,questionId:string,isCorrect:boolean,answeredAt='2026-11-27T10:00:00Z'):ScoredActivity=>({sessionId,questionId,isCorrect,answeredAt});
describe('C1 practical progress',()=>{
  it('does not treat answers from separate sessions as a complete case',()=>{
    const a=summarizeC1Cases(cases,[event('s1','1',true),event('s2','2',true)],now).find(p=>p.id==='a')!;
    expect(a.answeredQuestions).toBe(2);expect(a.completeAttempts).toBe(0);expect(a.latestCompleteScore).toBeNull();
  });
  it('recommends due weak cases before new ones and ignores unrelated questions',()=>{
    const result=summarizeC1Cases(cases,[event('s1','1',true),event('s1','2',false),event('s1','99',true)],now);
    expect(result[0].id).toBe('a');expect(result[0].latestCompleteScore).toBe(0.5);expect(result[0].completeAttempts).toBe(1);
  });
  it('uses the latest answer within a session and latest complete attempt only',()=>{
    const a=summarizeC1Cases(cases,[event('s1','1',false),event('s1','1',true,'2026-11-27T10:01:00Z'),event('s1','2',true),event('s2','1',false,'2026-11-29T10:00:00Z')],now).find(p=>p.id==='a')!;
    expect(a.latestCompleteScore).toBe(1);expect(a.completeAttempts).toBe(1);
  });
  it('keeps theory results scoped to the eligible theoretical IDs',()=>{
    expect(summarizeC1Theory(['99'],[event('s1','1',true),event('s1','99',false)])).toEqual({total:1,answered:1,latestCorrect:0});
  });
});
