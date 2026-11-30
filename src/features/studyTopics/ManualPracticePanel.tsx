import { useEffect,useMemo,useState } from 'react';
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
 useEffect(()=>{
   let alive=true;setQuestions(null);setError(false);setSelected('');setActivity(null);setHistoryError(false);
   void loadC1TopicQuestions({id:topic.id,topic_number:topic.topicNumber,title:topic.title}).then(q=>{if(alive)setQuestions(q);},()=>{if(alive)setError(true);});
   void import('../../lib/c1TrainingProgressApi').then(api=>api.loadC1ConceptActivity(userId)).then(rows=>{if(alive)setActivity(rows);},()=>{if(alive)setHistoryError(true);});
   return()=>{alive=false;};
 },[topic.id,topic.topicNumber,topic.title,versionId,userId,retry]);
 const sections=useMemo(()=>toc.map(t=>({...t,questions:questionsForManualSection(topic.topicNumber,version,t.id,questions??[])})).filter(t=>t.questions.length>0),[toc,topic.topicNumber,version,questions]);
 const assessed=useMemo(()=>{const now=Date.now();return activity?sections.map(s=>({...s,mastery:summarizeC1Concept(s.questions,activity,now)})):[];},[sections,activity]);
 const recommended=recommendC1Concept(assessed);
 const choice=sections.find(t=>t.id===selected)||sections.find(t=>t.id===activeHeading)||sections[0];
 const mastery=assessed.find(s=>s.id===choice?.id)?.mastery;
 const linked=new Set(sections.flatMap(s=>s.questions.map(q=>q.id))).size;
 const launch=(mode:'all'|'ready')=>{if(choice)onPractice({anchor:choice.id,title:choice.text,versionId,version,limit,mode});};
 return <section aria-label="Practicar un apartado del manual" className="mx-2 my-2 space-y-2 rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] p-3 sm:mx-5">
   <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-black">Del manual a la práctica</h2><span className="text-xs text-[color:var(--sr-muted)]">Lectura del manual completo: {Math.round(100*Math.max(0,Math.min(1,manualRead)))}%</span></div>
   {error?<p role="alert" className="text-xs">No se han podido comprobar las preguntas. <button type="button" onClick={()=>setRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!questions?<p role="status" className="text-xs">Buscando preguntas relacionadas…</p>:!choice?<p className="text-xs">No hay apartados con vinculación comprobada en esta versión. Puedes utilizar el test del tema completo.</p>:<>
   <label className="block text-xs font-semibold">Apartado del manual<select value={choice.id} onChange={e=>setSelected(e.target.value)} className="mt-1 block w-full rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2 text-sm">{sections.map(s=><option key={s.id} value={s.id}>{s.text} · {s.questions.length} preguntas</option>)}</select></label>
   {historyError?<p role="alert" className="text-xs">Progreso no disponible. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Reintentar</button></p>:mastery?<C1ConceptStatus mastery={mastery}/>:<p role="status" className="text-xs">Consultando tu dominio…</p>}
   <div className="flex flex-wrap items-center gap-2"><label className="text-xs">Preguntas <select value={limit} onChange={e=>setLimit(Number(e.target.value))} className="rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2">{[5,10,15,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label><button type="button" disabled={pending||!mastery?.ready} onClick={()=>launch('ready')} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Reforzar y consolidar{mastery?' ('+(limit?Math.min(limit,mastery.ready):mastery.ready)+')':''}</button><button type="button" disabled={pending} onClick={()=>launch('all')} className="rounded-lg border border-indigo-300 px-3 py-2 text-sm font-bold">Practicar apartado ({limit?Math.min(limit,choice.questions.length):choice.questions.length})</button></div>
   {mastery&&!mastery.ready&&<p className="text-xs">No hay preguntas pendientes listas para trabajar ahora. Puedes practicar voluntariamente el apartado completo.</p>}
   <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)} className="text-xs font-bold underline">{expanded?'Ocultar mapa de conceptos':'Ver mapa de conceptos'}</button>
   {expanded&&<div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border border-[color:var(--sr-border)] p-2">
     {recommended&&<button type="button" onClick={()=>setSelected(recommended.id)} className="w-full rounded-lg border border-indigo-300 p-2 text-left text-xs font-bold">Prioridad: {recommended.text}</button>}
     {sections.map(s=>{const row=assessed.find(a=>a.id===s.id);return <button type="button" key={s.id} onClick={()=>setSelected(s.id)} className="block w-full space-y-1 rounded-lg border border-[color:var(--sr-border)] p-2 text-left text-xs"><span className="font-semibold">{s.text}</span>{row?<C1ConceptStatus mastery={row.mastery} compact/>:<span>{s.questions.length} preguntas vinculadas</span>}</button>;})}
     <p className="text-xs">{linked} de {new Set(questions.map(q=>q.id)).size} preguntas del tema vinculadas a estos apartados. Una pregunta puede apoyar varios conceptos; no se suman los porcentajes.</p>
   </div>}
   <p className="text-xs text-[color:var(--sr-muted)]">El dominio usa el mismo criterio de dos aciertos separados del Desafío. No equivale a dominio jurídico completo ni a lectura del apartado.</p>
   </>}
 </section>;
}
