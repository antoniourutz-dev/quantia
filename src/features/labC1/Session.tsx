import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Flag, Check } from 'lucide-react';
import type { PersonalPlan } from '../preparation/usePreparation';
import { Debrief, MistakeReason } from '../preparation/Debrief';
import type { PracticeSessionSummary, Question } from '../../types';
import type { PenaltyRuleId } from '../../lib/netScore';
import { families, type Family, type Item } from '../aptitudes/model';
import { DiagramView, Glyph } from '../aptitudes/Diagrams';
import type { Attempt } from '../kuantia3/record';
import MarkdownBody from '../studyTopics/MarkdownBody';
import type { Trial } from './route';

export type Exercise=Item & {id:string; family?:Family; topicNumber?:number; law?:string; origin?:string};
export function exercise(q:Question):Exercise{
  const key=q.options.findIndex(o=>o.id===q.correctAnswer);
  if(!q.text||key<0)throw Error('Pregunta incompleta.');
  return {id:q.id,topic:q.category??undefined,topicNumber:Number(q.category?.match(/^Tema\s+(\d+)/)?.[1])||undefined,
    text:q.text,options:q.options.map(o=>o.text),key,reason:q.explanation,origin:q.originLabel,law:q.studyLawReference??undefined};
}
export type Block={name:string;items:Exercise[];exam?:boolean;penalty?:PenaltyRuleId;statement?:string};
type Props={block:Block;personal:PersonalPlan;week:()=>void;read:(n:number)=>void;
  finish:(a:Trial[],b:Attempt[],s:PracticeSessionSummary)=>void;leave:(review:boolean)=>void};
