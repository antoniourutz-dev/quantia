import type { Context } from '../kuantia3/record';
import { localKey,shift } from '../preparation/plan';
import type { Trial } from './route';

// A different item is a proxy for applying a rule, never evidence of passing.
// A single error may generate just one observation. Count only the first encounter,
// a different session and at least 24 elapsed hours, without reusing a solved item.
export function learning(ctx:Context,trials:Trial[],now:number){
  const concept=new Map<string,string>();
  const topics=new Map<string,number>();
  for(const c of ctx.concepts)for(const q of c.questions)concept.set(q.id,c.topicNumber+'-c-'+c.id);
  for(const q of ctx.questions){
    const topic=Number(q.category?.match(/^Tema\s+(\d+)/)?.[1]);
    if(!topic)continue;
    topics.set(q.id,topic);
    if(q.studySectionKey?.trim())concept.set(q.id,topic+'-s-'+q.studySectionKey);
  }
  const events=new Map<string,Trial>();
  for(const a of [...ctx.activity,...trials]){
    if(!topics.has(a.questionId)||!a.sessionId||!(Date.parse(a.answeredAt)<=now))continue;
    const key=JSON.stringify([a.questionId,a.sessionId]);
    const old=events.get(key);
    if(!old||Date.parse(old.answeredAt)<=Date.parse(a.answeredAt))events.set(key,a);
  }
  const rows=[...events.values()].sort((a,b)=>Date.parse(a.answeredAt)-Date.parse(b.answeredAt));
  const pending=new Map<string,Trial>();
  const seen=new Set<string>();
  const observations:Trial[]=[];
  const days=new Set<string>();
  const sessions=new Map<string,{stamp:number;count:number;correct:number;blank:number;ms:number}>();
  const confidence={sure:[0,0],unsure:[0,0],guess:[0,0]};
  for(const a of rows){
    const stamp=Date.parse(a.answeredAt);
    const group=concept.get(a.questionId);
    const old=group?pending.get(group):undefined;
    if(group&&old&&!seen.has(a.questionId)&&old.sessionId!==a.sessionId&&stamp-Date.parse(old.answeredAt)>=86400000){
      observations.push(a);
      pending.delete(group);
    }
    if(group&&!a.isCorrect&&!a.blank)pending.set(group,a);
    seen.add(a.questionId);
    const groupStats=a.confidence&&Object.prototype.hasOwnProperty.call(confidence,a.confidence)?confidence[a.confidence]:null;
    if(groupStats&&!a.blank){groupStats[1]++;if(a.isCorrect)groupStats[0]++;}
    const summary=sessions.get(a.sessionId)??{stamp,count:0,correct:0,blank:0,ms:0};
    summary.count++;summary.stamp=stamp;summary.ms+=a.timeMs??0;
    if(a.blank)summary.blank++;else if(a.isCorrect)summary.correct++;
    sessions.set(a.sessionId,summary);
    days.add(localKey(new Date(stamp)));
  }
  const available=new Map([...pending].filter(([,a])=>now-Date.parse(a.answeredAt)>=86400000)
    .sort((a,b)=>Number(b[1].confidence==='sure')-Number(a[1].confidence==='sure')||Date.parse(a[1].answeredAt)-Date.parse(b[1].answeredAt)));
  const unseen=new Map<string,Context['questions'][number]>();
  for(const q of ctx.questions){
    const k=concept.get(q.id);
    if(k&&available.has(k)&&!seen.has(q.id)&&!unseen.has(k))unseen.set(k,q);
  }
  const contrast=[...available.keys()].flatMap(k=>unseen.get(k)??[]);
  let streak=0;
  let day=new Date(now);
  if(!days.has(localKey(day)))day=shift(day,-1);
  while(days.has(localKey(day))){streak++;day=shift(day,-1);}
  return {sessions:[...sessions.values()].sort((a,b)=>b.stamp-a.stamp),streak,confidence,contrast,
    applied:observations.filter(a=>a.isCorrect&&!a.blank&&!a.doubt&&a.confidence!=='guess'&&a.confidence!=='unsure').length,observations:observations.length};
}
