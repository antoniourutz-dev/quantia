import { useState, useMemo, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Mountain, RotateCcw, Check } from 'lucide-react';
import type { Question } from '../../types';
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

type Exercise=Item & {id:string; family?:Family};
function asExercise(q:Question):Exercise{
  return {id:q.id,text:q.text,options:q.options.map(o=>o.text),key:q.options.findIndex(o=>o.id===q.correctAnswer),reason:q.explanation};
}
type Block={name:string;items:Exercise[];exam?:boolean};
function Session({block,finish,leave}:{block:Block;finish:(a:ScoredActivity[],b:Attempt[])=>void;leave:(review:boolean)=>void}){
  const {name,items,exam}=block;
  const [index,show]=useState(0);
  const [answers,pick]=useState<number[]>(()=>items.map(()=>-1));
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
    finish(a,b);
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
  if(done)return <section className="k3-session k3-panel">
    <small>Resultados · {name}</small>
    <h1>{correct} de {items.length} aciertos</h1>
    <p>{answers.filter(x=>x<0).length} en blanco · {answers.filter(x=>x>=0).length-correct} fallos. El expediente de ejemplo se ha actualizado.</p>
    <div className="k3-actions"><button className="k3-primary" onClick={()=>leave(true)}>Ver mi expediente <ArrowRight size={17}/></button><button className="k3-secondary" onClick={()=>leave(false)}>Volver a Hoy</button></div>
    {items.map((q,i)=><details key={i}>
      <summary>{answers[i]===q.key?'✓ Acierto':answers[i]===-1?'En blanco':'Fallo'} · {q.text}</summary>
      <p>Respuesta correcta · {'ABCD'[q.key!]} {q.family?'':q.options[q.key!]}</p><p>{q.reason}</p>
    </details>)}
  </section>;
  return <section className="k3-session qa-studio qa-stack qa-panel">
    <div className="qa-between"><strong>{name} · {index+1} / {items.length}</strong>
      {exam&&<strong>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>}</div>
    <progress aria-label="Respondidas" value={answers.filter(x=>x>=0).length} max={items.length}/>
    <h2 aria-live="polite">{item.text}</h2>
    {item.family&&item.diagram&&<DiagramView key={index} family={item.family} diagram={item.diagram}/>}
    <div className={'qa-options '+(item.family&&['clock','domino','figures','gauge'].includes(item.family)?'qa-visual':'')}>
      {item.options.map((o,i)=><button key={i} aria-pressed={i===choice} disabled={locked}
        className={locked&&i===item.key?'qa-right':locked&&i===choice?'qa-wrong':''}
        onClick={()=>{
          if(exam&&Date.now()-started.current>=items.length*90000){complete();return;}
          times.current[index]=Date.now()-changed.current;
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

function Demo(){
  const [position,move]=useState<Position>(home);
  const [minutes,setMinutes]=useState<DailyDuration>(20);
  const [data,setData]=useState(()=>sample(Date.now()));
  const context=useMemo(()=>sampleContext(data.activity),[data.activity]);
  const [reading,read]=useState<number|null>(null);
  const [block,start]=useState<Block|null>(null);
  const act=(a:Action)=>{
    if(a.kind==='study'||a.kind==='gold'){read(a.kind==='gold'?3:a.topic);return;}
    if(a.kind==='aptitudes'){
      const refs=generate(a.family??'mixed',a.family?5:8,1,Date.now());
      start({name:a.family?families[a.family][0]:'Aptitudes',items:refs.map((ref,i)=>({...build(ref),id:'apt'+i,family:ref.family}))});
    }
    if(a.kind==='exam')start({name:'Simulacro',exam:true,items:examples.exam.map(asExercise)});
    if(a.kind==='practice')start({name:a.title,items:[...a.theory,...(a.practical?examples.office:[])].map(asExercise)});
    if(a.kind==='tests')move({...home,tab:'Entrenar'});
  };
  useEffect(()=>{window.scrollTo(0,0);},[block,reading,position.tab,position.topic]);
  return <main className="k3-demo">
    <div className="k3-brand">
      <div><Mountain size={26} strokeWidth={2.2}/>kuantia <b>3.0</b></div>
      <button className="k3-link" onClick={()=>{start(null);read(null);move(home);setData(sample(Date.now()));setMinutes(20);}}><RotateCcw size={15}/> Reiniciar demo</button>
    </div>
    <div className="k3-caption">Entorno de prueba · Temas, ejercicios e historial de ejemplo. Los cambios se borran al recargar.</div>
    {block?<Session block={block} leave={review=>{start(null);move({...home,tab:review?'Mi progreso':'Hoy'});}}
      finish={(a,b)=>setData(prev=>({activity:[...prev.activity,...a],attempts:[...prev.attempts,...b]}))}/>:
      reading?<section className="k3-session k3-panel">
        <small>Lectura de ejemplo · Tema {reading}</small>
        <h1>{examples.topics[reading-1].title}</h1>
        {tips.map((tip,i)=><p key={i}><strong>{['Carga pendiente','Códigos consecutivos','Productividad','Porcentajes'][i]}</strong> · {tip}</p>)}
        <div className="k3-actions"><button className="k3-primary" onClick={()=>{act({kind:'practice',title:'Aplicación',theory:examples.topics[reading-1].questions.slice(0,4)});read(null);}}>Practicar lo leído <ArrowRight size={18}/></button>
          <button className="k3-link" onClick={()=>read(null)}>Volver</button></div>
      </section>:
      <Workspace context={context} attempts={data.attempts} minutes={minutes} setMinutes={setMinutes}
        gold={{title:'GOLD-LEARNING',detail:'Ejemplo guiado · Gestión de expedientes'}} days={null} canStudy canExam demo onAction={act} position={position} move={move}/>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<Demo/>);
