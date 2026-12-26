import { useState,useRef,useEffect } from 'react';
import { ArrowRight,Highlighter,NotebookPen } from 'lucide-react';
import { savedQuestionNotes,type OlderNotes } from './access';
import { scope } from './progress';
import type { Block,Exercise } from './Session';
import type { Context } from '../kuantia3/record';
import MarkdownBody from '../studyTopics/MarkdownBody';

const tones={key:'Concepto',time:'Plazo',exception:'Excepción',doubt:'Duda'};
type Segment={start:number;end:number;color:keyof typeof tones;line:number};
type Memo={note:string;check:boolean;marks:Segment[];stamp:number};
type Book=Record<string,Memo>;
const key=(uid:string)=>'kuantia.lab.notebook.'+scope(uid);
function notes(uid:string):Book{
  try{
    const rows:Book=JSON.parse(localStorage.getItem(key(uid))??'{}');
    return Object.fromEntries(Object.entries(rows).filter(([,v])=>v&&typeof v.note==='string'&&Array.isArray(v.marks)&&v.marks.every(m=>m&&
      Number.isInteger(m.start)&&m.start>=0&&Number.isInteger(m.end)&&m.end>m.start&&Object.prototype.hasOwnProperty.call(tones,m.color))));
  }catch{return {};}
}

export function Notebook({uid,item}:{uid:string;item:Exercise}){
  const [data,set]=useState<Memo>(()=>notes(uid)[item.id]??{note:'',check:false,marks:[],stamp:0});
  const [open,toggle]=useState(false);
  const [msg,tell]=useState('');
  const panel=useRef<HTMLDivElement>(null);
  const [selected,select]=useState<Omit<Segment,'color'>|null>(null);
  const parts=[item.text,...item.options.map(String),item.reason];
  function save(patch:Partial<Memo>){
    const value={...data,...patch,stamp:Date.now()};
    set(value);
    const book=notes(uid);
    if(value.note.trim()||value.check||value.marks.length)book[item.id]=value;
    else delete book[item.id];
    try{localStorage.setItem(key(uid),JSON.stringify(book));tell('Guardado en este navegador');}
    catch{tell('No se pudo guardar. Comprueba el espacio disponible.');}
  }
  function capture(){
    const selection=window.getSelection();
    if(!selection?.rangeCount||selection.isCollapsed)return;
    const r=selection.getRangeAt(0);
    const line=Array.from(panel.current?.querySelectorAll('[data-line]')??[]).findIndex(p=>p.contains(r.commonAncestorContainer));
    if(line===-1)return;
    const before=r.cloneRange();
    before.selectNodeContents(panel.current!.querySelectorAll('[data-line]')[line]);
    before.setEnd(r.startContainer,r.startOffset);
    const start=before.toString().length;
    select({line:item.lineOrder?.[line]??line,start,end:start+r.toString().length});
  }
  const lines=parts.map((part,line)=>{
    let at=0;
    const spans=data.marks.filter(m=>m.line===(item.lineOrder?.[line]??line)&&m.end<=part.length).sort((a,b)=>a.start-b.start).map(m=>{
      const text=part.slice(at,m.start);
      at=m.end;
      return <span key={m.start}>{text}<mark data-color={m.color} title={tones[m.color]}>{part.slice(m.start,m.end)}</mark></span>;
    });
    return <p key={line}>{line>0&&line<=item.options.length&&<b>{'ABCD'[line-1]} · </b>}<span data-line={line}>{spans}{part.slice(at)}</span></p>;
  });
  return <div className="lab-notebook">
    <button className="k3-link" aria-expanded={open} onClick={()=>toggle(!open)}><NotebookPen size={16}/>
      {open?'Cerrar anotación':data.note||data.marks.length||data.check?'Ver mis anotaciones':'Anotar y subrayar'}</button>
    {open&&<div>
      <label>¿Qué regla te permitirá acertar la próxima vez?
        <textarea maxLength={2400} rows={3} value={data.note} onChange={e=>save({note:e.target.value})}/></label>
      <label className="ft-check"><input type="checkbox" checked={data.check} onChange={e=>save({check:e.target.checked})}/> Revisar posible errata</label>
      <small>Marca privada. Puedes revisar y copiar tu observación desde Mis marcas.</small>
      <div className="lab-extract" ref={panel} onPointerUp={capture} onKeyUp={capture} onTouchEnd={capture}>
        <small>Selecciona texto de una línea y elige qué significa.</small>{lines}
      </div>
      <div className="lab-options">{(Object.keys(tones) as Segment['color'][]).map(color=><button key={color} data-color={color}
        onClick={()=>{
          if(!selected){tell('Selecciona antes el texto de una línea.');return;}
          save({marks:[...data.marks.filter(m=>m.line!==selected.line||m.end<=selected.start||m.start>=selected.end),{...selected,color}]});
          select(null);window.getSelection()?.removeAllRanges();
        }}><Highlighter size={14}/>{tones[color]}</button>)}
        {!!data.marks.length&&<button className="k3-link" onClick={()=>save({marks:data.marks.slice(0,-1)})}>Deshacer subrayado</button>}</div>
      <small role="status">{msg}</small>
    </div>}
  </div>;
}

