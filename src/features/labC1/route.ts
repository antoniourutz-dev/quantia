import type { Question } from '../../types';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import type { Context } from '../kuantia3/record';
import { localKey, shift, type Calendar, type Signal } from '../preparation/plan';
import type { Entry } from '../preparation/usePreparation';
import { random,shuffle } from '../aptitudes/model';

export const confidenceLevels={sure:'Con seguridad',unsure:'Con dudas',guess:'Al azar'} as const;
export type Confidence=keyof typeof confidenceLevels;
export type Trial=ScoredActivity & {confidence?:Confidence;doubt?:boolean;blank?:boolean;timeMs?:number;position?:number};
export type Evidence=Trial & {reason?:Signal;stamp:number};
export const labels={
  repeat:'Fallo repetido',repair:'Recuperar un fallo',blank:'En blanco',doubt:'Acierto con duda',
  slow:'Acierto lento',recall:'Repaso espaciado',contrast:'Otra del mismo apartado',fresh:'Primera práctica',
} as const;
type Kind=keyof typeof labels;
export type BankItem={question:Question;topic:number;last?:Trial;repeated:boolean;due:boolean};
export type Picked={q:Question;number:number;kind:Kind;weight:number;reason?:Signal;conflict?:boolean;due:number};
const day=86400000,wait=600000;
const intervals=[1,3,7,14,30];
const incremental=(events:Evidence[],seconds:number)=>{
  let anchor=0,streak=0,misses=0;
  for(const a of events){
    if(a.blank||!a.isCorrect||a.doubt){
      if(!a.blank&&!a.isCorrect)misses++;
      streak=0;anchor=0;
    }else if(!streak||a.stamp-anchor>=intervals[Math.min(streak-1,4)]*day){
      anchor=a.stamp;streak++;
    }
  }
  const last=events[events.length-1];
  if(!last)return null;
  const kind:Kind=last.blank?'blank':!last.isCorrect?misses>1?'repeat':'repair':
    last.doubt?'doubt':(last.timeMs??0)>Math.max(90000,seconds*1500)?'slow':'recall';
  const due=kind==='recall'?Math.max(last.stamp+wait,anchor+intervals[Math.min(streak-1,4)]*day):
    last.stamp+(kind==='slow'?day:wait);
  return {kind,due,reason:last.reason,consolidated:streak>=2&&kind==='recall'};
};

// Keep the first priority and the allocated set. Leave two unrelated tasks
// before returning to the same topic, then relax the gap for a narrow pool.
function interleave(source:Picked[]):Picked[]{
  const pending=[...source],out:Picked[]=[];
  while(pending.length){
    const last=out[out.length-1]?.number,previous=out[out.length-2]?.number;
    let index=pending.findIndex(x=>x.number!==last&&x.number!==previous);
    if(index<0)index=pending.findIndex(x=>x.number!==last);
    out.push(...pending.splice(Math.max(0,index),1));
  }
  return out;
}

function history(ctx:Context,trials:Trial[],entries:Entry[],now:number){
  const valid=new Set(ctx.questions.map(q=>q.id));
  const reasons=new Map(entries.map(e=>[e.session+'/'+e.question,e.reason]));
  const attempts=new Map<string,Map<string,Evidence>>();
  for(const a of [...ctx.activity,...trials] as Trial[]){
    const stamp=Date.parse(a.answeredAt);
    if(!a.sessionId||!valid.has(a.questionId)||!Number.isFinite(stamp)||stamp>now)continue;
    const rows=attempts.get(a.questionId)??new Map<string,Evidence>();
    const old=rows.get(a.sessionId);
    if(!old||stamp>=old.stamp)rows.set(a.sessionId,{...a,doubt:a.doubt||a.confidence==='unsure'||a.confidence==='guess',stamp,reason:reasons.get(a.sessionId+'/'+a.position)});
    attempts.set(a.questionId,rows);
  }
  return new Map([...attempts].map(([id,rows])=>[id,[...rows.values()].sort((a,b)=>a.stamp-b.stamp)]));
}

