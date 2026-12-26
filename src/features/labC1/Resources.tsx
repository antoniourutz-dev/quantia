import { Notebook } from './Notebook';
import { exercise } from './Session';
import { inRange } from './free';
import { short } from './catalogue';
import { useState,useEffect,useMemo } from 'react';
import { ArrowRight,BookOpen,Brain,ChevronRight,Headphones,Library,NotebookPen,Search } from 'lucide-react';
import type { Question } from '../../types';
import type { Topic } from './catalogue';
import { loadBlock,searchBank } from './access';
import { AudioTopicButton } from '../audio/AudioEngine';
import type { BankItem } from './route';
import type { OpenReader } from './reading';
import type { ReaderServices } from '../studyTopics/ReaderCore';
import type { StudyAnnotation } from '../studyTopics/types';

const sections=[
  ['topics','Temario',BookOpen],['audio','Audios',Headphones],['memory','Memorizar',Brain],
  ['bank','Banco',Library],['marks','Mis marcas',NotebookPen],
] as const;
export type ResourceTab=typeof sections[number][0];
export type Choose=(key:ResourceTab,n?:number)=>void;
export function Shelf({active,open,due}:{active?:ResourceTab;open:Choose;due:number}){
  return <nav className="learn-shelf" aria-label="Recursos de estudio">
    {sections.map(([key,label,Icon])=><button key={key} type="button" aria-pressed={key===active} onClick={()=>open(key)}>
      <Icon aria-hidden size={18}/><span>{label}</span>{key==='memory'&&due>0&&<b aria-label={due+' tarjetas pendientes'}>{due}</b>}
    </button>)}
  </nav>;
}

export function TopicLinks({topic,open,full,kind}:{topic:Topic;open:Choose;full:OpenReader;kind?:string}){
  return <div className="learn-links">
    <button className="k3-link" onClick={()=>full(topic.number,kind)}><NotebookPen size={16}/> Lector con notas y subrayados</button>
    <button className="k3-link" onClick={()=>open('memory',topic.number)}><Brain size={16}/> Memorizar</button>
    <AudioTopicButton topicId={topic.id}/>
  </div>;
}

