import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { orderTopicQuestions } from '../lib/challenge';
import { c1TopicLabel, loadC1Topics, type C1Topic } from '../lib/c1TopicPractice';
import type { Question, TopicPracticeContext } from '../types';

type Topic = C1Topic & { questions: Question[] };
type Props = { userId: string | null; randomize: boolean; onRandomizeChange: (value: boolean) => void; onStart: (questions: Question[], title: string, topic: TopicPracticeContext) => void };

export default function C1TopicPractice({userId,randomize,onRandomizeChange,onStart}:Props) {
  const [topics,setTopics]=useState<Topic[]|null>(null);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    setTopics(null);setError(false);
    void loadC1Topics().then(rows=>{if(active)setTopics(rows)},()=>{if(active)setError(true)});
    return ()=>{active=false};
  },[userId,retry]);
  if(error)return <div role="alert" className="text-sm text-rose-700">No se han podido cargar los temas. <button type="button" className="font-semibold underline" onClick={()=>setRetry(n=>n+1)}>Reintentar</button></div>;
  if(!topics)return <p role="status" className="text-sm text-slate-600">Cargando temas…</p>;
  const total=topics.reduce((sum,t)=>sum+t.questions.length,0);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <div><h3 className="font-bold text-slate-900">Test por temas</h3><p className="text-xs text-slate-600">{topics.length} temas · {total} preguntas disponibles</p></div>
      <label className="flex items-center gap-2 text-sm text-slate-700">Orden <select className="min-h-10 rounded-lg border border-slate-300 bg-white px-2" value={randomize?'random':'sequence'} onChange={e=>onRandomizeChange(e.target.value==='random')}><option value="sequence">En orden</option><option value="random">Aleatorio</option></select></label>
    </div>
    <ul className="grid gap-3 lg:grid-cols-2">{topics.map(t=>{
      const label=c1TopicLabel(t);
      return <li key={t.id}><button type="button" disabled={!t.questions.length} onClick={()=>onStart(orderTopicQuestions(t.questions,randomize),'Temas · '+label,{label,questions:t.questions,randomize})}
        className="group flex h-full w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60">
        <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900">{label}</span><span className="mt-2 block text-xs text-slate-600">{t.questions.length ? t.questions.length+' preguntas · Hacer test' : 'Sin preguntas disponibles'}</span></span>
        {t.questions.length>0 && <ChevronRight size={18} className="shrink-0 text-indigo-600" aria-hidden="true"/>}
      </button></li>
    })}</ul>
  </section>;
}
