import { describe,it,expect } from 'vitest';
import { buildC1MasteryMission } from './c1MasteryMission';
import type { ScoredActivity } from './c1CaseProgress';
const now=Date.parse('2026-11-30T12:00:00Z');
const q=['1','2','3'].map(id=>({id}));
const e=(sessionId:string,questionId:string,isCorrect:boolean,answeredAt:string):ScoredActivity=>({sessionId,questionId,isCorrect,answeredAt});
describe('C1 mastery challenge',()=>{
  it('requires correct answers in distinct sessions at least 24 hours apart',()=>{
    const result=buildC1MasteryMission(q,[e('a','1',true,'2026-11-27T12:00:00Z'),e('b','1',true,'2026-11-28T12:00:00Z'),e('a','2',true,'2026-11-27T12:00:00Z'),e('a','2',true,'2026-11-28T12:00:00Z')],now);
    expect(result.mastered).toBe(1);expect(result.due).toBe(1);expect(result.fresh).toBe(1);expect(result.batch.map(x=>x.id)).toEqual(['2','3']);
  });
  it('resets mastery after a failure and ignores out-of-pool events',()=>{
    const result=buildC1MasteryMission(q,[e('a','1',true,'2026-11-25T12:00:00Z'),e('b','1',true,'2026-11-27T12:00:00Z'),e('c','1',false,'2026-11-29T12:00:00Z'),e('a','99',true,'2026-11-27T12:00:00Z')],now);
    expect(result.mastered).toBe(0);expect(result.reinforce).toBe(1);expect(result.total).toBe(3);
  });
  it('does not serve a correct question before confirmation is due or an immediate failed retry',()=>{
    const result=buildC1MasteryMission(q,[e('a','1',true,'2026-11-30T11:00:00Z'),e('b','2',false,'2026-11-30T11:59:00Z')],now);
    expect(result.waiting).toBe(1);expect(result.batch.map(x=>x.id)).toEqual(['3']);
  });
  it('does not start another test after all questions consolidate',()=>{
    const result=buildC1MasteryMission(q,q.flatMap(x=>[e('a',x.id,true,'2026-11-27T12:00:00Z'),e('b',x.id,true,'2026-11-29T12:00:00Z')]),now);
    expect(result.mastered).toBe(3);expect(result.batch).toEqual([]);
  });
});
