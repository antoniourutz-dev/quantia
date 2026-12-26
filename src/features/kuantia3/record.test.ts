import { describe,expect,it } from 'vitest';
import { getRecord, aptitudeRecord, type Attempt } from './record';
import { sampleContext, examples, sample } from './sample';
import { buildC1TodayPlan } from '../../lib/c1PersonalCoach';
const now=Date.parse('2026-03-30T12:00:00+02:00');
const hour=3600000;
const q=examples.topics[0].questions[0];
function event(sessionId:string,hours:number,isCorrect=true,questionId=q.id){
  return {sessionId,questionId,isCorrect,answeredAt:new Date(now-hour*hours).toISOString()};
}

describe('C1 record',()=>{
  it('distinguishes unstarted, unavailable, seen and due material without treating them as zero accuracy',()=>{
    const ctx=sampleContext([]);
    const r=getRecord({...ctx,questions:[q],topicTitles:[{number:2,title:'Manual sin test'}]},now);
    expect(r.topics).toHaveLength(34);
    expect(r.topics[0].status).toBe('new');
    expect(r.topics[1]).toMatchObject({title:'Manual sin test',status:'empty'});
    expect(r.covered).toBe(0);
    expect(getRecord(sampleContext([event('a',24)]),now).due).toEqual([q]);
    expect(getRecord(sampleContext([event('a',23)]),now).due).toEqual([]);
  });
  it('counts one final answer per attempt, ignores future, unscoped and unrelated rows',()=>{
    const rows=[event('a',1,false),event('a',2),event('a',1,false),event('b',-1),event('',5),event('z',1,true,'other')];
    const r=getRecord(sampleContext(rows),now);
    expect(r.seen).toBe(1);
    expect(r.days[6]).toMatchObject({total:1,right:0});
    expect(r.repair).toEqual([q]);
    expect(r.topics[0].status).toBe('repair');
  });
  it('reopens mastery after a mistake and delays correction for ten minutes',()=>{
    const rows=[event('a',48),event('b',24)];
    expect(getRecord(sampleContext(rows),now).stats.mastered).toBe(1);
    const ctx=sampleContext([...rows,event('c',0,false)]);
    expect(getRecord(ctx,now).stats.mastered).toBe(0);
    expect(getRecord(ctx,now).repair).toHaveLength(0);
    expect(getRecord(ctx,now+600000).repair).toEqual([q]);
    expect(getRecord(sampleContext([event('a',48),event('a',23)]),now).stats.mastered).toBe(0);
  });
  it('finds unseen questions in the same section without repeating, inventing or leaking private material',()=>{
    const ctx=sampleContext([event('a',24,false),event('b',1,false),event('c',1,true,'companion')]);
    const other={...q,id:'other'};
    const pool=[q,{...q,id:'companion'},{...q,id:'external-preview:abc'},other];
    const c={...ctx,concepts:[{...ctx.concepts[0],questions:pool}],questions:[...pool,{...q,id:'unlinked'}]};
    const r=getRecord(c,now);
    expect(r.alternatives).toEqual([other]);
    expect(r.recurring).toBe(1);
    expect(r.recovered).toBe(0);
    expect(r.nextReview).toBe(now+23*hour);
    const fixed=getRecord({...c,activity:[...ctx.activity,event('d',0)]},now);
    expect(fixed.recovered).toBe(1);
    expect(fixed.alternatives).toEqual([]);
  });
  it('keeps reflection private and separate from objective performance',()=>{
    const row:Attempt={family:'clock',outcome:'wrong',duration_ms:23000,finished_at:new Date(now).toISOString()};
    const result=aptitudeRecord([row,row,row,{...row,family:'reflection'},{...row,family:'situation'}]);
    expect(result.covered).toBe(1);
    expect(result.priority).toMatchObject({family:'clock',time:23,total:3,right:0});
  });
  it('plans whole cases, keeps IDs distinct and limits duration across presets',()=>{
    const ctx=sampleContext(sample(now).activity);
    for(const minutes of [10,20,30,60]){
      const plan=buildC1TodayPlan({...ctx,minutes,now});
      expect(plan.estimatedMinutes).toBeLessThanOrEqual(minutes);
      expect(plan.caseQuestionCount).toBe(examples.office.length);
      expect(new Set(plan.theory.map(q=>q.id)).size).toBe(plan.theory.length);
    }
    const partial=examples.office.map((q,i)=>event('s'+i,3,true,q.id));
    expect(getRecord(sampleContext(partial),now).cases).toHaveLength(0);
  });
});
