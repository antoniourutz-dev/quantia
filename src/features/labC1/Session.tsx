import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Flag, Check } from 'lucide-react';
import type { PersonalPlan } from '../preparation/usePreparation';
import { Debrief, MistakeReason } from '../preparation/Debrief';
import type { PracticeSessionSummary, Question } from '../../types';
import { PENALTY_RULES,formatNetScore,type PenaltyRuleId } from '../../lib/netScore';
import { families, type Family, type Item } from '../aptitudes/model';
import { DiagramView, Glyph } from '../aptitudes/Diagrams';
import type { Attempt } from '../kuantia3/record';
import MarkdownBody from '../studyTopics/MarkdownBody';
import { confidenceLevels,type Confidence,type Trial } from './route';
import { type Prefs,type Draft,stash,forget,readDraft } from './draft';
import { Notebook,Hint } from './Notebook';
import type { OlderNotes } from './access';

export type Exercise=Item & {lineOrder?:number[];id:string;number?:number|null; family?:Family; topicNumber?:number; law?:string; origin?:string};
export function exercise(q:Question):Exercise{
  const key=q.options.findIndex(o=>o.id===q.correctAnswer);
  if(!q.text||key<0)throw Error('Pregunta incompleta.');
  return {id:q.id,number:q.number,topic:q.category??undefined,topicNumber:Number(q.category?.match(/^Tema\s+(\d+)/)?.[1])||undefined,
    lineOrder:[0,...q.options.map(o=>'abcd'.indexOf(o.id)+1),5],
    text:q.text,options:q.options.map(o=>o.text),key,reason:q.explanation,origin:q.originLabel,law:q.studyLawReference??undefined};
}
export type Part={id:string;start:number;end:number;statement:string;title:string;source:string};
export type Block={token?:number;aids?:boolean;parts?:Part[];resume?:Draft;study?:boolean;cursor?:number;seed?:string;name:string;items:Exercise[];exam?:boolean;penalty?:PenaltyRuleId;statement?:string;caseStart?:number;manual?:boolean;deferred?:boolean;pace?:number};
type Props={uid:string;older:OlderNotes|null;pause:(d:Draft)=>void;prefs:Prefs;retry:(ids:string[],cases:string[])=>void;block:Block;personal:PersonalPlan;again:()=>void;week:()=>void;read:(n:number)=>void;memorize:(n:number)=>void;
  finish:(a:Trial[],b:Attempt[],s:PracticeSessionSummary)=>void;leave:(review:boolean)=>void};
