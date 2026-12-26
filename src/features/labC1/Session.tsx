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
export type Block={name:string;items:Exercise[];exam?:boolean;penalty?:PenaltyRuleId;statement?:string;caseStart?:number;manual?:boolean;deferred?:boolean;pace?:number};
type Props={block:Block;personal:PersonalPlan;again:()=>void;week:()=>void;read:(n:number)=>void;memorize:(n:number)=>void;
  finish:(a:Trial[],b:Attempt[],s:PracticeSessionSummary)=>void;leave:(review:boolean)=>void};
function Explanation({item}:{item:Exercise}){
  return <div className="lab-text">
    <MarkdownBody focused body={item.reason}/>
    {(item.law||item.origin)&&<small>{[item.origin,item.law].filter(Boolean).join(' · ')}</small>}
  </div>;
}
export function Session({block,finish,leave,personal,week,read,again,memorize}:Props){
  const {name,items,exam,penalty='none'}=block;
  const delayed=!!(exam||block.deferred);
  const duration=items.length*(exam?90:block.pace??0);
  const [only,filter]=useState<'all'|'wrong'|'blank'|'flag'>('all');
  const [index,show]=useState(0);
  const stem=useRef<HTMLHeadingElement>(null);
  const [answers,pick]=useState(()=>items.map(()=>-1));
  const [flags,flag]=useState(()=>items.map(()=>false));
  const onceRight=useRef(items.map(()=>false));
  const [done,end]=useState(false);
  const started=useRef(Date.now());
  const changed=useRef(started.current);
  const times=useRef(items.map(()=>0));
  const once=useRef(false);
  const [left,time]=useState(duration);
  const [confirm,ask]=useState<'end'|'leave'|null>(null);
  const item=items[index],choice=answers[index];
  const locked=choice!==-1&&!delayed;
  const correct=items.filter((x,i)=>answers[i]===x.key).length;
  const blanks=answers.filter(x=>x===-1).length;
  const wrong=items.length-blanks-correct;
  const sessionId=String(started.current);
  const accumulate=()=>{
    const stamp=Date.now();
    const until=duration?Math.min(stamp,started.current+duration*1000):stamp;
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
    if(!duration||done)return;
    const update=()=>time(Math.max(0,duration-Math.floor((Date.now()-started.current)/1000)));
    const timer=setInterval(update,500);
    return ()=>clearInterval(timer);
  },[duration,done]);
  useEffect(()=>{if(duration&&left===0)complete();});
  const jump=(n:number)=>{accumulate();ask(null);show(n);};
  useEffect(()=>{window.scrollTo(0,0);},[done,index]);
  useEffect(()=>{
    if(done)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[done]);
  const next=()=>index===items.length-1?(delayed||blanks?ask('end'):complete()):jump(index+1);
  if(done)return <section className="k3-session ft-results">
    <div className="k3-panel ft-debrief">
    <small>Resultados · {name}</small>
    <h1>{correct} de {items.length} {items.length===1?'pregunta acertada':'preguntas acertadas'}</h1>
    <p>{blanks} en blanco · {wrong} {wrong===1?'fallo':'fallos'} · {flags.filter(Boolean).length} con duda. Hemos actualizado tu itinerario de prueba.</p>
    <Debrief locale="es" exam={delayed} penalty={penalty} schedule={week}
      rows={items.map((q,i)=>({number:i+1,topic:q.family?families[q.family][0]:q.topic||name,
        outcome:answers[i]===q.key?'right':answers[i]===-1?'blank':'wrong',flagged:flags[i],
        changedFromCorrect:onceRight.current[i]&&answers[i]!==q.key,time:times.current[i]}))}
      inspect={i=>{
        filter('all');
        requestAnimationFrame(()=>{
        const el=document.getElementById('result-'+i) as HTMLDetailsElement|null;
        if(el){el.open=true;el.querySelector('summary')?.focus();el.scrollIntoView({block:'center'});}
        });
      }}/>
    <div className="k3-actions">
      <button className="k3-primary" onClick={()=>leave(false)}>Ver mi nuevo plan <ArrowRight size={17}/></button>
      {block.manual&&<button className="k3-secondary" onClick={again}>Preparar otro test</button>}
      <button className="k3-secondary" onClick={()=>leave(true)}>Mi progreso</button>
    </div>
    </div>
    <div className="k3-panel ft-detail">
    <h2>Revisión de preguntas</h2>
    <div className="ft-chips" role="group" aria-label="Filtrar corrección">
      {(['all','wrong','blank','flag'] as const).map((id,i)=><button key={id} type="button" aria-pressed={only===id}
        disabled={![items.length,wrong,blanks,flags.filter(Boolean).length][i]} onClick={()=>filter(id)}>
          {['Todas','Fallos','En blanco','Dudas'][i]} · {[items.length,wrong,blanks,flags.filter(Boolean).length][i]}
      </button>)}
    </div>
    {block.statement&&<details><summary>Repasar supuesto</summary><div className="lab-text"><MarkdownBody focused body={block.statement}/></div></details>}
    {items.map((q,i)=><details key={q.id} id={'result-'+i} hidden={only==='wrong'?(answers[i]<0||answers[i]===q.key):only==='blank'?answers[i]>=0:only==='flag'&&!flags[i]}>
      <summary>{i+1} · {answers[i]===q.key?'Acierto':answers[i]===-1?'En blanco':'Fallo'}{flags[i]?' · Duda':''} · {q.text}</summary>
      {q.family&&q.diagram&&<DiagramView family={q.family} diagram={q.diagram}/>}
      {answers[i]!==-1&&<p>Tu respuesta · {'ABCD'[answers[i]]} {q.family?<Glyph family={q.family} value={q.options[answers[i]]}/>:q.options[answers[i]]}</p>}
      <p>Respuesta correcta · {'ABCD'[q.key!]} {q.family?<Glyph family={q.family} value={q.options[q.key!]}/>:q.options[q.key!]}</p>
      <Explanation item={q}/>
      {(answers[i]!==q.key||flags[i])&&<MistakeReason personal={personal} session={sessionId} number={i+1} locale="es"/>}
      {q.topicNumber&&<div className="k3-actions">
        <button className="k3-link" onClick={()=>read(q.topicNumber!)}>Estudiar el tema {q.topicNumber} <ArrowRight size={15}/></button>
        {(answers[i]!==q.key||flags[i])&&<button className="k3-link" onClick={()=>memorize(q.topicNumber!)}>Repasar con tarjetas</button>}
      </div>}
    </details>)}
    </div>
  </section>;
  const inCase=!!block.statement&&index>=(block.caseStart??0);
  return <section className="k3-session qa-studio ft-session" data-case={inCase}>
    <aside className="qa-stack qa-panel ft-monitor">
    <div className="qa-between"><strong>{name} · {index+1} / {items.length}</strong>
      {duration>0&&<strong role="timer">{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>}</div>
    <progress aria-label="Respondidas" value={items.length-blanks} max={items.length}/>
    <div className="qa-between">
      <button className="kp-link" aria-pressed={flags[index]} onClick={()=>!locked&&flag(flags.map((v,i)=>i===index?!v:v))} disabled={locked}>
        <Flag size={15}/>{flags[index]?'Duda marcada':'Marcar duda'}
      </button>
      {duration>0?<span className="kp-pace">{blanks?Math.floor(left/blanks)+' s por pendiente':'Tiempo para revisar'}</span>:
        item.topicNumber&&<small>Tema {item.topicNumber} · {item.origin}</small>}
    </div>
    <div className="ft-summary-stats">
      <small>Respondidas <b>{items.length-blanks}</b></small><small>Sin responder <b>{blanks}</b></small>
      <small>Con duda <b>{flags.filter(Boolean).length}</b></small>
    </div>
    {delayed&&<details className="lab-jump"><summary>Revisar · {blanks} en blanco · {flags.filter(Boolean).length} con duda</summary>
      <div>{items.map((q,i)=><button key={q.id} aria-current={index===i?'step':undefined} data-filled={answers[i]>=0} aria-label={'Pregunta '+(i+1)+(flags[i]?' duda':'')+(answers[i]===-1?' en blanco':'')} onClick={e=>{
        const list=e.currentTarget.closest('details');
        if(list)list.open=false;
        jump(i);
        requestAnimationFrame(()=>{stem.current?.focus({preventScroll:true});window.scrollTo(0,0);});
      }}>{i+1}{flags[i]?' ⚑':''}</button>)}</div>
    </details>}
    {!delayed&&<div className="ft-dots" aria-label="Progreso de la sesión">
      {items.map((q,i)=><span key={q.id} aria-current={i===index?'step':undefined} data-state={i>index?'next':answers[i]===-1?'empty':answers[i]===q.key?'right':'miss'}>{i+1}</span>)}
    </div>}
    </aside>
    {inCase&&<details open className="lab-text lab-case qa-panel"><summary>Supuesto práctico</summary><MarkdownBody focused body={block.statement!}/></details>}
    <div className="qa-stack qa-panel ft-question">
    <h2 aria-live="polite" tabIndex={-1} ref={stem}>{item.text}</h2>
    {item.family&&item.diagram&&<DiagramView key={index} family={item.family} diagram={item.diagram}/>}
    <div className={'qa-options '+(!item.family?'qa-long':['clock','domino','figures','gauge'].includes(item.family)?'qa-visual':'')}>
      {item.options.map((o,i)=><button key={i} aria-pressed={i===choice} disabled={locked}
        className={locked&&i===item.key?'qa-right':locked&&i===choice?'qa-wrong':''}
        onClick={()=>{
          if(duration&&Date.now()-started.current>=duration*1000){complete();return;}
          accumulate();
          if(i===item.key)onceRight.current[index]=true;
          pick(answers.map((a,j)=>index!==j?a:a===i?-1:i));
          ask(null);
        }}>
        <b>{'ABCD'[i]}</b>{item.family?<Glyph family={item.family} value={o}/>:o}
        {locked&&item.key===i&&<Check size={16} aria-label="Correcta"/>}
      </button>)}
    </div>
    </div>
    <div className="ft-coach qa-panel qa-stack" data-feedback={locked}>
    <div className="ft-hint"><h3>{locked?'Corrección':delayed?'Antes de entregar':'Durante el test'}</h3>
      {!locked&&<p>{delayed?'Marca tus dudas y vuelve a ellas desde Revisar. Puedes cambiar la respuesta o pulsarla de nuevo para dejarla en blanco.':'Si no tienes clara la respuesta, marca la duda antes de contestar. Al elegir una opción podrás leer la explicación.'}</p>}
    </div>
    {locked&&<div className="qa-note" role="status"><b>{choice===item.key?'Correcto.':'La respuesta es '+ 'ABCD'[item.key!]+'.'}</b><Explanation item={item}/></div>}
    </div>
    <div className="ft-controls qa-panel">
    {confirm?<div className="qa-note" role="alert">
      <strong>{confirm==='end'?'Vas a entregar con '+blanks+' en blanco y '+flags.filter(Boolean).length+' con duda.':'Si sales ahora, perderás este bloque.'}</strong>
      <div className="qa-between">
        <button className="qa-link" onClick={()=>ask(null)}>Volver a la pregunta</button>
        <button className="qa-primary" onClick={()=>confirm==='end'?complete():block.manual?again():leave(false)}>{confirm==='end'?'Confirmar entrega':'Descartar bloque'}</button>
      </div>
    </div>:<div className="qa-between">
      <button className="qa-link" onClick={()=>ask('leave')}>Salir sin guardar</button>
      {delayed&&index>0&&<button className="qa-link" onClick={()=>jump(index-1)}>Anterior</button>}
      {delayed&&index<items.length-1&&<button className="qa-link" onClick={()=>ask('end')}>Entregar</button>}
      <button className="qa-primary" onClick={next}>
        {!delayed&&!locked?'Dejar en blanco':index===items.length-1?'Finalizar':'Siguiente'} <ArrowRight size={17}/>
      </button>
    </div>}
    </div>
  </section>;
}
