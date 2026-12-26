import { Landscape } from './Landscape';
import { short } from './catalogue';
import { useState,useEffect,useRef } from 'react';
import { BookOpen,ArrowLeft,ChevronRight,Eye,EyeOff,ShieldCheck,ArrowRight } from 'lucide-react';
import type { PracticeSessionSummary } from '../../types';
import { Brand } from '../preparation/Brand';
import { ExamGuide } from '../preparation/ExamGuide';
import { build,generate } from '../aptitudes/engine';
import { families,skills,aptitudes,type Family,type Level } from '../aptitudes/model';
import type { PenaltyRuleId } from '../../lib/netScore';
import { documentBody } from './access';
import { TopicLinks,type Choose } from './Resources';
import type { OpenReader } from './reading';
import type { Topic } from './catalogue';
import type { Block } from './Session';
import MarkdownBody from '../studyTopics/MarkdownBody';
import Summit from '../kuantia3/Summit';

export function Login({enter,busy,error}:{enter:(u:string,p:string)=>void;busy:boolean;error:string}){
  const [visible,show]=useState(false);
  return <main className="lab-entry k3-demo">
    <div className="k3-brand"><div><Brand/><b>Laboratorio</b></div></div>
    <div className="lab-door">
      <section className="k3-hero">
        <Summit/>
        <div className="k3-hero-copy">
          <div className="k3-kicker"><span/> Gobierno Vasco · C1</div>
          <h1>Tu camino hasta el examen</h1>
          <p>Sigue tu plan de estudio o prepara un test a tu medida. Cada sesión de Administrativo ayuda a decidir qué repasar después.</p>
        </div>
      </section>
      <form className="lab-form" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);enter(String(fd.get('username')),String(fd.get('password')));}}>
        <h2>Accede con tu cuenta</h2>
        <p>Necesitas tener asignada esta oposición en Kuantia.</p>
        <label>Usuario o correo<input name="username" required autoComplete="username" spellCheck={false} autoCapitalize="none"/></label>
        <label>Contraseña<span className="lab-pw">
          <input name="password" autoComplete="current-password" required type={visible?'text':'password'}/>
          <button type="button" aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>show(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
        </span></label>
        {error&&<p role="alert" className="lab-error">{error}</p>}
        <button className="k3-primary" disabled={busy}>{busy?'Verificando acceso…':'Entrar en el laboratorio'}<ArrowRight size={17}/></button>
        <div className="lab-trust"><ShieldCheck size={19}/><small>Usamos tu historial como punto de partida. Puedes desactivarlo dentro. Los ensayos solo se guardan en este navegador.</small></div>
      </form>
    </div>
  </main>;
}

