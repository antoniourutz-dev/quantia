import { describe,it,expect } from 'vitest';
import { buildC1MasteryMission,buildC1MasteryMap,recommendC1MasteryTopic } from './c1MasteryMission';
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

describe('C1 mastery map',()=>{
  const topics=[{id:'t1',topic_number:1,title:'Uno',questionIds:['1','2']},{id:'t2',topic_number:2,title:'Dos',questionIds:['2']},{id:'t3',topic_number:3,title:'Tres',questionIds:[]}];
  it('preserves empty topics and counts every eligible question once including unmapped',()=>{
    const map=buildC1MasteryMap(q,[],topics,now);
    expect(map.map(r=>[r.id,r.total])).toEqual([['t1',2],['t2',0],['t3',0],['unassigned',1]]);
    expect(map.reduce((sum,r)=>sum+r.total,0)).toBe(3);
    expect(recommendC1MasteryTopic(map)?.id).toBe('t1');
  });
  it('reconciles topic mastery with the global mission and does not recommend completed topics',()=>{
    const events=[e('a','1',true,'2026-11-27T12:00:00Z'),e('b','1',true,'2026-11-29T12:00:00Z')];
    const map=buildC1MasteryMap(q,events,[{...topics[0],questionIds:['1']},{...topics[1],questionIds:['2']}],now);
    expect(map.reduce((sum,r)=>sum+r.mastered,0)).toBe(buildC1MasteryMission(q,events,now).mastered);
    expect(recommendC1MasteryTopic(map)?.id).toBe('t2');
  });
});
