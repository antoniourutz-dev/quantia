import {useState} from 'react';
import {Brain} from 'lucide-react';
import GoldAiTutorPanel from './GoldAiTutorPanel';
import QuestionExplanation from './QuestionExplanation';
import type {AnswerPresentationSnapshot,Question} from '../types';
import { hasRecordedSource, presentSessionOptions } from '../lib/answerPresentation';
import {useGoldAiPermission} from '../hooks/useGoldAiPermission';

export type GoldAiMistake={question:Question;index:number;selected:string};
type Props={userId:string;sessionId:string;mistakes:GoldAiMistake[];syncing:boolean;answerOrderSeed?:string;answerPresentation?:AnswerPresentationSnapshot};

// Independent of GOLD journey state. One selected mistake, one free probe;
// no pre-generation and no rendering for students without an explicit grant.
export default function GoldAiMistakeReview({userId,sessionId,mistakes,syncing,answerOrderSeed,answerPresentation}:Props){
  const allowed=useGoldAiPermission(userId,mistakes.length>0);
  const [choice,setChoice]=useState('');
  const [openExplanationId,setOpenExplanationId]=useState<string|null>(null);
  const item=mistakes.find(m=>m.question.id===choice)??mistakes[0];
  if(!allowed||!item)return null;
  const q=item.question;
  const presented=presentSessionOptions(q,answerOrderSeed,answerPresentation);
  const displayedLabel=(id:string|null)=>presented.find(x=>x.option.id===id)?.label.toUpperCase();
  return <section aria-label="GOLD AI · Entiende tus errores" className="q-panel q-card-pad space-y-3">
    <h2 className="q-title flex items-center gap-2"><Brain size={17} className="text-indigo-600" aria-hidden="true"/> Entiende tus errores</h2>
    <p className="text-sm text-slate-600">Pide un ejemplo de la vida cotidiana para entender por qué has fallado. Tú decides cuándo consultar al tutor.</p>
    {mistakes.length>1&&<label className="flex flex-col gap-1 text-xs font-bold text-slate-700">Elige un error
      <select className="q-control px-3 text-sm" value={q.id} onChange={e=>setChoice(e.target.value)}>
        {mistakes.map(m=><option key={m.question.id} value={m.question.id}>Pregunta {m.index+1} · {m.question.text.slice(0,95)}</option>)}
      </select>
    </label>}
    <div className="rounded-xl bg-slate-50 p-3 text-sm space-y-1">
      <p className="font-semibold">{q.text}</p>
      <p className="text-rose-700">Tu respuesta: {displayedLabel(item.selected)}. {q.options.find(o=>o.id===item.selected)?.text}</p>
      <p className="text-emerald-800">Correcta: {displayedLabel(q.correctAnswer)}. {q.options.find(o=>o.id===q.correctAnswer)?.text}</p>
      <details key={q.id} className="pt-1" onToggle={event=>{const open=event.currentTarget.open;setOpenExplanationId(previous=>open?q.id:previous===q.id?null:previous);}}><summary className="cursor-pointer font-semibold text-slate-700">Ver explicación auditada</summary>{openExplanationId===q.id&&<div className="pt-2"><QuestionExplanation question={q} curriculum="gv_adm_c1_2026" presentationOrder={presented.map(entry=>entry.option.id)} historicalOrder={answerPresentation?.provenance!=='recorded'||!hasRecordedSource(q,answerPresentation)} readOnly/></div>}</details>
    </div>
    {syncing?<p role="status" className="text-sm text-slate-600">Guardando tus respuestas para habilitar la explicación práctica…</p>:
      <GoldAiTutorPanel key={userId+':'+sessionId+':'+q.id} userId={userId} sessionId={sessionId} questionId={q.id} showStatus/>}
  </section>;
}
