import { useState, useMemo, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Flag, RotateCcw, Check } from 'lucide-react';
import { Brand } from '../preparation/Brand';
import { usePreparation, type PersonalPlan } from '../preparation/usePreparation';
import { Debrief, MistakeReason } from '../preparation/Debrief';
import { asDuration, localKey } from '../preparation/plan';
import { examCalendarDays } from '../../lib/dailyExamStrategy';
import type { PracticeSessionSummary, Question } from '../../types';
import type { DailyDuration } from '../../lib/dailyDuration';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import { build, generate } from '../aptitudes/engine';
import { families, type Family, type Item } from '../aptitudes/model';
import { DiagramView, Glyph } from '../aptitudes/Diagrams';
import type { Attempt } from './record';
import { examples, sample, sampleContext, tips } from './sample';
import Workspace,{ home, type Action, type Position } from './Workspace';
import '../../index.css';
import '../aptitudes/studio.css';
import './demo.css';
import '../preparation/platform.css';

type Exercise=Item & {id:string; topic?:string; family?:Family};
function asExercise(q:Question):Exercise{
  return {id:q.id,topic:q.category??undefined,text:q.text,options:q.options.map(o=>o.text),key:q.options.findIndex(o=>o.id===q.correctAnswer),reason:q.explanation};
}
type Block={name:string;items:Exercise[];exam?:boolean};
function Session({block,finish,leave,personal,week}:{block:Block;personal:PersonalPlan;week:()=>void;finish:(a:ScoredActivity[],b:Attempt[],s:PracticeSessionSummary)=>void;leave:(review:boolean)=>void}){
  const {name,items,exam}=block;
  const [index,show]=useState(0);
  const [answers,pick]=useState<number[]>(()=>items.map(()=>-1));
  const [flags,flag]=useState<boolean[]>(()=>items.map(()=>false));
  const onceRight=useRef(items.map(()=>false));
  const [done,end]=useState(false);
  const started=useRef(Date.now());
  const changed=useRef(started.current);
  const times=useRef(items.map(()=>0));
  const once=useRef(false);
  const [left,time]=useState(items.length*90);
  const item=items[index];
  const choice=answers[index];
  const locked=choice!==-1&&!exam;
  const correct=items.filter((x,i)=>answers[i]===x.key).length;
  const wrong=answers.filter(x=>x>=0).length-correct;
  const complete=()=>{
    if(once.current)return;
    once.current=true;
    const sessionId=String(started.current);
    const answeredAt=new Date().toISOString();
    const a:ScoredActivity[]=[], b:Attempt[]=[];
    items.forEach((q,i)=>{
      const isCorrect=answers[i]===q.key;
      if(q.family)b.push({family:q.family,finished_at:answeredAt,duration_ms:times.current[i],outcome:answers[i]===-1?'blank':isCorrect?'correct':'wrong'});
      else if(answers[i]>=0)a.push({sessionId,questionId:q.id,answeredAt,isCorrect});
    });
    finish(a,b,{id:sessionId,mode:exam?'simulacro':'mixed',title:name,startedAt:new Date(started.current).toISOString(),
      finishedAt:answeredAt,total:items.length,score:correct});
    end(true);
  };
  useEffect(()=>{
    if(!exam||done)return;
    const update=()=>time(Math.max(0,items.length*90-Math.floor((Date.now()-started.current)/1000)));
    const timer=setInterval(update,500);
    return ()=>clearInterval(timer);
  },[exam,done,items.length]);
  useEffect(()=>{if(left===0)complete();});
  const jump=(n:number)=>{changed.current=Date.now();show(n);};
  useEffect(()=>{if(done)window.scrollTo(0,0);},[done]);
  if(done)return <section className="k3-session k3-panel">
    <small>Resultados · {name}</small>
    <h1>{correct} de {items.length} {correct===1?'acierto':'aciertos'}</h1>
    <p>{answers.filter(x=>x<0).length} en blanco · {wrong} {wrong===1?'fallo':'fallos'}. El expediente de ejemplo se ha actualizado.</p>
    <Debrief locale="es" exam={!!exam} penalty="quarter" schedule={week}
      rows={items.map((q,i)=>({number:i+1,topic:q.family?families[q.family][0]:q.topic||name,
        outcome:answers[i]===q.key?'right':answers[i]===-1?'blank':'wrong',flagged:flags[i],changedFromCorrect:onceRight.current[i],time:times.current[i]}))}
      inspect={i=>{
        const el=document.getElementById('sample-'+i) as HTMLDetailsElement|null;
        if(el){el.open=true;el.querySelector('summary')?.focus();el.scrollIntoView({block:'center'});}
      }}/>
    <div className="k3-actions"><button className="k3-primary" onClick={()=>leave(true)}>Ver mi expediente <ArrowRight size={17}/></button><button className="k3-secondary" onClick={()=>leave(false)}>Volver a Hoy</button></div>
    {items.map((q,i)=><details key={i} id={'sample-'+i}>
      <summary>{answers[i]===q.key?'✓ Acierto':answers[i]===-1?'En blanco':'Fallo'} · {q.text}</summary>
      {q.family&&q.diagram&&<DiagramView family={q.family} diagram={q.diagram}/>}
      {answers[i]!==-1&&<p>Tu respuesta · {'ABCD'[answers[i]]} {q.family?<Glyph family={q.family} value={q.options[answers[i]]}/>:q.options[answers[i]]}</p>}
      <p>Respuesta correcta · {'ABCD'[q.key!]} {q.family?<Glyph family={q.family} value={q.options[q.key!]}/>:q.options[q.key!]}</p><p>{q.reason}</p>
      {(answers[i]!==q.key||flags[i])&&<MistakeReason demo personal={personal} session={String(started.current)} number={i+1} locale="es"/>}
    </details>)}
  </section>;
  return <section className="k3-session qa-studio qa-stack qa-panel">
    <div className="qa-between"><strong>{name} · {index+1} / {items.length}</strong>
      {exam&&<strong>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>}</div>
    <progress aria-label="Respondidas" value={answers.filter(x=>x>=0).length} max={items.length}/>
    <div className="qa-between">
      <button className="kp-link" aria-pressed={flags[index]} onClick={()=>flag(flags.map((v,i)=>i===index?!v:v))}>
        <Flag size={15}/>{flags[index]?'Duda marcada':'Marcar duda'}
      </button>
      {exam&&<span className="kp-pace">{answers.includes(-1)?Math.floor(left/answers.filter(n=>n<0).length)+' s por pendiente':'Tiempo para revisar'}</span>}
    </div>
    <h2 aria-live="polite">{item.text}</h2>
    {item.family&&item.diagram&&<DiagramView key={index} family={item.family} diagram={item.diagram}/>}
    <div className={'qa-options '+(item.family&&['clock','domino','figures','gauge'].includes(item.family)?'qa-visual':'')}>
      {item.options.map((o,i)=><button key={i} aria-pressed={i===choice} disabled={locked}
        className={locked&&i===item.key?'qa-right':locked&&i===choice?'qa-wrong':''}
        onClick={()=>{
          if(exam&&Date.now()-started.current>=items.length*90000){complete();return;}
          const now=Date.now();
          times.current[index]+=now-changed.current;
          changed.current=now;
          if(i===item.key)onceRight.current[index]=true;
          pick(answers.map((a,j)=>index!==j?a:a===i?-1:i));
        }}>
        <b>{'ABCD'[i]}</b>{item.family?<Glyph family={item.family} value={o}/>:o}
        {locked&&item.key===i&&<Check size={16} aria-label="Correcta"/>}
      </button>)}
    </div>
    {locked&&<div className="qa-note" role="status"><b>{choice===item.key?'Correcto.':'La respuesta es '+ 'ABCD'[item.key!]+'.'}</b> {item.reason}</div>}
    <div className="qa-between">
      <button className="qa-link" onClick={()=>leave(false)}>Salir sin guardar</button>
      {exam&&index>0&&<button className="qa-link" onClick={()=>jump(index-1)}>Anterior</button>}
      <button className="qa-primary" disabled={!exam&&!locked} onClick={()=>index===items.length-1?complete():jump(index+1)}>
        {index===items.length-1?'Finalizar':'Siguiente'} <ArrowRight size={17}/>
      </button>
    </div>
  </section>;
}

