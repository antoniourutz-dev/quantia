import { useEffect,useId,useMemo,useRef,useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { loadC1TopicQuestions as LoadQuestions } from '../../lib/c1TopicPractice';
import { summarizeC1Concept,recommendC1Concept } from '../../lib/c1ConceptMastery';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import C1ConceptStatus from '../../components/C1ConceptStatus';
import type { Question } from '../../types';
import type { StudyTopicSummary } from './types';
import type { TocEntry } from './markdown';
import type { ManualPracticeSelection } from './manualPracticeBridge';
import { groupC1TopicStudySections } from '../../lib/c1TopicSections';
// Both readers render the same controls. Each supplies its own authorised catalogue.
export function manualPanel(loadC1TopicQuestions:typeof LoadQuestions,loadActivity:(uid:string)=>Promise<ScoredActivity[]>){
 return function ManualPracticePanel({topic,versionId,version,toc,activeHeading,userId,pending,onPractice,manualRead}:{topic:StudyTopicSummary;versionId:string;version:string;toc:TocEntry[];activeHeading:string|null;userId:string;pending:boolean;onPractice:(selection:ManualPracticeSelection)=>void;manualRead:number}){
 const [questions,setQuestions]=useState<Question[]|null>(null);
 const [activity,setActivity]=useState<ScoredActivity[]|null>(null);
 const [error,setError]=useState(false);
 const [historyError,setHistoryError]=useState(false);
 const [retry,setRetry]=useState(0);
 const [selected,setSelected]=useState('');
 const [limit,setLimit]=useState(10);
 const [expanded,setExpanded]=useState(false);
 const [open,setOpen]=useState(false);
 const rootRef=useRef<HTMLSpanElement>(null);
 const popupRef=useRef<HTMLDivElement>(null);
 const toggleRef=useRef<HTMLButtonElement>(null);
 const panelId=useId();
 useEffect(()=>{setOpen(false);setExpanded(false);},[topic.id,versionId,userId]);
 useEffect(()=>{
   if(!open)return;
   const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!rootRef.current?.contains(event.target)&&!popupRef.current?.contains(event.target))setOpen(false);};
   window.addEventListener('pointerdown',outside);
   return()=>window.removeEventListener('pointerdown',outside);
 },[open]);
 useEffect(()=>{
   if(!open)return;
   let alive=true;setQuestions(null);setError(false);setSelected('');setActivity(null);setHistoryError(false);
   void loadC1TopicQuestions({id:topic.id,topic_number:topic.topicNumber,title:topic.title}).then(q=>{if(alive)setQuestions(q);},()=>{if(alive)setError(true);});
   void loadActivity(userId).then(rows=>{if(alive)setActivity(rows);},()=>{if(alive)setHistoryError(true);});
   return()=>{alive=false;};
 },[topic.id,topic.topicNumber,topic.title,versionId,userId,retry,open]);
 const sections=useMemo(()=>groupC1TopicStudySections(topic.topicNumber,questions??[]).flatMap(g=>g.manualVersion===version&&g.manualAnchor&&g.id!=='unclassified'?[{id:g.id,text:g.title,anchor:g.manualAnchor,questions:g.questions}]:[]),[topic.topicNumber,version,questions]);
 const heading=toc.find(t=>t.id===activeHeading);
 const sectionCode=heading?.id.match(/-E(\d+)-/)?.[1];
 const activeGroup=sections.find(s=>s.anchor===activeHeading)|| (sectionCode?sections.find(s=>s.id==='E'+sectionCode):undefined);
 const assessed=useMemo(()=>{const now=Date.now();return activity?sections.map(s=>({...s,mastery:summarizeC1Concept(s.questions,activity,now)})):[];},[sections,activity]);
 const recommended=recommendC1Concept(assessed);
 const choice=sections.find(t=>t.id===selected)||activeGroup;
 const close=()=>{setOpen(false);toggleRef.current?.focus();};
 const mastery=assessed.find(s=>s.id===choice?.id)?.mastery;
 const linked=new Set(sections.flatMap(s=>s.questions.map(q=>q.id))).size;
 const launch=(mode:'all'|'ready')=>{if(choice&&!pending){setOpen(false);onPractice({anchor:choice.anchor,title:choice.text,versionId,version,limit,mode,groupId:choice.id});}};
 const count=choice?limit?Math.min(limit,choice.questions.length):choice.questions.length:0;
 const readyCount=mastery?limit?Math.min(limit,mastery.ready):mastery.ready:0;
 const read=Math.round(100*Math.max(0,Math.min(1,manualRead)));
 const host=rootRef.current?.closest('[data-manual-practice-host]');
 const popup=open?<div ref={popupRef} id={panelId} data-testid="manual-practice-popover" className="absolute right-2 top-full z-30 mt-1 w-[calc(100%-1rem)] max-w-md max-h-[min(60dvh,28rem)] overflow-y-auto overscroll-contain rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-3 shadow-xl sm:right-5" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}}>
     <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-black">Practica lo estudiado</h2><button type="button" aria-label="Cerrar opciones de práctica" onClick={close} className="rounded-lg p-2 hover:bg-[color:var(--sr-surface)]"><X size={17}/></button></div>
     <div className="space-y-3">
     <p className="text-xs text-[color:var(--sr-muted)]">Manual leído: {read}%</p>
     {error?<p role="alert" className="text-xs">No se han podido comprobar las preguntas. <button type="button" onClick={()=>setRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!questions?<p role="status" className="text-xs">Buscando preguntas relacionadas…</p>:!sections.length?<p className="text-xs">No hay apartados vinculados. Puedes realizar el test del tema completo.</p>:<>
       <label className="block text-xs font-semibold">Apartado del manual<select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-1 block w-full rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2 text-sm"><option value="">Seguir el apartado en lectura</option>{sections.map(s=><option key={s.id} value={s.id}>{s.text} · {s.questions.length} preguntas</option>)}</select></label>
       {choice?<p className="text-sm font-semibold">{choice.text}</p>:<p className="text-xs">Elige un apartado con preguntas vinculadas.</p>}
       {historyError?<p role="alert" className="text-xs">Progreso no disponible. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Reintentar</button></p>:mastery?<C1ConceptStatus mastery={mastery}/>:null}
       {choice&&<div className="flex flex-wrap items-center gap-2"><label className="text-xs">Preguntas <select value={limit} onChange={e=>setLimit(Number(e.target.value))} className="rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2">{[5,10,15,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label><button type="button" disabled={pending} onClick={()=>launch('all')} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Practicar ({count})</button>{mastery?.ready? <button type="button" disabled={pending} onClick={()=>launch('ready')} className="rounded-lg border border-[color:var(--sr-border)] px-3 py-2 text-xs font-bold">Reforzar ({readyCount})</button>:null}</div>}
       {mastery&&!mastery.ready&&<p className="text-xs">No hay repaso pendiente listo ahora. Puedes practicar el apartado completo.</p>}
       <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)} className="text-xs font-bold underline">{expanded?'Ocultar mapa de conceptos':'Ver mapa de conceptos'}</button>
       {expanded&&<div className="space-y-2">
         {recommended&&<button type="button" onClick={()=>setSelected(recommended.id)} className="w-full rounded-lg border border-indigo-300 p-2 text-left text-xs font-bold">Prioridad: {recommended.text}</button>}
         {sections.map(s=>{const row=assessed.find(a=>a.id===s.id);return <button type="button" key={s.id} onClick={()=>setSelected(s.id)} className="block w-full space-y-1 rounded-lg border border-[color:var(--sr-border)] p-2 text-left text-xs"><span className="font-semibold">{s.text}</span>{row?<C1ConceptStatus mastery={row.mastery} compact/>:<span>{s.questions.length} preguntas vinculadas</span>}</button>;})}
         <p className="text-xs">{linked} de {new Set(questions.map(q=>q.id)).size} preguntas vinculadas. Los apartados coinciden con el selector de test.</p>
         <p className="text-xs text-[color:var(--sr-muted)]">Consolidación: dos aciertos separados en el tiempo. No mide dominio jurídico completo.</p>
       </div>}
     </>}
     </div>
   </div>:null;
 return <span ref={rootRef} className="inline-flex shrink-0 items-center" onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}}>
   <button ref={toggleRef} type="button" data-testid="manual-practice-tab" aria-expanded={open} aria-controls={open?panelId:undefined} onClick={()=>setOpen(value=>!value)} className={'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12.5px] font-bold transition-colors sm:px-3.5 sm:text-[13px] '+(open?'border-[color:var(--sr-accent)] text-[color:var(--sr-accent)]':'border-[color:var(--sr-border)] text-[color:var(--sr-muted)] hover:text-[color:var(--sr-text)]')}>Practicar <ChevronDown size={12} aria-hidden="true" className={open?'rotate-180':''}/></button>
   {popup&&(host?createPortal(popup,host):popup)}
 </span>;
}
}
