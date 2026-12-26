import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Clock3, Gauge, Grid2X2, ListChecks, MessagesSquare, Puzzle, RotateCcw, ScanEye, Shapes, Table2, UserRound } from 'lucide-react';
import { aptitudes, families, skills, type Family, type Level, type Ref } from './model';
import { build, capacities, finishRows, generate, mistakes, recommended, start, summary, type Result, type Run } from './engine';
import { DiagramView, Glyph } from './Diagrams';
import type { useProgress } from './progress';
import './studio.css';

const icons = {clock:Clock3,symbols:ScanEye,gauge:Gauge,figures:Shapes,domino:Grid2X2,table:Table2,logic:Puzzle,graph:BarChart3,reading:BookOpen,situation:MessagesSquare,reflection:UserRound};
const levels = ['Inicial','Intermedio','Avanzado'];
const duration = (ms:number) => {
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s';
};
const visual = ['clock','gauge','figures','domino'];
function Picks({items,value,select,label}:{items:string[];value:number;select:(i:number)=>void;label:string}){
  return <fieldset><legend>{label}</legend><div className="qa-picks">{items.map((item,i)=>
    <button type="button" key={item} aria-pressed={i===value} onClick={()=>select(i)}>{item}</button>)}</div></fieldset>;
}
function Performance({rows}:{rows:Result[]}){
  const {good,n,accuracy,seconds}=summary(rows);
  return <div className="qa-metrics">
    <span><b>{good} / {n}</b>Aciertos</span><span><b>{accuracy} %</b>Precisión</span><span><b>{seconds} s</b>Por pregunta</span>
  </div>;
}
function Review({run,show}:{run:Run;show:(refs:Ref[])=>void}){
  const rows=finishRows('',run);
  const errors=mistakes(rows);
  const [only,setOnly]=useState(errors.length>0);
  const blank=rows.filter(x=>x.outcome==='blank').length;
  return <>
    <div className="qa-panel qa-stack">
      <small>Sesión completada · {duration(run.times.reduce((a,b)=>a+b,0))}</small>
      <h2>{errors.length?'Revisa tu estrategia':'Bloque completado sin fallos'}</h2>
      <Performance rows={rows}/>
      <p>{rows.length-blank-summary(rows).good} errores · {blank} sin responder. Los resultados se mantienen separados del temario.</p>
      {!!errors.length&&<button className="qa-primary" onClick={()=>show(errors)}><RotateCcw size={17}/> Repetir pendientes ({errors.length})</button>}
    </div>
    <div className="qa-panel qa-stack"><h3>Corrección explicada</h3>
      {!!errors.length&&<label className="qa-line"><input type="checkbox" checked={only} onChange={()=>setOnly(!only)}/> Solo errores y omisiones</label>}
      {run.refs.map((ref,i)=>{
        if(only&&rows[i].outcome==='correct')return null;
        return <Solution key={i} itemRef={ref} i={i} status={rows[i].outcome} pick={run.picks[i]} time={run.times[i]}/>;
      })}
    </div>
  </>;
}
function Solution({itemRef,i,status,pick,time}:{itemRef:Ref;i:number;status:string;pick:number;time:number}){
  const [open,setOpen]=useState(false);
  const item=open?build(itemRef):null;
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>{i+1}. {families[itemRef.family][0]} · {status==='correct'?'Acierto':status==='wrong'?'Error':'En blanco'} · {Math.round(time/1000)} s</summary>
    {item&&<div className="qa-stack">
      <b>{item.text}</b>{item.diagram&&<DiagramView diagram={item.diagram} family={itemRef.family}/>}
      <div className="qa-line">{pick<0?'Sin respuesta':'Elegiste '+ 'ABCD'[pick]} · Solución {'ABCD'[item.key!]}
        <span className="qa-solution"><Glyph family={itemRef.family} value={item.options[item.key!]}/></span></div>
      <p>{item.reason}</p>
    </div>}</details>;
}