const kinds:Record<string,string>={manual:'Manual',repaso:'Repaso',cuaderno:'Cuaderno',soluciones:'Soluciones',errores:'Errores frecuentes',glosario:'Glosario',eskema:'Esquema'};
export function Reader({topic,back,practice,busy,resources,full}:{topic:Topic;resources:Choose;full:OpenReader;back:()=>void;practice:()=>void;busy:boolean}){
  const [resource,open]=useState(()=>topic.resources.find(d=>d.kind==='manual')??topic.resources[0]);
  const [content,load]=useState({id:'',body:'',error:false});
  const [retry,again]=useState(0);
  const article=useRef<HTMLElement>(null);
  const [headings,index]=useState<string[]>([]);
  useEffect(()=>{
    const titles=article.current?.querySelectorAll('h1,h2,h3');
    index(Array.from(titles??[],el=>el.textContent?.trim()||'Apartado'));
  },[content,resource]);
  const jump=(n:number)=>{
    const el=article.current?.querySelectorAll<HTMLElement>('h1,h2,h3')[n];
    if(!el)return;
    el.tabIndex=-1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'start'});
  };
  useEffect(()=>{
    let cancelled=false;
    if(resource)documentBody(resource).then(body=>{
      if(!cancelled)load({id:resource.id,body,error:false});
    }).catch(()=>{if(!cancelled)load({id:resource.id,body:'',error:true});});
    return ()=>{cancelled=true;};
  },[resource,retry]);
  return <section className="lab-reader">
    <aside className="k3-panel ft-reader-menu">
    <div className="lab-between">
      <button className="k3-link" onClick={back}><ArrowLeft size={16}/> Volver</button>
      <button className="k3-primary" onClick={practice} disabled={busy}>Practicar el tema <ChevronRight size={16}/></button>
    </div>
    <div className="lab-topic"><BookOpen size={16}/> Tema {topic.number} · {short(topic)}</div>
    <details className="lab-caption"><summary>Enunciado oficial</summary><p>{topic.title}</p></details>
    <div className="lab-resources">{topic.resources.map(d=><button key={d.id} aria-pressed={resource?.id===d.id} onClick={()=>{open(d);window.scrollTo(0,0);}}>{kinds[d.kind]??d.title}</button>)}</div>
    <TopicLinks topic={topic} open={resources} full={full} kind={resource?.kind}/>
    {headings.length>1&&<select className="ft-reader-jump" aria-label="Ir a un apartado" value="" onChange={e=>{
      if(e.target.value)jump(Number(e.target.value));
    }}>
      <option value="">Ir a un apartado…</option>
      {headings.map((label,i)=><option value={i} key={i}>{label}</option>)}
    </select>}
    </aside>
    <div className="k3-panel ft-article">
    {!resource?<p>Este tema no tiene documentos publicados.</p>:content.id!==resource.id?<p role="status">Abriendo documento…</p>:
      content.error?<p role="alert">No se pudo recuperar el documento. <button className="k3-link" onClick={()=>again(x=>x+1)}>Reintentar</button></p>:
      <><small>{resource.title} · Versión publicada {resource.version}</small>
        <article className="lab-text" ref={article}><MarkdownBody focused body={content.body}/></article>
        <div className="lab-between"><button className="k3-link" onClick={back}>Volver</button>
          <button className="k3-primary" disabled={busy} onClick={practice}>Comprobar lo aprendido <ArrowRight size={16}/></button></div></>}
    </div>
    {!!headings.length&&<aside className="k3-panel ft-toc">
      <h2>En este documento</h2>
      <nav aria-label="Índice del documento">{headings.map((label,i)=><button type="button" key={i} onClick={()=>jump(i)}>{label}</button>)}</nav>
      <button type="button" className="k3-link" onClick={()=>window.scrollTo(0,0)}>Volver arriba</button>
    </aside>}
  </section>;
}
export function Exam({count,back,launch,busy,sessions,initialRule}:{initialRule:PenaltyRuleId;count:50|100;back:()=>void;launch:(p:PenaltyRuleId)=>void;busy:boolean;sessions:PracticeSessionSummary[]}){
  const [rule,set]=useState<PenaltyRuleId>(initialRule);
  return <section className="k3-panel k3-session lab-form">
    <button className="k3-link" onClick={back}><ArrowLeft size={15}/> Volver</button>
    <div className="lab-landscape"><Landscape scene={2}/><div><small><span/> Examinarme</small><h1>Simulacro de {count} preguntas</h1></div></div>
    <p>{count*1.5} minutos de teoría. El muestreo se reparte entre temas. Es un ensayo configurable y no reproduce necesariamente el reparto ni el baremo de tu convocatoria.</p>
    <ExamGuide count={count} sessions={sessions} locale="es"/>
    <div className="ft-form-settings"><label>Penalización por fallo
      <select value={rule} onChange={e=>set(e.target.value as PenaltyRuleId)}>
        <option value="none">Sin penalización</option><option value="quarter">Un cuarto de punto</option><option value="third">Un tercio de punto</option>
      </select>
    </label>
    <button className="k3-primary" disabled={busy} onClick={()=>launch(rule)}>Empezar simulacro <ArrowRight size={16}/></button></div>
  </section>;
}
export function Skills({initial,back,launch,level,advanced}:{advanced:()=>void;initial?:Family;back:()=>void;launch:(v:Block)=>void;level:Level}){
  const [family,choose]=useState<Family|'mixed'>(initial??'mixed');
  const [difficulty,set]=useState<Level>(level);
  const title=family==='mixed'?'Serie mixta':families[family][0];
  const adaptive=family==='mixed'||aptitudes.includes(family);
  const begin=()=>{
    const refs=generate(family,family==='mixed'?8:5,difficulty,Date.now());
    launch({name:title,items:refs.map((ref,i)=>({...build(ref),id:'apt'+i,family:ref.family}))});
  };
  return <section className="k3-panel k3-session lab-form">
    <button className="k3-link" onClick={back}><ArrowLeft size={15}/> Volver</button>
    <div className="lab-landscape"><Landscape scene={1}/><div><small><span/> Entrenar</small><h1>Psicotécnicos y competencias</h1></div></div>
    <div className="lab-series-entry">
      <div><h2>Series avanzadas</h2><p>Elige la longitud, entrena con pistas o a contrarreloj y recupera tus pendientes. Incluye reflexión privada sobre estilo de trabajo.</p></div>
      <button className="k3-secondary" onClick={advanced}>Abrir series avanzadas <ArrowRight size={16}/></button>
    </div>
    <h2>Serie rápida</h2>
    <div className="ft-form-settings"><label>Tipo de ejercicio<select value={family} onChange={e=>choose(e.target.value as Family|'mixed')}>
      <option value="mixed">Serie mixta de 8 aptitudes</option>
      {skills.filter(f=>f!=='reflection').map(f=><option key={f} value={f}>{families[f][0]}</option>)}
    </select></label>
    {family!=='mixed'&&<p>{families[family][1]}. {families[family][2]}</p>}
    {adaptive&&<label>Dificultad<select value={difficulty} onChange={e=>set(Number(e.target.value) as Level)}>
      <option value="1">Inicial</option><option value="2">Intermedia</option><option value="3">Avanzada</option>
    </select></label>}
    <button className="k3-primary" onClick={begin}>Empezar serie <ArrowRight size={16}/></button></div>
  </section>;
}
