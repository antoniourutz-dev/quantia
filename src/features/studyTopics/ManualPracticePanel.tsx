import { useEffect,useState } from 'react';
import { loadC1TopicQuestions } from '../../lib/c1TopicPractice';
import type { Question } from '../../types';
import type { StudyTopicSummary } from './types';
import type { TocEntry } from './markdown';
import { questionsForManualSection,type ManualPracticeSelection } from './manualPracticeBridge';
export default function ManualPracticePanel({topic,versionId,version,toc,activeHeading,userId,pending,onPractice}:{topic:StudyTopicSummary;versionId:string;version:string;toc:TocEntry[];activeHeading:string|null;userId:string;pending:boolean;onPractice:(selection:ManualPracticeSelection)=>void}){
 const [questions,setQuestions]=useState<Question[]|null>(null);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 const [selected,setSelected]=useState('');
 const [limit,setLimit]=useState(10);
 useEffect(()=>{
   let alive=true;setQuestions(null);setError(false);setSelected('');
   void loadC1TopicQuestions({id:topic.id,topic_number:topic.topicNumber,title:topic.title}).then(q=>{if(alive)setQuestions(q);},()=>{if(alive)setError(true);});
   return()=>{alive=false;};
 },[topic.id,topic.topicNumber,topic.title,versionId,userId,retry]);
 const sections=toc.map(t=>({...t,questions:questionsForManualSection(topic.topicNumber,version,t.id,questions??[])})).filter(t=>t.questions.length>0);
 const choice=sections.find(t=>t.id===selected)||sections.find(t=>t.id===activeHeading)||sections[0];
 return <section aria-label="Practicar un apartado del manual" className="mx-2 my-2 space-y-2 rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] p-3 sm:mx-5">
   <h2 className="text-sm font-black">Del manual a la práctica</h2>
   {error?<p role="alert" className="text-xs">No se han podido comprobar las preguntas. <button type="button" onClick={()=>setRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!questions?<p role="status" className="text-xs">Buscando preguntas relacionadas…</p>:!choice?<p className="text-xs">No hay apartados con vinculación comprobada en esta versión. Puedes utilizar el test del tema completo.</p>:<>
   <label className="block text-xs font-semibold">Apartado del manual<select value={choice.id} onChange={e=>setSelected(e.target.value)} className="mt-1 block w-full rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2 text-sm">{sections.map(s=><option key={s.id} value={s.id}>{s.text} · {s.questions.length} preguntas</option>)}</select></label>
   <div className="flex flex-wrap items-center gap-2"><label className="text-xs">Preguntas <select value={limit} onChange={e=>setLimit(Number(e.target.value))} className="rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2">{[5,10,15,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label><button type="button" disabled={pending} onClick={()=>onPractice({anchor:choice.id,title:choice.text,versionId,version,limit})} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Practicar apartado ({limit?Math.min(limit,choice.questions.length):choice.questions.length})</button></div>
   <p className="text-xs text-[color:var(--sr-muted)]">Solo preguntas con correspondencia comprobada. Al terminar, podrás volver al apartado.</p>
   </>}
 </section>;
}
