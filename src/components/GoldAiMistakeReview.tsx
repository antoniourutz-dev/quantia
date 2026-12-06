import {useState} from 'react';
import {Brain} from 'lucide-react';
import GoldAiTutorPanel from './GoldAiTutorPanel';
import type {Question} from '../types';
import {useGoldAiPermission} from '../hooks/useGoldAiPermission';

export type GoldAiMistake={question:Question;index:number;selected:string};
type Props={userId:string;sessionId:string;mistakes:GoldAiMistake[];syncing:boolean};

// Independent of GOLD journey state. One selected mistake, one free probe;
// no pre-generation and no rendering for students without an explicit grant.
export default function GoldAiMistakeReview({userId,sessionId,mistakes,syncing}:Props){
  const allowed=useGoldAiPermission(userId,mistakes.length>0);
  const [choice,setChoice]=useState('');
  const item=mistakes.find(m=>m.question.id===choice)??mistakes[0];
  if(!allowed||!item)return null;
  const q=item.question;
  return <section aria-label="GOLD AI · Entiende tus errores" className="rounded-2xl border border-indigo-200 bg-white p-4 sm:p-5 space-y-3 shadow-sm">
    <h2 className="flex items-center gap-2 font-black text-indigo-900"><Brain size={21} aria-hidden="true"/> GOLD AI · Entiende tus errores</h2>
    <p className="text-sm text-slate-600">Pide un ejemplo de la vida cotidiana para entender por qué has fallado. Tú decides cuándo consultar al tutor.</p>
    {mistakes.length>1&&<label className="flex flex-col gap-1 text-xs font-bold text-slate-700">Elige un error
      <select className="rounded-xl border border-slate-200 bg-white p-2 text-sm" value={q.id} onChange={e=>setChoice(e.target.value)}>
        {mistakes.map(m=><option key={m.question.id} value={m.question.id}>Pregunta {m.index+1} · {m.question.text.slice(0,95)}</option>)}
      </select>
    </label>}
    <div className="rounded-xl bg-slate-50 p-3 text-sm space-y-1">
      <p className="font-semibold">{q.text}</p>
      <p className="text-rose-700">Tu respuesta: {item.selected.toUpperCase()}. {q.options.find(o=>o.id===item.selected)?.text}</p>
      <p className="text-emerald-800">Correcta: {q.correctAnswer?.toUpperCase()}. {q.options.find(o=>o.id===q.correctAnswer)?.text}</p>
      <details className="pt-1"><summary className="cursor-pointer font-semibold text-slate-700">Ver explicación auditada</summary><p className="whitespace-pre-wrap pt-2">{q.explanation}</p></details>
    </div>
    {syncing?<p role="status" className="text-sm text-slate-600">Guardando tus respuestas para habilitar la explicación práctica…</p>:
      <GoldAiTutorPanel key={userId+':'+sessionId+':'+q.id} userId={userId} sessionId={sessionId} questionId={q.id} showStatus/>}
  </section>;
}