function Explanation({item}:{item:Exercise}){
  return <div className="lab-text">
    <MarkdownBody focused body={item.reason}/>
    {(item.law||item.origin)&&<small>{[item.origin,item.law].filter(Boolean).join(' · ')}</small>}
  </div>;
}
export function Session({block,finish,leave,personal,week,read}:Props){
  const {name,items,exam,penalty='none'}=block;
  const [index,show]=useState(0);
  const [answers,pick]=useState(()=>items.map(()=>-1));
  const [flags,flag]=useState(()=>items.map(()=>false));
  const onceRight=useRef(items.map(()=>false));
  const [done,end]=useState(false);
  const started=useRef(Date.now());
  const changed=useRef(started.current);
  const times=useRef(items.map(()=>0));
  const once=useRef(false);
  const [left,time]=useState(items.length*90);
  const [confirm,ask]=useState<'end'|'leave'|null>(null);
  const item=items[index],choice=answers[index];
  const locked=choice!==-1&&!exam;
  const correct=items.filter((x,i)=>answers[i]===x.key).length;
  const blanks=answers.filter(x=>x===-1).length;
  const wrong=items.length-blanks-correct;
  const sessionId=String(started.current);
  const accumulate=()=>{
    const stamp=Date.now();
    const until=exam?Math.min(stamp,started.current+items.length*90000):stamp;
    if(!locked)times.current[index]+=Math.max(0,until-changed.current);
    changed.current=stamp;
  };
  const complete=()=>{
    if(once.current)return;
    once.current=true;
    accumulate();
    const answeredAt=new Date().toISOString();
    const a:Trial[]=[],b:Attempt[]=[];
    items.forEach((q,i)=>{
      const isCorrect=answers[i]===q.key;
      if(q.family)b.push({family:q.family,finished_at:answeredAt,duration_ms:times.current[i],outcome:answers[i]===-1?'blank':isCorrect?'correct':'wrong'});
      else a.push({sessionId,questionId:q.id,answeredAt,isCorrect,blank:answers[i]===-1,doubt:flags[i],position:i+1,timeMs:times.current[i]});
    });
    finish(a,b,{id:sessionId,mode:exam?'simulacro':'mixed',title:exam?'Simulacro C1':'Práctica C1',
      startedAt:new Date(started.current).toISOString(),finishedAt:answeredAt,total:items.length,score:correct});
    end(true);
  };
  useEffect(()=>{
    if(!exam||done)return;
    const update=()=>time(Math.max(0,items.length*90-Math.floor((Date.now()-started.current)/1000)));
    const timer=setInterval(update,500);
    return ()=>clearInterval(timer);
  },[exam,done,items.length]);
  useEffect(()=>{if(left===0)complete();});
  const jump=(n:number)=>{accumulate();ask(null);show(n);};
  useEffect(()=>{window.scrollTo(0,0);},[done,index]);
  useEffect(()=>{
    if(done)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[done]);
  const next=()=>index===items.length-1?(exam||blanks?ask('end'):complete()):jump(index+1);
  if(done)return <section className="k3-session k3-panel">
    <small>Resultados · {name}</small>
    <h1>{correct} de {items.length} {correct===1?'acierto':'aciertos'}</h1>
    <p>{blanks} en blanco · {wrong} {wrong===1?'fallo':'fallos'} · {flags.filter(Boolean).length} con duda. Hemos actualizado tu itinerario de prueba.</p>
    <Debrief locale="es" exam={!!exam} penalty={penalty} schedule={week}
      rows={items.map((q,i)=>({number:i+1,topic:q.family?families[q.family][0]:q.topic||name,
        outcome:answers[i]===q.key?'right':answers[i]===-1?'blank':'wrong',flagged:flags[i],
        changedFromCorrect:onceRight.current[i]&&answers[i]!==q.key,time:times.current[i]}))}
      inspect={i=>{
        const el=document.getElementById('result-'+i) as HTMLDetailsElement|null;
        if(el){el.open=true;el.querySelector('summary')?.focus();el.scrollIntoView({block:'center'});}
      }}/>
    <div className="k3-actions">
      <button className="k3-primary" onClick={()=>leave(false)}>Ver mi nuevo plan <ArrowRight size={17}/></button>
      <button className="k3-secondary" onClick={()=>leave(true)}>Mi progreso</button>
    </div>
    {block.statement&&<details><summary>Repasar supuesto</summary><div className="lab-text"><MarkdownBody focused body={block.statement}/></div></details>}
    {items.map((q,i)=><details key={q.id} id={'result-'+i}>
      <summary>{i+1} · {answers[i]===q.key?'Acierto':answers[i]===-1?'En blanco':'Fallo'}{flags[i]?' · Duda':''} · {q.text}</summary>
      {q.family&&q.diagram&&<DiagramView family={q.family} diagram={q.diagram}/>}
      {answers[i]!==-1&&<p>Tu respuesta · {'ABCD'[answers[i]]} {q.family?<Glyph family={q.family} value={q.options[answers[i]]}/>:q.options[answers[i]]}</p>}
      <p>Respuesta correcta · {'ABCD'[q.key!]} {q.family?<Glyph family={q.family} value={q.options[q.key!]}/>:q.options[q.key!]}</p>
      <Explanation item={q}/>
      {(answers[i]!==q.key||flags[i])&&<MistakeReason personal={personal} session={sessionId} number={i+1} locale="es"/>}
      {q.topicNumber&&<button className="k3-link" onClick={()=>read(q.topicNumber!)}>Estudiar el tema {q.topicNumber} <ArrowRight size={15}/></button>}
    </details>)}
  </section>;
  return <section className="k3-session qa-studio qa-stack qa-panel">
    <div className="qa-between"><strong>{name} · {index+1} / {items.length}</strong>
      {exam&&<strong role="timer">{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>}</div>
    <progress aria-label="Respondidas" value={items.length-blanks} max={items.length}/>
    <div className="qa-between">
      <button className="kp-link" aria-pressed={flags[index]} onClick={()=>!locked&&flag(flags.map((v,i)=>i===index?!v:v))} disabled={locked}>
        <Flag size={15}/>{flags[index]?'Duda marcada':'Marcar duda'}
      </button>
      {exam?<span className="kp-pace">{blanks?Math.floor(left/blanks)+' s por pendiente':'Tiempo para revisar'}</span>:
        item.topicNumber&&<small>Tema {item.topicNumber} · {item.origin}</small>}
    </div>
    {exam&&<details className="lab-jump"><summary>Revisar · {blanks} en blanco · {flags.filter(Boolean).length} dudas</summary>
      <div>{items.map((q,i)=><button key={q.id} aria-current={index===i?'step':undefined} data-filled={answers[i]>=0} aria-label={'Pregunta '+(i+1)+(flags[i]?' duda':'')+(answers[i]===-1?' en blanco':'')} onClick={()=>jump(i)}>{i+1}{flags[i]?' ⚑':''}</button>)}</div>
    </details>}
    {block.statement&&<details open className="lab-text lab-case"><summary>Supuesto práctico</summary><MarkdownBody focused body={block.statement}/></details>}
    <h2 aria-live="polite">{item.text}</h2>
    {item.family&&item.diagram&&<DiagramView key={index} family={item.family} diagram={item.diagram}/>}
    <div className={'qa-options '+(!item.family?'qa-long':['clock','domino','figures','gauge'].includes(item.family)?'qa-visual':'')}>
      {item.options.map((o,i)=><button key={i} aria-pressed={i===choice} disabled={locked}
        className={locked&&i===item.key?'qa-right':locked&&i===choice?'qa-wrong':''}
        onClick={()=>{
          if(exam&&Date.now()-started.current>=items.length*90000){complete();return;}
          accumulate();
          if(i===item.key)onceRight.current[index]=true;
          pick(answers.map((a,j)=>index!==j?a:a===i?-1:i));
          ask(null);
        }}>
        <b>{'ABCD'[i]}</b>{item.family?<Glyph family={item.family} value={o}/>:o}
        {locked&&item.key===i&&<Check size={16} aria-label="Correcta"/>}
      </button>)}
    </div>
    {locked&&<div className="qa-note" role="status"><b>{choice===item.key?'Correcto.':'La respuesta es '+ 'ABCD'[item.key!]+'.'}</b><Explanation item={item}/></div>}
    {confirm?<div className="qa-note" role="alert">
      <strong>{confirm==='end'?'Vas a entregar con '+blanks+' en blanco y '+flags.filter(Boolean).length+' dudas.':'Si sales ahora, perderás este bloque.'}</strong>
      <div className="qa-between">
        <button className="qa-link" onClick={()=>ask(null)}>Volver a la pregunta</button>
        <button className="qa-primary" onClick={()=>confirm==='end'?complete():leave(false)}>{confirm==='end'?'Confirmar entrega':'Descartar bloque'}</button>
      </div>
    </div>:<div className="qa-between">
      <button className="qa-link" onClick={()=>ask('leave')}>Salir sin guardar</button>
      {exam&&index>0&&<button className="qa-link" onClick={()=>jump(index-1)}>Anterior</button>}
      {exam&&index<items.length-1&&<button className="qa-link" onClick={()=>ask('end')}>Entregar</button>}
      <button className="qa-primary" onClick={next}>
        {!exam&&!locked?'Dejar en blanco':index===items.length-1?'Finalizar':'Siguiente'} <ArrowRight size={17}/>
      </button>
    </div>}
  </section>;
}