function Demo({restart}:{restart:()=>void}){
  const personal=usePreparation(null);
  const [date,setDate]=useState('');
  const [showDate,setShowDate]=useState(false);
  const [request,open]=useState(0);
  const [sessions,record]=useState<PracticeSessionSummary[]>([]);
  const [position,move]=useState<Position>(home);
  const [minutes,setMinutes]=useState<DailyDuration>(20);
  const [data,setData]=useState(()=>sample(Date.now()));
  const context=useMemo(()=>sampleContext(data.activity),[data.activity]);
  const [reading,read]=useState<number|null>(null);
  const [block,start]=useState<Block|null>(null);
  const act=(a:Action)=>{
    if(a.kind==='study'||a.kind==='gold'){read(a.kind==='study'?a.topic:3);return;}
    if(a.kind==='aptitudes'){
      const refs=generate(a.family??'mixed',a.family?5:8,1,Date.now());
      start({name:a.family?families[a.family][0]:'Aptitudes',items:refs.map((ref,i)=>({...build(ref),id:'apt'+i,family:ref.family}))});
    }
    if(a.kind==='exam')start({name:'Simulacro',exam:true,items:examples.exam.map(asExercise)});
    if(a.kind==='practice')start({name:a.title,items:[...a.theory,...(a.practical?examples.office:[])].map(asExercise)});
    if(a.kind==='tests')move({...home,tab:'Entrenar'});
  };
  useEffect(()=>{if(!request)window.scrollTo(0,0);},[block,reading,position.tab,position.topic]);
  return <main className="k3-demo">
    <div className="k3-brand">
      <div><Brand/> <b>3.1</b></div>
      <button className="k3-link" onClick={restart}><RotateCcw size={15}/> Reiniciar demo</button>
    </div>
    <div className="k3-caption">Demo con datos ficticios · Al recargar se reinicia tu progreso.</div>
    {showDate&&<form className="kp-date kp-panel" onSubmit={ev=>{ev.preventDefault();setShowDate(false);}}>
      <label>Fecha de examen de ejemplo <input autoFocus type="date" min={localKey(new Date())} value={date} onChange={ev=>setDate(ev.target.value)}/></label>
      <button type="button" className="kp-link" onClick={()=>setDate('')}>Quitar fecha</button>
      <button className="kp-cta">Listo</button>
    </form>}
    {block?<Session block={block} personal={personal} week={()=>{start(null);move(home);open(1);}} leave={review=>{start(null);move({...home,tab:review?'Mi progreso':'Hoy'});}}
      finish={(a,b,s)=>{record(list=>[s,...list]);setData(prev=>({activity:[...prev.activity,...a],attempts:[...prev.attempts,...b]}));}}/>:
      reading?<section className="k3-session k3-panel">
        <small>Lectura de ejemplo · Tema {reading}</small>
        <h1>{examples.topics[reading-1].title}</h1>
        {tips.map((tip,i)=><p key={i}><strong>{['Carga pendiente','Códigos consecutivos','Productividad','Porcentajes'][i]}</strong> · {tip}</p>)}
        <div className="k3-actions"><button className="k3-primary" onClick={()=>{act({kind:'practice',title:'Aplicación',theory:examples.topics[reading-1].questions.slice(0,4)});read(null);}}>Practicar lo leído <ArrowRight size={18}/></button>
          <button className="k3-link" onClick={()=>read(null)}>Volver</button></div>
      </section>:
      <Workspace agenda={{personal:{...personal,save:calendar=>{
          personal.save(calendar);
          if(calendar)setMinutes(asDuration(calendar[new Date().getDay()].minutes));
        }},sessions,request,onSeen:()=>open(0),onDate:()=>{setShowDate(true);window.scrollTo(0,0);}}}
        context={context} attempts={data.attempts} minutes={minutes} setMinutes={setMinutes}
        gold={{title:'GOLD-LEARNING',detail:'Ejemplo guiado · Gestión de expedientes'}} days={examCalendarDays(date)} canStudy canExam demo onAction={act} position={position} move={move}/>}
  </main>;
}
function Example(){
  const [version,setVersion]=useState(0);
  return <Demo key={version} restart={()=>setVersion(n=>n+1)}/>;
}
createRoot(document.getElementById('root')!).render(<Example/>);
