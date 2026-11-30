import { useEffect,useId,useMemo,useRef,useState } from 'react';
import { ChevronDown, ClipboardList, X } from 'lucide-react';
import { loadC1TopicQuestions } from '../../lib/c1TopicPractice';
import { summarizeC1Concept,recommendC1Concept } from '../../lib/c1ConceptMastery';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import C1ConceptStatus from '../../components/C1ConceptStatus';
import type { Question } from '../../types';
import type { StudyTopicSummary } from './types';
import type { TocEntry } from './markdown';
import { questionsForManualSection,type ManualPracticeSelection } from './manualPracticeBridge';
export default function ManualPracticePanel({topic,versionId,version,toc,activeHeading,userId,pending,onPractice,manualRead}:{topic:StudyTopicSummary;versionId:string;version:string;toc:TocEntry[];activeHeading:string|null;userId:string;pending:boolean;onPractice:(selection:ManualPracticeSelection)=>void;manualRead:number}){
 const [questions,setQuestions]=useState<Question[]|null>(null);
 const [activity,setActivity]=useState<ScoredActivity[]|null>(null);
 const [error,setError]=useState(false);
 const [historyError,setHistoryError]=useState(false);
 const [retry,setRetry]=useState(0);
 const [selected,setSelected]=useState('');
 const [limit,setLimit]=useState(10);
 const [expanded,setExpanded]=useState(false);
 const [open,setOpen]=useState(false);
 const rootRef=useRef<HTMLElement>(null);
 const toggleRef=useRef<HTMLButtonElement>(null);
 const panelId=useId();
 useEffect(()=>{setOpen(false);setExpanded(false);},[topic.id,versionId,userId]);
 useEffect(()=>{
   if(!open)return;
   const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!rootRef.current?.contains(event.target))setOpen(false);};
   window.addEventListener('pointerdown',outside);
   return()=>window.removeEventListener('pointerdown',outside);
 },[open]);
 useEffect(()=>{
   let alive=true;setQuestions(null);setError(false);setSelected('');setActivity(null);setHistoryError(false);
   void loadC1TopicQuestions({id:topic.id,topic_number:topic.topicNumber,title:topic.title}).then(q=>{if(alive)setQuestions(q);},()=>{if(alive)setError(true);});
   void import('../../lib/c1TrainingProgressApi').then(api=>api.loadC1ConceptActivity(userId)).then(rows=>{if(alive)setActivity(rows);},()=>{if(alive)setHistoryError(true);});
   return()=>{alive=false;};
 },[topic.id,topic.topicNumber,topic.title,versionId,userId,retry]);
 const sections=useMemo(()=>toc.map(t=>({...t,questions:questionsForManualSection(topic.topicNumber,version,t.id,questions??[])})).filter(t=>t.questions.length>0),[toc,topic.topicNumber,version,questions]);
 const assessed=useMemo(()=>{const now=Date.now();return activity?sections.map(s=>({...s,mastery:summarizeC1Concept(s.questions,activity,now)})):[];},[sections,activity]);
 const recommended=recommendC1Concept(assessed);
 const choice=sections.find(t=>t.id===selected)||sections.find(t=>t.id===activeHeading);
 const close=()=>{setOpen(false);toggleRef.current?.focus();};
 const mastery=assessed.find(s=>s.id===choice?.id)?.mastery;
 const linked=new Set(sections.flatMap(s=>s.questions.map(q=>q.id))).size;
 const launch=(mode:'all'|'ready')=>{if(choice&&!pending){setOpen(false);onPractice({anchor:choice.id,title:choice.text,versionId,version,limit,mode});}};
 const count=choice?limit?Math.min(limit,mastery?.ready||choice.questions.length):mastery?.ready||choice.questions.length:0;
 const read=Math.round(100*Math.max(0,Math.min(1,manualRead)));
 return <section ref={rootRef} aria-label="Practicar un apartado del manual" data-testid="manual-practice-compact" className="relative mx-2 my-1 sm:mx-5" onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}}>
   <div className="flex min-h-10 items-center gap-2 rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] px-2 py-1">
     <ClipboardList size={16} aria-hidden="true" className="shrink-0 text-[color:var(--sr-accent)]"/>
     <div className="min-w-0 flex-1">
       <span className="block truncate text-xs font-bold" title={choice?.text??'Practica lo estudiado'}>{choice?choice.text:'Practica lo estudiado'}</span>
       <span className="block truncate text-[11px] text-[color:var(--sr-muted)]">{error?'Preguntas no disponibles':!questions?'Cargando preguntas…':choice?mastery?mastery.mastered+'/'+mastery.total+' consolidadas':choice.questions.length+' preguntas':sections.length?'Elige un apartado':'Sin preguntas vinculadas'}</span>
     </div>
     {choice&&<button type="button" disabled={pending} aria-label={'Practicar '+choice.text+' ('+count+' preguntas)'} onClick={()=>launch(mastery?.ready?'ready':'all')} className="min-h-9 shrink-0 rounded-lg bg-indigo-600 px-2.5 text-xs font-bold text-white disabled:opacity-50">{pending?'Preparando…':'Practicar ('+count+')'}</button>}
     <button ref={toggleRef} type="button" aria-expanded={open} aria-controls={panelId} aria-label="Opciones de práctica del manual" onClick={()=>setOpen(value=>!value)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-[color:var(--sr-border)] px-2 text-xs font-bold hover:bg-[color:var(--sr-bg)]"><span className="hidden sm:inline">{choice?'Opciones':'Apartados'}</span><ChevronDown size={16} aria-hidden="true" className={open?'rotate-180':''}/></button>
   </div>
   {open&&<div id={panelId} data-testid="manual-practice-popover" className="absolute right-0 top-full z-30 mt-1 w-full max-w-md max-h-[min(55dvh,28rem)] overflow-y-auto overscroll-contain rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-3 shadow-xl">
     <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-black">Practica lo estudiado</h2><button type="button" aria-label="Cerrar opciones de práctica" onClick={close} className="rounded-lg p-2 hover:bg-[color:var(--sr-surface)]"><X size={17}/></button></div>
     <div className="space-y-3">
     <p className="text-xs text-[color:var(--sr-muted)]">Manual leído: {read}%</p>
     {error?<p role="alert" className="text-xs">No se han podido comprobar las preguntas. <button type="button" onClick={()=>setRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!questions?<p role="status" className="text-xs">Buscando preguntas relacionadas…</p>:!sections.length?<p className="text-xs">No hay apartados vinculados. Puedes realizar el test del tema completo.</p>:<>
       <label className="block text-xs font-semibold">Apartado del manual<select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-1 block w-full rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2 text-sm"><option value="">Seguir el apartado en lectura</option>{sections.map(s=><option key={s.id} value={s.id}>{s.text} · {s.questions.length} preguntas</option>)}</select></label>
       {!choice&&<p className="text-xs">Elige un apartado con preguntas vinculadas.</p>}
       {historyError?<p role="alert" className="text-xs">Progreso no disponible. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Reintentar</button></p>:mastery?<C1ConceptStatus mastery={mastery}/>:null}
       {choice&&<div className="flex flex-wrap items-center gap-2"><label className="text-xs">Preguntas <select value={limit} onChange={e=>setLimit(Number(e.target.value))} className="rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2">{[5,10,15,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label><button type="button" disabled={pending} onClick={()=>launch(mastery?.ready?'ready':'all')} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Practicar ({count})</button>{mastery?.ready? <button type="button" disabled={pending} onClick={()=>launch('all')} className="rounded-lg border border-[color:var(--sr-border)] px-3 py-2 text-xs font-bold">Sin filtro</button>:null}</div>}
       {mastery&&!mastery.ready&&<p className="text-xs">No hay repaso pendiente listo ahora. Puedes practicar sin filtro.</p>}
       <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)} className="text-xs font-bold underline">{expanded?'Ocultar mapa de conceptos':'Ver mapa de conceptos'}</button>
       {expanded&&<div className="space-y-2">
         {recommended&&<button type="button" onClick={()=>setSelected(recommended.id)} className="w-full rounded-lg border border-indigo-300 p-2 text-left text-xs font-bold">Prioridad: {recommended.text}</button>}
         {sections.map(s=>{const row=assessed.find(a=>a.id===s.id);return <button type="button" key={s.id} onClick={()=>setSelected(s.id)} className="block w-full space-y-1 rounded-lg border border-[color:var(--sr-border)] p-2 text-left text-xs"><span className="font-semibold">{s.text}</span>{row?<C1ConceptStatus mastery={row.mastery} compact/>:<span>{s.questions.length} preguntas vinculadas</span>}</button>;})}
         <p className="text-xs">{linked} de {new Set(questions.map(q=>q.id)).size} preguntas vinculadas. Los apartados pueden compartir preguntas.</p>
         <p className="text-xs text-[color:var(--sr-muted)]">Consolidación: dos aciertos separados en el tiempo. No mide dominio jurídico completo.</p>
       </div>}
     </>}
     </div>
   </div>}
 </section>;
}