function budget(now:number,days:number|null,calendar:Calendar,minutes:number){
  const today=new Date(now).getDay();
  const length=days===null?7:Math.max(days,0);
  const weekly=calendar.reduce((acc,d)=>acc+d.minutes,0);
  let total=Math.floor(length/7)*weekly;
  for(let i=0;i<length%7;i++)total+=calendar[(today+i)%7].minutes;
  // Match the weekly agenda on the day before the exam, including across DST.
  if(days!==null&&days>1){
    const eve=calendar[(today+days-1)%7];
    if(eve.target==='auto')total-=Math.max(0,eve.minutes-10);
  }
  return length?total-calendar[today].minutes+minutes:0;
}
// Estimate only the work already due. Don't manufacture results for future sessions,
// or move today's debt onto a day explicitly reserved for a case or a mock exam.
function forecast(review:Picked[],pending:Picked[],date:Date,calendar:Calendar,days:number|null,minutes:number,seconds:number){
  let queue=review.length,index=0;
  return Array.from({length:7},(_,i)=>{
    const current=shift(date,i);
    const {target,minutes:planned}=calendar[current.getDay()];
    const remaining=days===null?Infinity:days-i;
    const available=remaining<=0?0:Math.min(i?planned:minutes,remaining===1&&target==='auto'?10:Infinity);
    const end=shift(date,i+1);end.setHours(0,0,0,0);
    const before=queue;
    while(index<pending.length&&pending[index].due<+end){queue++;index++;}
    const incoming=queue-before+(i?0:review.length);
    const reserved=['exam','aptitude','case','learn'].includes(target);
    const fit=reserved?0:Math.floor(available*60/seconds);
    const possible=Math.min(queue,fit);
    queue-=possible;
    return {date:current,key:localKey(current),count:incoming,off:!available,possible,capacity:fit,backlog:queue};
  });
}
function lastBlock(trials:Trial[],rows:Map<string,Evidence[]>,now:number){
  const latest=[...trials].reverse().find(e=>rows.has(e.questionId)&&e.sessionId&&Date.parse(e.answeredAt)<=now);
  if(!latest)return null;
  let corrected=0,doubts=0,blanks=0,wrong=0,right=0;
  for(const list of rows.values()){
    const n=list.findIndex(e=>e.sessionId===latest.sessionId);
    if(n===-1)continue;
    const item=list[n];
    if(item.blank)blanks++;
    else if(!item.isCorrect)wrong++;
    else if(item.doubt)doubts++;
    else{
      right++;
      if(n&&(!list[n-1].isCorrect||list[n-1].doubt||list[n-1].blank))corrected++;
    }
  }
  return {corrected,doubts,blanks,wrong,right,at:Date.parse(latest.answeredAt)};
}
const rank:Record<Kind,number>={repeat:92,repair:78,blank:75,doubt:63,slow:54,recall:47,contrast:62,fresh:0};
type Params={reviewLimit?:number;source?:'all'|'own'|'external';daily?:number;freshLimit?:number;ctx:Context;trials:Trial[];entries:Entry[];now:number;days:number|null;minutes:number;calendar:Calendar};
export function itinerary({daily,freshLimit,reviewLimit,source='all',ctx,trials,entries,now,days,minutes,calendar}:Params){
  const rows=history(ctx,trials,entries,now);
  const recent=[...rows.values()].flat().filter(a=>!a.blank&&(a.timeMs??0)>=5000&&(a.timeMs??0)<=240000)
    .sort((a,b)=>b.stamp-a.stamp).slice(0,40).map(a=>a.timeMs!/1000).sort((a,b)=>a-b);
  // Allow time to look at the correction, and don't extrapolate from a single response.
  const seconds=recent.length>=5?Math.min(150,Math.max(40,Math.round(recent[Math.floor(recent.length/2)]+15))):60;
  const start=new Date(now);
  const lastDay=days===1;
  const finalWeek=days!==null&&days>0&&days<=7;
  const stopped=days!==null&&days<=0;
  const duration=stopped?0:lastDay?Math.min(minutes,10):minutes;
  const used=[...rows.values()].flatMap(list=>list.filter(a=>localKey(new Date(a.stamp))===localKey(start)));
  const introduced=[...rows.values()].filter(list=>list.length&&localKey(new Date(list[0].stamp))===localKey(start)).length;
  const max=Math.min(daily===undefined?60:Math.max(0,daily-used.length),Math.floor(duration*60/seconds));
  const allowance=freshLimit===undefined?Infinity:Math.max(0,freshLimit-introduced);
  const reviewBudget=reviewLimit===undefined?Infinity:Math.max(0,reviewLimit-Math.max(0,used.length-introduced));
  const catalogue=new Map(ctx.topicTitles?.map(t=>[t.number,t.title]));
  const groups=new Map<string,string>();
  for(const c of ctx.concepts)for(const q of c.questions)groups.set(q.id,c.topicNumber+'-c-'+c.id);
  // The guided and manual paths share both the authorised set and the final
  // answer per session. Do not query or replay the learner's history twice.
  const bank:BankItem[]=[];
  const practical=new Set(ctx.cases.flatMap(c=>c.questionIds));
  const byTopic=new Map<number,Question[]>();
  for(const q of new Map(ctx.questions.map(q=>[q.id,q])).values()){
    const n=Number(q.category?.match(/^Tema\s+(\d+)\b/i)?.[1]);
    if(!n||!q.correctAnswer||practical.has(q.id)||q.id.startsWith('external-preview:'))continue;
    if(q.studySectionKey?.trim())groups.set(q.id,n+'-s-'+q.studySectionKey);
    const list=byTopic.get(n)??[];
    list.push(q);byTopic.set(n,list);
  }
  const rng=random(Number(localKey(start).replace(/-/g,''))+rows.size);
  const fresh:Picked[]=[],review:(Picked&{round:number})[]=[],pending:Picked[]=[],transfer:Picked[]=[];
  const topics=[...byTopic].map(([number,questions])=>{
    let seen=0,right=0,issues=0,ready=0,repeat=0,consolidated=0;
    const newItems:Question[]=[];
    const wanted=new Map<string,Picked>();
    const roundByWeight=new Map<number,number>();
    for(const q of questions){
      const events=rows.get(q.id)??[];
      const next=incremental(events,seconds);
      bank.push({question:q,topic:number,last:events[events.length-1],repeated:next?.kind==='repeat',due:!!next&&next.due<=now});
      if(!next){newItems.push(q);continue;}
      seen++;
      const last=events[events.length-1];
      if(last.isCorrect&&!last.blank)right++;
      if(next.kind!=='recall')issues++;
      if(next.kind==='repeat')repeat++;
      if(next.consolidated)consolidated++;
      const conflict=!last.blank&&!last.isCorrect&&last.confidence==='sure';
      const item={...next,q,number,conflict,weight:(conflict?28:0)+rank[next.kind]+Math.min(35,(now-next.due)/day*2)+(next.reason?6:0)};
      if(next.due<=now){
        // Simultaneous answers share a due time. Take one per topic at each
        // priority before taking a second, so bank order cannot decide the plan.
        const round=roundByWeight.get(item.weight)??0;
        roundByWeight.set(item.weight,round+1);
        review.push({...item,round});ready++;
      }
      else pending.push(item);
      const group=groups.get(q.id);
      if(group&&['repair','repeat','blank','doubt'].includes(next.kind)&&(!wanted.has(group)||item.weight>wanted.get(group)!.weight))wanted.set(group,item);
    }
    const weakness=(issues+1)/(seen+3);
    const load=seen/questions.length;
    const need=weakness*38+(1-load)*13+Math.min(10,repeat*3);
    let offset=0;
    for(const q of shuffle(rng,[...newItems])){
      const group=groups.get(q.id),pair=group&&wanted.get(group);
      if(group&&pair){
        transfer.push({q,number,kind:'contrast',reason:pair.reason,due:now,weight:rank.contrast+need+(pair.conflict?30:0),conflict:pair.conflict});
        wanted.delete(group);
      }else{
        // Round-robin across untested topics before concentrating on known gaps.
        const bonus=!seen?45:seen<3?10:0;
        fresh.push({q,number,kind:'fresh',due:now,weight:need+bonus-offset++*50+rng(10)});
      }
    }
    return {number,title:catalogue.get(number)||'Tema '+number,seen,right,issues,ready,repeat,consolidated,total:questions.length,need};
  });
  const sort=(a:Picked,b:Picked)=>b.weight-a.weight;
  const priorities=topics.filter(t=>t.issues||t.ready).sort((a,b)=>b.need-a.need||b.ready-a.ready);
  review.sort((a,b)=>sort(a,b)||a.round-b.round);pending.sort((a,b)=>a.due-b.due);fresh.sort(sort);transfer.sort(sort);
  const first=!rows.size;
  const ratio=lastDay?1:finalWeek?.85:days!==null&&days<=21?.7:priorities.length>4?.6:.45;
  const eligible=(item:Picked)=>source==='all'||(item.q.originLabel==='Kuantia')===(source==='own');
  const reviews=review.filter(eligible).slice(0,reviewBudget);
  const variants=transfer.filter(eligible);
  const newQuestions=fresh.filter(eligible);
  const pool:Picked[]=reviews.slice(0,Math.ceil(max*ratio));
  if(!lastDay){
    const limit=Math.min(Math.ceil(max*.25),max-pool.length,allowance);
    pool.push(...variants.slice(0,limit));
    const focus=priorities[0];
    if(focus&&max>pool.length+1){
      const more=newQuestions.filter(q=>q.number===focus.number).slice(0,Math.max(0,Math.min(2,max-pool.length-1,allowance-pool.filter(p=>p.kind==='contrast').length)));
      pool.push(...more);
    }
    const ids=new Set(pool.map(m=>m.q.id));
    let available=allowance-pool.filter(p=>p.kind==='fresh'||p.kind==='contrast').length;
    for(const item of [...newQuestions,...reviews,...variants]){
      if(pool.length>=max)break;
      if(!ids.has(item.q.id)){
        if(item.kind==='fresh'||item.kind==='contrast'){if(available<=0)continue;available--;}
        pool.push(item);ids.add(item.q.id);
      }
    }
  }
  const today=calendar[start.getDay()];
  const allocated=today.target==='auto'&&today.minutes<=60?duration:today.minutes;
  const totalMinutes=budget(now,days,calendar,allocated);
  const week=forecast(review,pending,start,calendar,days,allocated,seconds);
  const impact=lastBlock(trials,rows,now);
  const freshCount=fresh.length+transfer.length;
  const capacity=Math.floor(totalMinutes*60/seconds);
  const plan=interleave(pool.slice(0,max));
  const title=stopped?days===0?'Hoy es el examen':'Actualiza tu fecha':!duration?'Día de descanso':
    daily!==undefined&&used.length>=daily?'Objetivo diario cubierto':
    !plan.length&&source!=='all'?'Sin preguntas de este origen':
    !plan.length&&reviewBudget===0&&!allowance?'Límites de hoy cubiertos':
    !plan.length&&!allowance&&!lastDay?'Sin más preguntas nuevas':
    !plan.length?'Descansa y consolida':first?'Sitúa tu punto de partida':
    lastDay?'Repaso de víspera':finalWeek?'Afina la recta final':
    plan[0].conflict?'Revisa lo que dabas por seguro':
    plan[0].kind==='repeat'?'Rompe el error repetido':plan[0].kind==='contrast'?'Aplica la misma regla':
    plan[0].kind==='blank'?'Vuelve a lo pendiente':plan[0].kind==='doubt'?'Comprueba tus dudas':
    plan[0].kind==='repair'?'Recupera lo que fallaste':plan[0].kind==='recall'?'Pon a prueba tu memoria':'Amplía tu cobertura';
  return {bank,plan,title,priorities,topics,review,pending,transfer,seconds,first,lastDay,finalWeek,stopped,week,impact,
    source,duration,ratio,freshCount,capacity,totalMinutes,sample:recent.length,covered:topics.filter(t=>t.seen).length};
}
export type Route=ReturnType<typeof itinerary>;

// Rehearsals use a fresh, balanced sample. They never inherit a learner's weak-area bias.
export function examSample(questions:Question[],size:number,seed:number){
  const rng=random(seed),groups=new Map<string,Question[]>();
  for(const q of new Map(questions.map(q=>[q.id,q])).values()){
    if(!q.correctAnswer)continue;
    const key=q.category??'';
    const list=groups.get(key)??[];list.push(q);groups.set(key,list);
  }
  const bins=[...groups.values()].map(qs=>shuffle(rng,qs));
  const sample:Question[]=[];
  while(bins.some(b=>b.length)&&sample.length<size){
    for(const bin of shuffle(rng,[...bins])){
      if(bin.length)sample.push(bin.pop()!);
      if(sample.length===size)break;
    }
  }
  if(sample.length<size)throw Error('Faltan preguntas aprobadas para completar el simulacro.');
  return shuffle(rng,sample);
}