export function QuestionMarks({uid,ctx,open,history,older,loaded}:{history:boolean;older:OlderNotes|null;loaded:(value:OlderNotes)=>void;uid:string;ctx:Context;open:(id:string)=>void}){
  const [query,filter]=useState('');
  const [pending,wait]=useState(false);
  const [error,warn]=useState(false);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const [issues,only]=useState(false);
  const titles=new Map(ctx.questions.map(q=>[q.id,(q.category??'')+' · Pregunta '+q.number]));
  for(const c of ctx.cases)c.questionIds.forEach((id,i)=>titles.set(id,'Caso '+c.case.case_number+' · Pregunta '+(i+1)));
  const entries=Object.entries(notes(uid)).filter(([id])=>titles.has(id)).sort(([,a],[,b])=>b.stamp-a.stamp);
  const rows=entries.filter(([id,v])=>(!issues||v.check)&&[titles.get(id),v.note,...v.marks.map(m=>tones[m.color])].join(' ').toLowerCase().includes(query.toLowerCase()));
  return <section className="k3-panel lab-question-marks">
    <header><h2>Cuaderno de preguntas · {entries.length}</h2>
      {history&&!older&&<button className="k3-link" disabled={pending} onClick={async()=>{
        const source=new AbortController();controller.current=source;
        warn(false);wait(true);
        try{
          const notes=await savedQuestionNotes(uid,[...titles.keys()],source.signal);
          if(!source.signal.aborted)loaded(notes);
        }catch{if(!source.signal.aborted)warn(true);}
        finally{wait(false);}
      }}>{pending?'Consultando…':'Consultar anotaciones de mi cuenta'}</button>}</header>
    {error&&<p role="alert">No se pudieron consultar tus anotaciones. Vuelve a intentarlo.</p>}
    {history&&older&&<div>
      <h3>De tu cuenta · {older.size}</h3>
      <p>Se consultan en modo lectura. Tus anotaciones locales se mantienen aparte.</p>
      {[...older].filter(([id,v])=>[titles.get(id),v.note].join(' ').toLowerCase().includes(query.toLowerCase())).map(([id,v])=>
        <button key={id} className="k3-row" onClick={()=>open(id)}><NotebookPen size={18}/><span><b>{titles.get(id)}</b>
          <small>{v.note||'Subrayado en tu cuenta'}</small></span><ArrowRight size={16}/></button>)}
      <h3>En este navegador</h3>
    </div>}
    {!entries.length&&!older?.size?<p>Desde el banco o una corrección, guarda la regla que te faltó o subraya un plazo, una excepción o una duda.</p>:<>
      <div className="lab-options"><input type="search" aria-label="Buscar anotaciones" placeholder="Regla, tema o número" value={query} onChange={e=>filter(e.target.value)}/>
        <button className="k3-secondary" aria-pressed={issues} onClick={()=>only(!issues)}>Posibles erratas</button></div>
      {rows.map(([id,v])=><button key={id} className="k3-row" onClick={()=>open(id)}><NotebookPen size={18}/><span><b>{titles.get(id)}</b>
        <small>{v.check?'Revisar · ':''}{v.note||v.marks.map(m=>tones[m.color]).join(' · ')}</small></span><ArrowRight size={16}/></button>)}
      {!!entries.length&&!rows.length&&<p>No hay anotaciones con estos filtros.</p>}
    </>}
  </section>;
}