export function Marks({reader,history,topics,full}:{reader:ReaderServices;history:boolean;topics:Topic[];full:OpenReader}){
  const [query,filter]=useState('');
  const [attempt,retry]=useState(0);
  const [data,load]=useState<StudyAnnotation[]|null>(null);
  const [error,warn]=useState(false);
  useEffect(()=>{
    let live=true;
    const ids=topics.flatMap(t=>t.resources.filter(r=>r.kind!=='glosario').map(r=>r.documentId??r.id));
    warn(false);
    void reader.listStudyAnnotations(ids).then(rows=>{if(live)load(rows);}).catch(()=>{if(live)warn(true);});
    return ()=>{live=false;};
  },[reader,topics,attempt]);
  const marks=useMemo(()=>data?.flatMap(m=>{
    const topic=topics.find(t=>t.resources.some(d=>(d.documentId??d.id)===m.documentId));
    const doc=topic?.resources.find(d=>(d.documentId??d.id)===m.documentId);
    return topic&&doc?[{m,topic,doc}]:[];
  }).sort((a,b)=>b.m.updatedAt.localeCompare(a.m.updatedAt)),[data,topics]);
  if(error)return <p role="alert">No se han podido leer tus marcas. <button className="k3-link" onClick={()=>retry(n=>n+1)}>Reintentar</button></p>;
  if(!marks)return <p role="status">Reuniendo tus marcas…</p>;
  const rows=marks.filter(({topic,m})=>[topic.number,topic.title,short(topic),m.note,m.quote,m.sectionTitle].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="k3-panel learn-marks">
    <div className="learn-banner"><h1>Mis marcas</h1>
      {!!marks.length&&<input type="search" aria-label="Buscar en mis marcas" placeholder="Tema, nota o fragmento" value={query} onChange={e=>filter(e.target.value)}/>}
    </div>
    {!marks.length?<><p>Abre el lector, selecciona una frase y elige un color o añade una nota. Aquí podrás volver al párrafo cuando repases.</p>
      <button className="k3-secondary" onClick={()=>full(topics[0].number)}>Abrir lector del tema {topics[0].number} <ArrowRight size={16}/></button></>:
      !rows.length?<p>No hay marcas que coincidan.</p>:rows.map(({topic,doc,m})=><button className="k3-row" key={m.id} onClick={()=>full(topic.number,doc.kind,m.id)}>
        <span className="k3-icon">{topic.number}</span><span><strong>{m.note||m.quote||m.sectionTitle||'Marca'}</strong>
          {m.quote&&m.note&&<small>{m.quote}</small>}<small>{doc.title} · {m.sectionTitle||short(topic)}</small></span><ChevronRight size={16}/>
      </button>)}
    <p>{history?'Incluye tus marcas de Kuantia. ':''}Los cambios de esta prueba solo se guardan en este navegador.</p>
  </section>;
}

type BankProps={uid:string;study:(q:Question[])=>void;topics:Topic[];items:BankItem[];read:(n:number)=>void;begin:(q:Question[])=>void;busy:boolean};
export function Bank({uid,study,items,topics,read,begin,busy}:BankProps){
  const [size,resize]=useState(8);
  const [from,min]=useState(0);
  const [to,max]=useState(0);
  const [topic,choose]=useState(0);
  const [status,filter]=useState('all');
  const [query,type]=useState('');
  const [term,search]=useState('');
  const [hits,found]=useState<Set<string>|null>(null);
  const [page,go]=useState(0);
  const [questions,show]=useState<Question[]>([]);
  const [error,warn]=useState('');
  const [retry,again]=useState(0);
  const numeric=/^\d+$/.test(term);
  useEffect(()=>{
    if(!term||numeric)return;
    let live=true;
    void searchBank(term).then(ids=>{if(live)found(ids);}).catch(e=>{if(live)warn(e.message);});
    return ()=>{live=false;};
  },[term,numeric,retry]);
  const pending=!!term&&!numeric&&!hits;
  const list=useMemo(()=>items.filter(i=>inRange(i.question.number,from,to)&&(!topic||i.topic===topic)&&
    (status==='all'||(status==='new'?!i.last:status==='wrong'?i.last&&!i.last.isCorrect&&!i.last.blank:i.due))&&
    (!term||(numeric?Number(i.question.number)===Number(term):hits?.has(i.question.id))))
    .sort((a,b)=>(a.question.number??0)-(b.question.number??0)),[items,topic,status,term,numeric,hits,from,to]);
  const start=page*size;
  const slice=useMemo(()=>list.slice(start,start+size),[list,start,size]);
  const key=slice.map(i=>i.question.id).join(',');
  const same=questions.map(q=>q.id).join(',')===key;
  useEffect(()=>{
    if(!slice.length||same)return;
    let live=true;
    warn('');
    void loadBlock(slice.map(i=>i.question)).then(q=>{if(live)show(q);})
      .catch(()=>{if(live)warn('No se pudieron verificar estas preguntas.');});
    return ()=>{live=false;};
  },[slice,same,retry]);
  const submit=(value:string)=>{
    const text=value.trim();
    warn('');go(0);
    if(text!==term||!hits){found(null);search(text);again(n=>n+1);}
  };
  return <section className="k3-stack learn-bank">
    <div className="learn-banner"><h1>Banco de preguntas</h1>
      <button className="k3-primary" disabled={busy||pending||!same||!slice.length||!!error} onClick={()=>begin(slice.map(i=>i.question))}>
        Practicar esta página · {slice.length}<ArrowRight size={16}/></button>
    </div>
    <form className="k3-panel learn-filters" onSubmit={e=>{e.preventDefault();submit(query);}}>
      <label>Tema<select value={topic} onChange={e=>{choose(Number(e.target.value));go(0);}}>
        <option value="0">Todos los temas</option>
        {topics.map(t=><option key={t.id} value={t.number}>Tema {t.number} · {short(t)}</option>)}
      </select></label>
      <label>Estado<select value={status} onChange={e=>{filter(e.target.value);go(0);}}>
        <option value="all">Todas</option><option value="wrong">Fallos</option><option value="new">Sin intentar</option><option value="due">Para repasar</option>
      </select></label>
      <label>Número o enunciado<input value={query} type="search" maxLength={100} onChange={e=>{type(e.target.value);if(!e.target.value)submit('');}} placeholder="Ej. 25 o procedimiento"/></label>
      <button className="k3-secondary"><Search size={16}/> Buscar</button>
      <label>Desde el número<input inputMode="numeric" min="1" type="number" value={from||''} onChange={e=>{min(Number(e.target.value));go(0);}}/></label>
      <label>Hasta el número<input inputMode="numeric" min="1" type="number" value={to||''} onChange={e=>{max(Number(e.target.value));go(0);}}/></label>
      <label>Por página<select value={size} onChange={e=>{resize(Number(e.target.value));go(0);}}>
        {[8,16,32,50].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <button type="button" className="k3-secondary" disabled={busy||pending||!same||!slice.length||!!error}
        onClick={()=>study(list.slice(start,start+size).map(i=>i.question))}>Leer sin puntuar</button>
    </form>
    {error?<div role="alert">{error} <button className="k3-link" onClick={()=>submit(term)}>Reintentar</button></div>:
      pending||!same&&list.length>0?<p role="status">Comprobando preguntas…</p>:
      !list.length?<p>No hay preguntas con esos filtros. <button className="k3-link" onClick={()=>{type('');min(0);max(0);choose(0);filter('all');submit('');}}>Mostrar todas</button></p>:<>
      <div className="learn-banner"><strong>{start+1}–{start+slice.length} de {list.length} preguntas</strong>
        <div className="k3-actions"><button className="k3-link" disabled={!page} onClick={()=>go(page-1)}>Anterior</button>
          <button className="k3-link" disabled={start+size>=list.length} onClick={()=>go(page+1)}>Siguiente</button></div></div>
      <div className="learn-grid">{questions.map((q,i)=><div className="k3-panel" key={q.id}>
        <header><small>Pregunta {q.number} · {q.originLabel}</small><button className="k3-link" onClick={()=>read(slice[i].topic)}>Tema {slice[i].topic} <BookOpen size={15}/></button></header>
        <h2>{q.text}</h2>
        <ol>{q.options.map(o=><li key={o.id}>{o.text}</li>)}</ol>
        <details><summary>Ver solución razonada</summary><strong>{q.correctAnswer?.toUpperCase()} · {q.options.find(o=>o.id===q.correctAnswer)?.text}</strong>
          <p>{q.explanation}</p><small>{q.studyLawReference}</small><Notebook uid={uid} item={exercise(q)}/></details>
      </div>)}</div>
    </>}
  </section>;
}