function Explanation({item}:{item:Exercise}){
  return <div className="lab-text">
    <MarkdownBody focused body={item.reason}/>
    {(item.law||item.origin)&&<small>{[item.origin,item.law].filter(Boolean).join(' · ')}</small>}
  </div>;
}
export function Session({uid,prefs,older,pause,retry,block,finish,leave,personal,week,read,again,memorize}:Props){
  const init=block.resume;
  const [big,enlarge]=useState(prefs.large);
  const [focus,concentrate]=useState(prefs.focus);
  const [recall,hide]=useState(prefs.recall&&!block.exam);
  const [revealed,reveal]=useState(-1);
  const [problem,warnSave]=useState(false);
  const {name,items,exam,penalty='none'}=block;
  const delayed=!!(exam||block.deferred);
  const duration=items.length*(exam?90:block.pace??0);
  const [only,filter]=useState<'all'|'wrong'|'blank'|'flag'>('all');
  const [index,show]=useState(init?.index??0);
  const stem=useRef<HTMLHeadingElement>(null);
  const [answers,pick]=useState(()=>init?.answers??items.map(()=>-1));
  const [aided,help]=useState<boolean[]>(()=>init?.assisted??items.map(()=>false));
  const [flags,flag]=useState(()=>init?.flags??items.map(()=>false));
  const [confidence,rate]=useState<(Confidence|null)[]>(()=>init?.confidence??items.map(()=>null));
  const marked=flags.map((v,i)=>v||aided[i]||confidence[i]==='unsure'||confidence[i]==='guess');
  // Persist the learner's selections only. Never record a correctness flag before delivery.
  const visited=useRef(init?.visited??items.map(()=>0));
  const [before,capture]=useState(()=>init?.before??items.map(()=>-1));
  const [blind,second]=useState(false);
  const [done,end]=useState(false);
  const started=useRef(init?.started??Date.now());
  const changed=useRef(Date.now());
  const times=useRef(init?.times??items.map(()=>0));
  const once=useRef(false);
  const [left,time]=useState(()=>duration?Math.max(0,duration-Math.floor((Date.now()-started.current)/1000)):0);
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
  const store=()=>{
    const existing=readDraft(uid);
    if(existing&&existing.started!==started.current&&!window.confirm('¿Sustituir el test guardado por el bloque actual?'))return;
    accumulate();
    try{
      const data=stash(uid,block,{index,answers,flags,assisted:aided,confidence,times:times.current,visited:visited.current,before,started:started.current});
      pause(data);
    }catch{warnSave(true);}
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
      else a.push({sessionId,questionId:q.id,answeredAt,isCorrect,blank:answers[i]===-1,doubt:marked[i],confidence:answers[i]===-1||aided[i]?undefined:confidence[i]??undefined,position:i+1,timeMs:times.current[i]});
    });
    finish(a,b,{id:sessionId,mode:exam?'simulacro':'mixed',title:exam?'Simulacro C1':'Práctica C1',
      startedAt:new Date(started.current).toISOString(),finishedAt:answeredAt,total:items.length,score:correct});
    try{forget(uid,started.current);}catch{warnSave(true);}
    end(true);
  };
  useEffect(()=>{
    if(!duration||done)return;
    const update=()=>time(Math.max(0,duration-Math.floor((Date.now()-started.current)/1000)));
    const timer=setInterval(update,500);
    return ()=>clearInterval(timer);
  },[duration,done]);
  useEffect(()=>{if(duration&&left===0)complete();});
  const jump=(n:number)=>{accumulate();ask(null);second(false);show(n);};
  useEffect(()=>{window.scrollTo(0,0);},[done,index]);
  useEffect(()=>{
    if(done)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[done]);
  const next=()=>index===items.length-1?(delayed||blanks?ask('end'):complete()):jump(index+1);
  const part=(n:number)=>block.parts?.find(p=>n>=p.start&&n<p.end);
  const misses=items.flatMap((q,i)=>!q.family&&!part(i)&&answers[i]!==q.key?[q.id]:[]);
  const cases=block.parts?.filter(p=>items.slice(p.start,p.end).some((q,i)=>q.key!==answers[p.start+i])).map(p=>p.id)??[];
  const targets=items.flatMap((_,i)=>marked[i]&&answers[i]>=0&&before[i]<0?[i]:[]);
  const reviewed=before.filter(a=>a>=0).length;
  const gain=before.reduce((sum,a,i)=>{
    const score=(v:number)=>v===items[i].key?1:v===-1?0:-PENALTY_RULES[penalty].factor;
    return a===-1?sum:sum+score(answers[i])-score(a);
  },0);
  const conflicts=confidence.filter((v,i)=>v==='sure'&&answers[i]>=0&&answers[i]!==items[i].key).length;
  const uncertain=items.filter((q,i)=>marked[i]&&answers[i]===q.key).length;
  if(done)return <section className="k3-session ft-results">
    <div className="k3-panel ft-debrief">
    <small>Resultados · {name}</small>
    <h1>{correct} de {items.length} {items.length===1?'pregunta acertada':'preguntas acertadas'}</h1>
    <p>{blanks} en blanco · {wrong} {wrong===1?'fallo':'fallos'} · {marked.filter(Boolean).length} con duda. Hemos actualizado tu itinerario de prueba.</p>
    {reviewed>0&&<div className="lab-signal">
      <b>Segunda vuelta a ciegas · {gain>0?'+':''}{formatNetScore(gain*10/items.length)} puntos sobre 10</b>
      <p>Revisaste {reviewed} {reviewed===1?'pregunta':'preguntas'} sin ver la elección previa. Comparamos esas respuestas previas con las definitivas, incluida la penalización.</p>
    </div>}
    {(conflicts>0||uncertain>0)&&<div className="lab-signal">
      <b>Confianza y precisión</b>
      {!!conflicts&&<p>{conflicts} {conflicts===1?'fallo con alta seguridad':'fallos con alta seguridad'}. Localiza la condición que cambia la respuesta y anótala con tus palabras.</p>}
      {!!uncertain&&<p>{uncertain} {uncertain===1?'acierto con duda':'aciertos con duda'}. Intenta recuperar la regla sin opciones antes de darla por aprendida.</p>}
    </div>}
    {block.parts?.map(p=><p key={p.id}><b>{p.title}</b> · {items.slice(p.start,p.end).filter((q,j)=>answers[p.start+j]===q.key).length} / {p.end-p.start} aciertos</p>)}
    <Debrief locale="es" exam={delayed} penalty={penalty} schedule={week}
      rows={items.map((q,i)=>({number:i+1,topic:q.family?families[q.family][0]:part(i)?.title||q.topic||name,
        outcome:answers[i]===q.key?'right':answers[i]===-1?'blank':'wrong',flagged:marked[i],
        changedFromCorrect:!!(visited.current[i]&(1<<q.key!))&&answers[i]!==q.key,time:times.current[i]}))}
      inspect={i=>{
        filter('all');
        requestAnimationFrame(()=>{
        const el=document.getElementById('result-'+i) as HTMLDetailsElement|null;
        if(el){el.open=true;el.querySelector('summary')?.focus();el.scrollIntoView({block:'center'});}
        });
      }}/>
    <div className="k3-actions">
      <button className="k3-primary" onClick={()=>leave(false)}>Ver mi nuevo plan <ArrowRight size={17}/></button>
      {(misses.length>0||cases.length>0)&&<button className="k3-secondary" onClick={()=>retry(misses,cases)}>
        {cases.length?misses.length?'Repetir pendientes y casos completos':'Repetir casos pendientes':'Repetir fallos y blancos · '+misses.length}</button>}
      {block.manual&&<button className="k3-secondary" onClick={again}>Preparar otro test</button>}
      <button className="k3-secondary" onClick={()=>leave(true)}>Mi progreso</button>
    </div>
    </div>
    <div className="k3-panel ft-detail">
    <h2>Revisión de preguntas</h2>
    <div className="ft-chips" role="group" aria-label="Filtrar corrección">
      {(['all','wrong','blank','flag'] as const).map((id,i)=><button key={id} type="button" aria-pressed={only===id}
        disabled={![items.length,wrong,blanks,marked.filter(Boolean).length][i]} onClick={()=>filter(id)}>
          {['Todas','Fallos','En blanco','Dudas'][i]} · {[items.length,wrong,blanks,marked.filter(Boolean).length][i]}
      </button>)}
    </div>
    {block.parts?.map(p=><details key={p.id}><summary>Repasar supuesto · {p.title}</summary><div className="lab-text"><MarkdownBody focused body={p.statement}/><small>{p.source}</small></div></details>)}
    {items.map((q,i)=><details key={q.id} id={'result-'+i} hidden={only==='wrong'?(answers[i]<0||answers[i]===q.key):only==='blank'?answers[i]>=0:only==='flag'&&!marked[i]}>
      <summary>{i+1} · {answers[i]===q.key?'Acierto':answers[i]===-1?'En blanco':'Fallo'}{marked[i]?' · Duda':''} · {q.text}</summary>
      {q.family&&q.diagram&&<DiagramView family={q.family} diagram={q.diagram}/>}
      {answers[i]!==-1&&<p>Tu respuesta · {'ABCD'[answers[i]]} {q.family?<Glyph family={q.family} value={q.options[answers[i]]}/>:q.options[answers[i]]}</p>}
      <p>Respuesta correcta · {'ABCD'[q.key!]} {q.family?<Glyph family={q.family} value={q.options[q.key!]}/>:q.options[q.key!]}</p>
      <Explanation item={q}/>
      {before[i]>=0&&<p>Antes de la segunda vuelta · {'ABCD'[before[i]]} {String(q.options[before[i]])}</p>}
      {aided[i]&&<p>Con ayuda · Vuelve a probar sin consultar las pistas.</p>}
      {!aided[i]&&confidence[i]&&answers[i]>=0&&<b>{confidenceLevels[confidence[i]!]}{confidence[i]==='sure'&&answers[i]!==q.key?' · Revisa la regla que diste por válida':''}</b>}
      {!q.family&&<Notebook uid={uid} item={q}/>}
      {q.options.map((o,j)=>!q.family&&j!==answers[i]&&j!==q.key?<p key={j}>{'ABCD'[j]} · {String(o)}</p>:null)}
      {(answers[i]!==q.key||marked[i])&&<MistakeReason personal={personal} session={sessionId} number={i+1} locale="es"/>}
      {q.topicNumber&&<div className="k3-actions">
        <button className="k3-link" onClick={()=>read(q.topicNumber!)}>Estudiar el tema {q.topicNumber} <ArrowRight size={15}/></button>
        {(answers[i]!==q.key||marked[i])&&<button className="k3-link" onClick={()=>memorize(q.topicNumber!)}>Repasar con tarjetas</button>}
      </div>}
    </details>)}
    </div>
  </section>;
  const current=part(index);
  const inCase=!!current;
  const concealed=recall&&!item.family&&choice===-1&&revealed!==index;
  const confidenceChoice=confidence[index];
  return <section className="k3-session qa-studio ft-session" data-case={inCase} data-large={big} data-focus={focus}>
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
    <div className="lab-options lab-view">
      <button className="k3-link" aria-label="Letra grande" title="Letra grande" aria-pressed={big} onClick={()=>enlarge(!big)}>A+</button>
      <button className="k3-link" aria-pressed={focus} onClick={()=>concentrate(!focus)}>Enfocar</button>
      {!item.family&&!exam&&<button className="k3-link" aria-pressed={recall} onClick={()=>{hide(!recall);reveal(-1);}}>Recordar sin pistas</button>}
    </div>
    <div className="ft-summary-stats">
      <small>Respondidas <b>{items.length-blanks}</b></small><small>Sin responder <b>{blanks}</b></small>
      <small>Con duda <b>{marked.filter(Boolean).length}</b></small>
    </div>
    {delayed&&targets.length>0&&!blind&&<button className="k3-secondary lab-blind" onClick={()=>{
      jump(targets[0]);second(true);reveal(targets[0]);
      requestAnimationFrame(()=>{stem.current?.focus({preventScroll:true});window.scrollTo(0,0);});
    }}>Segunda vuelta a ciegas · {targets.length}</button>}
    {delayed&&<details className="lab-jump"><summary>Revisar · {blanks} en blanco · {marked.filter(Boolean).length} con duda</summary>
      <div>{items.map((q,i)=><button key={q.id} aria-current={index===i?'step':undefined} data-filled={answers[i]>=0} aria-label={'Pregunta '+(i+1)+(marked[i]?' duda':'')+(answers[i]===-1?' en blanco':'')} onClick={e=>{
        const list=e.currentTarget.closest('details');
        if(list)list.open=false;
        jump(i);
        requestAnimationFrame(()=>{stem.current?.focus({preventScroll:true});window.scrollTo(0,0);});
      }}>{i+1}{marked[i]?' ⚑':''}</button>)}</div>
    </details>}
    {!delayed&&<div className="ft-dots" aria-label="Progreso de la sesión">
      {items.map((q,i)=><span key={q.id} aria-current={i===index?'step':undefined} data-state={i>index?'next':answers[i]===-1?'empty':answers[i]===q.key?'right':'miss'}>{i+1}</span>)}
    </div>}
    </aside>
    {current&&<details open key={current.id} className="lab-text lab-case qa-panel"><summary>Supuesto práctico · {current.title}</summary><MarkdownBody focused body={current.statement}/><small>{current.source}</small></details>}
    <div className="qa-stack qa-panel ft-question">
    <h2 aria-live="polite" tabIndex={-1} ref={stem}>{item.text}</h2>
    {item.family&&item.diagram&&<DiagramView key={index} family={item.family} diagram={item.diagram}/>}
    {blind&&<div className="lab-signal" role="status"><b>Segunda vuelta a ciegas</b>
      <p>Vuelve a resolver la duda sin ver tu elección. La opción que pulses será tu nueva respuesta. Si sales sin contestar, se conserva la anterior.</p>
      <button className="k3-link" onClick={()=>second(false)}>Mantener mi respuesta</button></div>}
    {!blind&&!item.family&&!exam&&!locked&&!aided[index]&&<div className="lab-confidence" role="group" aria-label="Seguridad antes de responder">
      <small>¿Cómo responderías? · Opcional</small>
      {(Object.keys(confidenceLevels) as Confidence[]).map(v=><button key={v} aria-pressed={confidenceChoice===v} onClick={()=>{
        rate(confidence.map((old,j)=>j===index?old===v?null:v:old));
        ask(null);
      }}>{confidenceLevels[v]}</button>)}
    </div>}
    {block.aids&&!delayed&&!locked&&!concealed&&(prefs.notes||prefs.marks)&&<Hint key={item.id} uid={uid} item={item} account={older} note={prefs.notes} marks={prefs.marks}
      used={()=>{help(aided.map((old,j)=>j===index||old));rate(confidence.map((old,j)=>j===index?null:old));}}/>}
    {concealed?<div className="lab-signal">
      <p>Di o escribe tu respuesta antes de ver las opciones. Intenta recordar la condición que la justifica.</p>
      <button className="k3-secondary" onClick={()=>reveal(index)}>Mostrar opciones</button>
    </div>:<div className={'qa-options '+(!item.family?'qa-long':['clock','domino','figures','gauge'].includes(item.family)?'qa-visual':'')}>
      {item.options.map((o,i)=><button key={i} aria-pressed={!blind&&i===choice} disabled={locked}
        className={locked&&i===item.key?'qa-right':locked&&i===choice?'qa-wrong':''}
        onClick={()=>{
          if(duration&&Date.now()-started.current>=duration*1000){complete();return;}
          accumulate();
          if(choice!==-1)rate(confidence.map((old,j)=>j===index?null:old));
          visited.current[index]|=1<<i;
          if(blind){
            capture(before.map((old,j)=>j===index?choice:old));second(false);
            flag(flags.map((old,j)=>j===index||old));
          }
          pick(answers.map((a,j)=>index!==j?a:!blind&&a===i?-1:i));
          ask(null);
        }}>
        <b>{'ABCD'[i]}</b>{item.family?<Glyph family={item.family} value={o}/>:o}
        {locked&&item.key===i&&<Check size={16} aria-label="Correcta"/>}
      </button>)}
    </div>}
    </div>
    <div className="ft-coach qa-panel qa-stack" data-feedback={locked}>
    <div className="ft-hint"><h3>{locked?'Corrección':delayed?'Antes de entregar':'Durante el test'}</h3>
      {!locked&&<p>{delayed?'Marca tus dudas y vuelve a ellas desde Revisar. Puedes cambiar la respuesta o pulsarla de nuevo para dejarla en blanco.':'Si no tienes clara la respuesta, marca la duda antes de contestar. Al elegir una opción podrás leer la explicación.'}</p>}
    </div>
    {locked&&<div className="qa-note" role="status"><b>{choice===item.key?'Correcto.':'La respuesta es '+ 'ABCD'[item.key!]+'.'}</b><Explanation item={item}/>
      {!item.family&&<>
        {confidenceChoice==='sure'&&choice!==item.key&&<p className="lab-signal">Te parecía segura. ¿Qué palabra o excepción cambia la respuesta?</p>}
        {marked[index]&&choice===item.key&&<p>Has acertado con dudas. Resume la regla antes de continuar.</p>}
        <Notebook key={item.id} uid={uid} item={item}/>
      </>}</div>}
    </div>
    <div className="ft-controls qa-panel">
    {problem&&<div role="alert">No se pudo guardar el bloque.</div>}
    {confirm?<div className="qa-note" role="alert">
      <strong>{confirm==='end'?'Vas a entregar con '+blanks+' en blanco y '+marked.filter(Boolean).length+' con duda.':'Si sales ahora, perderás este bloque.'}</strong>
      <div className="qa-between">
        <button className="qa-link" onClick={()=>ask(null)}>Volver a la pregunta</button>
        <button className="qa-primary" onClick={()=>{if(confirm==='end')complete();else{try{forget(uid,started.current);}catch{warnSave(true);}if(block.manual)again();else leave(false);}}}>{confirm==='end'?'Confirmar entrega':'Descartar bloque'}</button>
      </div>
    </div>:<div className="qa-between">
      <button className="qa-link" onClick={()=>ask('leave')}>Salir sin guardar</button>
      {!item.family&&<button className="qa-link" onClick={store}>{duration?'Guardar · el reloj sigue':'Guardar y salir'}</button>}
      {index>0&&<button className="qa-link" onClick={()=>jump(index-1)}>Anterior</button>}
      {delayed&&index<items.length-1&&<button className="qa-link" onClick={()=>ask('end')}>Entregar</button>}
      <button className="qa-primary" onClick={next}>
        {!delayed&&!locked?'Dejar en blanco':index===items.length-1?'Finalizar':'Siguiente'} <ArrowRight size={17}/>
      </button>
    </div>}
    </div>
  </section>;
}