export const bookmark=(uid:string)=>'kuantia.lab.study.'+scope(uid);
export type Course={ids:string[];cases:string[];index:number};
export function lastStudy(uid:string):Course|null{
  try{
    const v=JSON.parse(localStorage.getItem(bookmark(uid))??'null');
    return v&&Array.isArray(v.ids)&&Array.isArray(v.cases)&&Number.isSafeInteger(v.index)&&v.index>=0?v:null;
  }catch{return null;}
}

export function StudyBlock({block,uid,back,test,older}:{older:OlderNotes|null;block:Block;uid:string;back:()=>void;test:()=>void}){
  const [i,move]=useState(block.cursor??0);
  const [failed,warn]=useState(false);
  const item=block.items[i];
  const note=older?.get(item.id);
  const part=block.parts?.find(p=>i>=p.start&&i<p.end);
  useEffect(()=>{
    window.scrollTo(0,0);
    const course:Course={ids:block.items.slice(0,block.caseStart??block.items.length).map(x=>x.id),cases:block.parts?.map(p=>p.id)??[],index:i};
    try{localStorage.setItem(bookmark(uid),JSON.stringify(course));}catch{warn(true);}
  },[uid,block,i]);
  return <section className="k3-stack lab-study">
    <header className="lab-options"><button className="k3-link" aria-label="Volver" onClick={back}>← Volver</button>
      <b>Estudio sin puntuar · {i+1} de {block.items.length}</b>
      <button className="k3-secondary" onClick={test}>Practicar este bloque <ArrowRight size={16}/></button></header>
    {failed&&<p role="alert">No se pudo guardar la posición.</p>}
    <div className="lab-study-grid">
      {part&&<article className="k3-panel lab-text"><h2>{part.title}</h2><MarkdownBody focused body={part.statement}/><small>{part.source}</small></article>}
      <article className="k3-panel k3-stack" key={item.id}>
        <small>{item.topic??part?.title} · Pregunta {item.number??i+1}</small>
        <h2>{item.text}</h2>
        <ol type="A">{item.options.map((o,j)=><li key={j}>{String(o)}</li>)}</ol>
        <details className="lab-caption"><summary>Ver solución razonada</summary>
          <b>{'ABCD'[item.key!]} · {String(item.options[item.key!])}</b>
          <div className="lab-text"><MarkdownBody focused body={item.reason}/></div>
          <small>{item.law}</small>
          {note&&<div className="lab-signal">
            <b>En tu cuenta</b>
            <p>{note.note}</p>
            {note.marks.map(({line,start,end},i)=>{
              const text=[item.text,...item.options.map(String),item.reason][line]??'';
              return end<=text.length?<p key={i}><mark>{text.slice(start,end)}</mark></p>:null;
            })}
          </div>}
          <Notebook uid={uid} item={item}/>
        </details>
        <div className="lab-options">
          <button className="k3-secondary" disabled={!i} onClick={()=>move(i-1)}>Anterior</button>
          <label>Ir a <select value={i} onChange={e=>move(Number(e.target.value))}>{block.items.map((q,j)=><option key={q.id} value={j}>{j+1}</option>)}</select></label>
          {i+1===block.items.length?<button className="k3-primary" onClick={back}>Terminar lectura</button>:
            <button className="k3-primary" onClick={()=>move(i+1)}>Siguiente <ArrowRight size={16}/></button>}
        </div>
      </article>
    </div>
  </section>;
}

export function Hint({uid,item,account,note,marks,used}:{uid:string;item:Exercise;account:OlderNotes|null;note:boolean;marks:boolean;used:()=>void}){
  const [saved]=useState(()=>notes(uid)[item.id]);
  const [shown,open]=useState(false);
  const old=account?.get(item.id);
  const messages=note?[saved?.note,old?.note].filter(Boolean):[];
  const lines=[item.text,...item.options.map(String),item.reason];
  const ranges=marks?[...saved?.marks??[],...old?.marks??[]].flatMap(m=>{
    const i=item.lineOrder?.indexOf(m.line)??m.line;
    return lines[i]?.length>=m.end?[lines[i].slice(m.start,m.end)]:[];
  }):[];
  if(!messages.length&&!ranges.length)return null;
  return <div>
    <button className="k3-link" aria-expanded={shown} onClick={()=>{open(!shown);used();}}>Mis pistas · Requiere repaso</button>
    {shown&&<div className="lab-signal">
      {messages.map((s,i)=><p key={i}>{s}</p>)}
      {ranges.map((s,i)=><p key={i}><mark>{s}</mark></p>)}
    </div>}
  </div>;
}
