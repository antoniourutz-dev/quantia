import type { Question } from '../../types';
import type { C1PersonalCoachContext } from '../../lib/c1TrainingProgressApi';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import { buildC1MasteryMission } from '../../lib/c1MasteryMission';
import { GOLD_TOPIC_NUMBERS } from '../../lib/goldCurriculum';
import { aptitudes, type Family } from '../aptitudes/model';

export type Attempt = { family: Family; outcome: 'correct'|'wrong'|'blank'; duration_ms: number; finished_at: string };
export type Context = Omit<C1PersonalCoachContext,'topicTitles'> & {
  topicTitles?: {number:number;title:string;official?:string}[];
};
export type Status = 'empty'|'new'|'repair'|'review'|'active'|'secure';
export const labels: Record<Status,string> = {
  empty: 'Sin preguntas', new: 'Sin empezar', repair: 'Reforzar', review: 'Repasar',
  active: 'En curso', secure: 'Consolidado',
};
export function percentage(n: number, total: number) {
  return total ? Math.round(n * 100 / total) + ' %' : '—';
}
export const clean = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const unique = (qs:Question[]) => [...new Map(qs.filter(q=>q.correctAnswer!==null).map(q=>[q.id,q])).values()];

export function getRecord(ctx:Context, now:number) {
  const pool = unique(ctx.questions);
  const known = new Set([...pool.map(q=>q.id), ...ctx.cases.flatMap(c=>c.questionIds)]);
  // One final decision per question and session, even during pending/cloud overlap.
  const final = new Map<string,ScoredActivity>();
  const times = new Map<ScoredActivity,number>();
  for (const a of ctx.activity) {
    const t = Date.parse(a.answeredAt);
    if (!known.has(a.questionId) || !a.sessionId || !Number.isFinite(t) || t>now) continue;
    const k=JSON.stringify([a.sessionId,a.questionId]);
    const old=final.get(k);
    if (!old || times.get(old)!<=t) {
      final.set(k,a);
      times.set(a,t);
    }
  }
  const activity=[...final.values()];
  const history=new Map<string,ScoredActivity[]>();
  for(const a of activity){
    const rows=history.get(a.questionId)??[];
    rows.push(a);
    history.set(a.questionId,rows);
  }
  for(const rows of history.values())if(rows.length>1)rows.sort((a,b)=>times.get(a)!-times.get(b)!);
  const grouped=new Map<number,Question[]>();
  const titles=new Map<number,string>(ctx.topicTitles?.map(t=>[t.number,t.title]));
  const byConcept=new Map<string,number>();
  for(const c of ctx.concepts) for(const q of c.questions) byConcept.set(q.id,c.topicNumber);
  for(const q of pool){
    const match=q.category?.match(/^Tema\s+(\d+)\b[.\s·:–-]*(.*)/i);
    const n=match?Number(match[1]):byConcept.get(q.id);
    if (!n || !GOLD_TOPIC_NUMBERS.includes(n)) continue;
    if(match?.[2]&&!titles.has(n)) titles.set(n,match[2]);
    const existing=grouped.get(n)??[];
    existing.push(q);
    grouped.set(n,existing);
  }
  const topics=GOLD_TOPIC_NUMBERS.map(number=>{
    const questions=grouped.get(number)??[];
    const concepts=ctx.concepts.filter(c=>c.topicNumber===number);
    const evidence=questions.flatMap(q=>history.get(q.id)??[]);
    const stats=buildC1MasteryMission(questions,evidence,now,questions.length);
    const status:Status=!stats.total?'empty':stats.reinforce?'repair':stats.due?'review':
      stats.mastered===stats.total?'secure':stats.fresh===stats.total?'new':'active';
    const title=titles.get(number) || concepts[0]?.title || 'Tema '+number;
    return {number,title,status,questions,concepts,stats,seen:stats.total-stats.fresh};
  });
  const stats=buildC1MasteryMission(pool,activity,now,pool.length);
  const ready=new Set(stats.batch.map(q=>q.id));
  const last=(q:Question)=>history.get(q.id)?.slice(-1)[0];
  const errors=pool.filter(q=>last(q)?.isCorrect===false).sort((a,b)=>
    (history.get(b.id)?.filter(x=>!x.isCorrect).length??0)-(history.get(a.id)?.filter(x=>!x.isCorrect).length??0));
  const due=stats.batch.filter(q=>last(q)?.isCorrect);
  // A new question in the same documented section is a check, never proof of mastery.
  // Avoid falling back to an arbitrary question in the topic when the section is unknown.
  const available=new Map(pool.filter(q=>!history.has(q.id)&&!q.id.startsWith('external-preview:')).map(q=>[q.id,q]));
  const alternatives:Question[]=[];
  const selected=new Set<string>();
  const failed=new Set(errors.map(q=>q.id));
  const neighbors=new Map<string,Question[]>();
  const sections=new Map<string,Question[]>();
  for(const t of topics){
    for(const q of t.questions){
      if(!q.studySectionKey?.trim())continue;
      const k=t.number+'#'+q.studySectionKey;
      const group=sections.get(k)??[];
      group.push(q);
      sections.set(k,group);
    }
  }
  for(const group of [...ctx.concepts.map(c=>c.questions),...sections.values()]){
    const candidates=group.flatMap(q=>available.get(q.id)??[]);
    if(!candidates.length)continue;
    for(const q of group)if(failed.has(q.id))neighbors.set(q.id,candidates);
  }
  for(const failedQuestion of errors){
    const other=neighbors.get(failedQuestion.id)?.find(q=>!selected.has(q.id));
    if(other){selected.add(other.id);alternatives.push(other);}
  }

  // First retrieval window for each waiting item, using a rolling 24 hours across DST.
  let nextReview=Infinity;
  let nextRepair=Infinity;
  let recurring=0;
  let recovered=0;
  for(const q of pool){
    const rows=history.get(q.id);
    if(!rows)continue;
    let first=0,misses=0;
    for(const a of rows){
      if(!a.isCorrect){misses++;first=0;}
      else if(!first)first=Date.parse(a.answeredAt);
    }
    const lastRow=rows[rows.length-1];
    if(lastRow.isCorrect){
      if(misses)recovered++;
      if(first+86400000>now)nextReview=Math.min(nextReview,first+86400000);
    }else{
      if(misses>1)recurring++;
      const retry=Date.parse(lastRow.answeredAt)+600000;
      if(retry>now)nextRepair=Math.min(nextRepair,retry);
    }
  }
  const days=Array.from({length:7},(_,i)=>{
    const day=new Date(now);
    day.setHours(0,0,0,0);
    day.setDate(day.getDate()+i-6);
    const end=new Date(day);
    end.setDate(day.getDate()+1);
    const from=day.getTime(),to=end.getTime();
    const rows=activity.filter(a=>times.get(a)!>=from && times.get(a)!<to);
    return {day,total:rows.length,right:rows.filter(a=>a.isCorrect).length};
  });
  const covered=topics.filter(t=>t.seen>0).length;
  const cases=ctx.cases.filter(c=>c.progress.completeAttempts>0);
  return {topics,stats,errors,alternatives,recurring,recovered,nextReview,nextRepair,repair:errors.filter(q=>ready.has(q.id)),due,covered,days,cases,
    seen:stats.total-stats.fresh, right:pool.filter(q=>last(q)?.isCorrect).length,
    practiced:days.filter(d=>d.total>0).length};
}

export function aptitudeRecord(attempts:Attempt[]){
  const rows=attempts.filter(a=>aptitudes.includes(a.family) && Number.isFinite(a.duration_ms) && a.duration_ms>=0
    && Number.isFinite(Date.parse(a.finished_at)) && ['correct','wrong','blank'].includes(a.outcome))
    .sort((a,b)=>Date.parse(b.finished_at)-Date.parse(a.finished_at)).slice(0,400);
  const breakdown=aptitudes.map(family=>{
    const recent=rows.filter(a=>a.family===family).slice(0,20);
    const total=recent.length;
    return {family,total,right:recent.filter(a=>a.outcome==='correct').length,
      time:total?Math.round(recent.reduce((s,a)=>s+a.duration_ms,0)/1000/total):0};
  });
  const priority=breakdown.filter(a=>a.total>=3&&a.right<a.total)
    .sort((a,b)=>a.right/a.total-b.right/b.total)[0];
  return {breakdown,priority,covered:breakdown.filter(a=>a.total).length};
}