type Progress=Pick<ReturnType<typeof useProgress>,'warning'|'save'|'record'|'status'|'sync'>&{
  book:{draft:Run|null;history:Result[]}
};
export default function AptitudeCore({user,onBack,initialFamily,progress,local=false}:{
  user:string;onBack:()=>void;initialFamily?:Family;progress:Progress;local?:boolean;
}){
  const {book,save,record,sync,status,warning}=progress;
  const [section,setSection]=useState(initialFamily&&!aptitudes.includes(initialFamily)?1:0);
  const [family,setFamily]=useState<Family|'mixed'>(initialFamily??'mixed');
  const [level,setLevel]=useState<Level>(1);
  const [amount,setAmount]=useState(0);
  const [timed,setTimed]=useState(false);
  const [run,setRun]=useState<Run|null>(null);
  const [hint,setHint]=useState(false);
  const [confirm,setConfirm]=useState<'discard'|'end'|'leave'|null>(null);
  const [now,setNow]=useState(Date.now);
  const entered=useRef(Date.now());
  const anchor=useRef<HTMLDivElement>(null);
  const active=run&&!run.done;
  const personal=run?.mode==='private';
  const position=run?.position??0;
  const pending=mistakes(book.history);
  const recommendedFamily=initialFamily??recommended(book.history);
  const choice=family==='mixed'?null:families[family];
  const counts=family==='mixed'?[8,16,40,160]:family==='reflection'?[16,40,80,160]:family==='reading' || family==='situation'?[5,10,capacities[family]]:[5,10,16];
  const count=counts[amount]??counts[0];
  const focus=()=>{anchor.current?.focus({preventScroll:true});const main=anchor.current?.closest('main');if(main)main.scrollTop=0;if(local)window.scrollTo(0,0);};
  useEffect(()=>{focus();},[run?.id,run?.done,position,section,confirm]);
  const change=(name:Family|'mixed')=>{setFamily(name);setAmount(0);setSection(name==='mixed'||aptitudes.includes(name)?0:1);};
  function begin(refs:Ref[],timer=false){
    const ts=Date.now();
    const next=start(refs,timer,ts);
    setNow(ts);entered.current=ts;setHint(false);setConfirm(null);setRun(next);
    if(next.mode!=='private')save(next);
  }
  function update(patch:Partial<Run>,finish=false){
    if(!run||run.done)return;
    const ts=Date.now();
    const times=[...run.times];
    const expired=!!run.deadline && ts>=run.deadline;
    times[position]+=Math.max(0,Math.min(ts,run.deadline??ts)-entered.current);
    const next={...run,...(expired?{}:patch),times,done:finish||expired};
    entered.current=ts;setNow(ts);setRun(next);setConfirm(null);setHint(false);
    if(personal)return;
    if(next.done)record(finishRows(user,next,ts));
    else save(next);
  }
  useEffect(()=>{
    if(!active||!run.deadline)return;
    const tick=()=>{const t=Date.now();setNow(t);if(t>=run.deadline!)update({},true);};
    tick();
    const id=window.setInterval(tick,500);
    return ()=>window.clearInterval(id);
  },[run,active]);
  function exit(){
    if(active&&!personal)update({});
    setRun(null);setConfirm(null);
  }
  const header=<div className="qa-between">
    <button className="qa-back" onClick={()=>active&&personal?setConfirm('leave'):run?exit():onBack()}><ArrowLeft size={17}/> {active?(personal?'Salir':'Guardar y salir'):run?'Volver al entrenamiento':'Volver'}</button>
    {active&&run.deadline?<b className="qa-time" role="timer"><Clock3 size={16}/> {duration(run.deadline-now)}</b>:
      personal?<small>Respuestas privadas</small>:local?<small>Historial local de series avanzadas</small>:status==='offline'?<button className="qa-back" onClick={()=>void sync()}>Sin conexión · Reintentar</button>:<small>{status==='syncing'?'Sincronizando…':'Historial sincronizado'}</small>}
  </div>;
  const notice=confirm&&<section className="qa-panel qa-stack qa-notice" role="alert">
    <b>{confirm==='discard'?'¿Descartar el bloque guardado?':confirm==='leave'?'¿Salir y eliminar las respuestas personales?':'¿Entregar el bloque? Quedan '+run?.picks.filter(x=>x===-1).length+' sin responder.'}</b>
    <div className="qa-line"><button className="qa-primary" onClick={()=>setConfirm(null)}>Cancelar</button>
    <button className="qa-secondary" onClick={()=>{if(confirm==='end')update({},true);else if(confirm==='leave')exit();else{save(null);setConfirm(null);}}}>{confirm==='end'?'Entregar':'Descartar'}</button></div>
  </section>;
  const shell=(body:React.ReactNode)=><div ref={anchor} tabIndex={-1} className="qa-studio qa-stack">
    {header}{warning&&<p role="alert">Este navegador no permite guardar el borrador local. Termina el bloque antes de salir.</p>}
    {notice}{body}
  </div>;
  if(run?.done){
    if(personal)return shell(<div className="qa-panel qa-stack">
      <small>Estilo de trabajo · {run.refs.length} afirmaciones</small><h2>Reflexión completada</h2>
      <p>Piensa en una respuesta que dependa del contexto. ¿Qué ejemplo reciente explica tu elección? Puedes revisar tus respuestas hasta salir de esta pantalla.</p>
      <button className="qa-primary" onClick={exit}>Cerrar y borrar respuestas</button>
      {run.refs.map((r,i)=>{const item=build(r);return <details key={i}><summary>{i+1}. {item.topic} · {item.options[run.picks[i]]}</summary><p>{item.text}</p></details>;})}
    </div>);
    return shell(<Review run={run} show={refs=>begin(refs)}/>);
  }
  if(run){
    const ref=run.refs[position];
    const item=build(ref);
    const answer=run.picks[position];
    const locked=run.mode==='guided'&&answer>=0;
    const last=position===run.refs.length-1;
    const missing=run.picks.indexOf(-1);
    const next=()=>last?(missing===position?setConfirm('end'):missing>=0?update({position:missing}):update({},true)):update({position:position+1});
    const pick=(n:number)=>{
      if(locked)return;
      const picks=run.picks.slice();picks[position]=n;
      update({picks});
    };
    return shell(<>
      <section className="qa-panel qa-stack" aria-label="Ejercicio actual">
        <div className="qa-between"><small>{families[ref.family][0]}{aptitudes.includes(ref.family)?' · '+levels[ref.level-1]:''}</small>
          <b>{position+1} / {run.refs.length}</b></div>
        <progress value={run.picks.filter(n=>n>=0).length} max={run.refs.length} aria-label="Respondidas"/>
        <h2 aria-live="polite">{item.text}</h2>
        {item.diagram&&<DiagramView key={position} diagram={item.diagram} family={ref.family}/>}
        {run.mode==='guided'&&!locked&&<><button className="qa-link" aria-expanded={hint} onClick={()=>setHint(!hint)}>{hint?'Ocultar pista':'Ver pista'}</button>
          {hint&&<p className="qa-note">{item.hint??families[ref.family][2]}</p>}</>}
        <div className={'qa-options '+(visual.includes(ref.family)?'qa-visual':personal||ref.family==='situation'?'qa-long':'')}>
          {item.options.map((o,i)=><button type="button" className={locked&&item.key===i?'qa-right':locked&&answer===i?'qa-wrong':''} key={i} aria-pressed={i===answer}
            disabled={locked} onClick={()=>pick(i)}>
            <b>{personal?i+1:'ABCD'[i]}</b><Glyph family={ref.family} value={o}/>
            {locked&&item.key===i&&<Check size={16} aria-label="Correcta"/>}
          </button>)}
        </div>
        {locked&&<div className="qa-note" role="status"><b>{answer===item.key?'Correcto':'La respuesta es '+ 'ABCD'[item.key!]+'.'}</b> {item.reason}</div>}
        <div className="qa-between">
          <button className="qa-back" onClick={()=>update({position:position-1})} disabled={!position}>Anterior</button>
          <button className="qa-primary" disabled={personal&&answer<0} onClick={next}>{last?(missing===position?'Entregar':missing>=0?'Ir a pendiente':'Finalizar'):answer<0&&!personal?'Omitir':'Siguiente'} <ArrowRight size={17}/></button>
        </div>
        {!personal&&<div className="qa-between">
          <button className="qa-link" onClick={()=>{setConfirm('end');focus();}}>Entregar ahora</button>
          {run.mode==='timed'&&answer>=0&&<button className="qa-link" onClick={()=>pick(-1)}>Quitar respuesta</button>}
        </div>}
      </section>
      {!personal&&<details className="qa-panel"><summary>Mapa de preguntas · {run.picks.filter(p=>p===-1).length} pendientes</summary>
        <div className="qa-map">{run.picks.map((p,i)=><button key={i} aria-label={'Pregunta '+(i+1)+(p<0?', pendiente':', respondida')} aria-current={position===i?'step':undefined} className={p>=0?'qa-filled':''} onClick={()=>update({position:i})}>{i+1}</button>)}</div>
      </details>}
    </>);
  }
  const hasDraft=!!book.draft;
  const sectionSkills=section===0?aptitudes:skills.slice(8);
  const selected=family==='mixed'?null:family;
  const mode=family==='reflection'?'private':timed?'timed':'guided';
  const draft=book.draft;
  const name=family==='mixed'?'Bloque mixto':families[family][0];
  const estimate=family==='mixed'?(count===160?aptitudes.reduce((t,f,i)=>t+families[f][3]*[8,16,16,16,32,16,36,20][i],0):aptitudes.reduce((t,f)=>t+families[f][3],0)*count/8):(choice?.[3]??0)*count;
  return shell(<>
    <div className="qa-tabs">{['Psicotécnicos','Competencias','Progreso'].map((tab,i)=><button key={tab} aria-pressed={section===i} onClick={()=>i===2?setSection(i):change(i?'reading':'mixed')}>{tab}</button>)}</div>
    {draft&&<div className="qa-panel qa-notice qa-stack">
      <b>Bloque guardado · {draft.picks.filter(x=>x>=0).length} de {draft.refs.length} respondidas</b>
      <p>{draft.deadline?'El tiempo sigue corriendo hasta la entrega.':'Retómalo donde lo dejaste o descártalo para iniciar otro.'}</p>
      <div className="qa-line"><button className="qa-primary" onClick={()=>{setConfirm(null);entered.current=Date.now();setNow(Date.now());setRun(draft);}}>{draft.deadline&&draft.deadline<=Date.now()?'Ver resultado':'Continuar bloque'}</button>
      <button className="qa-secondary" onClick={()=>{setConfirm('discard');focus();}}>Descartar</button></div>
    </div>}
    {section===2?<div className="qa-panel qa-stack">
      <h2>Tu progreso en aptitudes y competencias</h2>
      <p>Hasta 400 ejercicios recientes. Las omisiones cuentan como pendientes. El cuestionario personal queda fuera del historial.</p>
      {!book.history.length?<p>Completa un primer bloque para ver tu evolución.</p>:<>
        <Performance rows={book.history}/>
        {!!pending.length&&<button disabled={hasDraft} className="qa-primary" onClick={()=>begin(pending.slice(0,16))}>Repasar pendientes ({Math.min(16,pending.length)} de {pending.length})</button>}
        {skills.slice(0,-1).map(f=>{
          const rows=book.history.filter(r=>r.family===f);
          if(!rows.length)return null;
          const {n,good,accuracy,seconds}=summary(rows);
          return <button key={f} className="qa-score" onClick={()=>change(f)}><b>{families[f][0]}</b><span>{good}/{n} · {accuracy} % · {seconds} s</span><progress max={100} value={accuracy}/></button>;
        })}
      </>}
    </div>:<>
      <section className="qa-feature">
        <div><small>{section?'Comunicación y conducta laboral':'Entrenamiento recomendado'}</small>
        <h2>{section?'Decisiones en la oficina':recommendedFamily==='mixed'?'Prueba las ocho aptitudes':'Refuerza '+families[recommendedFamily][0].toLowerCase()}</h2>
        <p>{section?'Cinco situaciones con explicación de cada decisión.':recommendedFamily==='mixed'?'Una pregunta por familia para orientar tu práctica.':'Cinco ejercicios según tus últimos resultados y tu cobertura.'}</p></div>
        <button disabled={hasDraft} onClick={()=>begin(generate(section?'situation':recommendedFamily,section||recommendedFamily!=='mixed'?5:8,level,Date.now()))}>Empezar <ArrowRight size={16}/></button>
      </section>
      <div className="qa-layout">
        <div className="qa-stack">
          <h3>{section?'Elige una actividad':'Elige qué entrenar'}</h3>
          <div className="qa-cards">
            {(!section?['mixed' as const,...sectionSkills]:sectionSkills).map(f=>{
              const Icon=f==='mixed'?ListChecks:icons[f];
              return <button key={f} aria-pressed={family===f} onClick={()=>{change(f);
                if(window.matchMedia?.('(max-width: 860px)').matches)document.getElementById('qa-settings')?.scrollIntoView?.({block:'center'});
              }}><Icon size={20} aria-hidden="true"/><span><b>{f==='mixed'?'Bloque mixto':families[f][0]}</b>
              <small>{f==='mixed'?'Combina las ocho familias':families[f][1]}</small></span><ChevronRight size={15}/></button>;
            })}
          </div>
        </div>
        <section className="qa-panel qa-stack qa-settings" id="qa-settings">
          <h3>{name}</h3>
          <p>{choice?.[2]??'Alterna series visuales, datos y lógica en un mismo bloque.'}</p>
          {(!selected||aptitudes.includes(selected))&&<Picks label="Dificultad" items={levels} value={level-1} select={n=>setLevel((n+1) as Level)}/>}
          <Picks label={mode==='private'?'Afirmaciones':'Preguntas'} items={counts.map(String)} value={amount} select={setAmount}/>
          {mode==='private'?<p className="qa-note">Sin puntuación. Tus respuestas solo permanecen en esta pantalla. Si sales, se borrarán.</p>:
            <><Picks label="Corrección" items={['Con pistas','A contrarreloj']} value={Number(timed)} select={n=>setTimed(!!n)}/>
            <p>{timed?'Límite orientativo de '+duration(estimate*1000)+'. Corrección al entregar. El reloj sigue al salir.':'Sin límite de tiempo. Verás la explicación al responder.'}</p></>}
          <button className="qa-primary" disabled={hasDraft} onClick={()=>begin(generate(family,count,level,Date.now()),timed)}>Iniciar bloque <ArrowRight size={16}/></button>
          {hasDraft&&<p>Continúa o descarta el bloque guardado para empezar otro.</p>}
        </section>
      </div>
    </>}
    <p className="qa-fine">Material original de Kuantia para Administrativo C1. Los ejercicios y tiempos son orientativos. No afectan a tu nota de temario.</p>
  </>);
}
