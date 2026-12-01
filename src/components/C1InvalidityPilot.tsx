import {useState} from 'react';
import type {InvalidityFocus} from '../lib/c1InvalidityPilot';

type Rating='complete'|'partial'|'missing';
export default function C1InvalidityPilot({focus,disabled,entry='recommended'}:{focus:InvalidityFocus;disabled:boolean;entry?:'recommended'|'manual'}){
 const [phase,setPhase]=useState<'closed'|'recall'|'review'|'apply'|'done'>('closed');
 const [answer,setAnswer]=useState('');
 const [rating,setRating]=useState<Rating|null>(null);
 const [selected,setSelected]=useState<number|null>(null);
 const [startedAt,setStartedAt]=useState<number|null>(null);
 const [finishedAt,setFinishedAt]=useState<number|null>(null);
 const reset=()=>{setPhase('closed');setAnswer('');setRating(null);setSelected(null);setStartedAt(null);setFinishedAt(null);};
 const start=()=>{if(!disabled){setStartedAt(Date.now());setPhase('recall');}};
 const save=()=>{
   if(phase!=='done'||startedAt===null||finishedAt===null||rating===null||selected===null)return;
   const record={schema:'c1-invalidity-pilot-001',curriculum:'gv_adm_c1_2026',topic:30,sourceQuestionId:focus.questionId,units:focus.units,entry,
      recallSelfRating:rating,applicationCorrect:selected===focus.application.correct,applicationFormat:'options_after_feedback',
      elapsedSeconds:Math.max(0,Math.round((finishedAt-startedAt)/1000)),independentRetention:false};
   const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='quantia-c1-pilot-result.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 return <div className="mt-4 rounded-xl border border-indigo-400/30 bg-slate-900 p-4 text-sm">
   <p className="text-xs font-bold text-indigo-200">Tema 30 · Refuerzo experimental opcional</p>
   <h3 className="mt-1 font-bold">{focus.title}</h3>
   {phase==='closed'?<>
     <p className="mt-2 text-slate-300">{entry==='manual'?'Práctica de prueba elegida por ti. No requiere fallar preguntas ni presupone ninguna dificultad.':'Una pregunta relacionada quedó fallada. Comprueba qué recuerdas y practica la diferencia. No significa que se haya identificado la causa del error.'}</p>
     <button type="button" disabled={disabled} onClick={start} className="mt-3 rounded-lg border border-indigo-300 px-3 py-2 font-bold disabled:opacity-50">Probar refuerzo (~3 min)</button>
   </>:<>
     <div className="mt-3 space-y-3">
       {phase==='recall'&&<>
         <label className="block font-medium" htmlFor="c1-invalidity-recall">{focus.prompt}</label>
         <textarea id="c1-invalidity-recall" rows={3} value={answer} maxLength={2000} disabled={disabled} onChange={e=>setAnswer(e.target.value)} className="w-full rounded-lg border border-slate-500 bg-slate-950 p-3 text-white"/>
         <div className="flex flex-wrap gap-2"><button type="button" disabled={disabled||!answer.trim()} onClick={()=>setPhase('review')} className="rounded-lg bg-indigo-600 px-3 py-2 font-bold disabled:opacity-50">Comprobar mi respuesta</button>
         <button type="button" disabled={disabled} onClick={()=>{setRating('missing');setPhase('review');}} className="rounded-lg border border-slate-500 px-3 py-2 disabled:opacity-50">No lo recuerdo</button></div>
       </>}
       {phase==='review'&&<>
         {answer.trim()&&<p className="whitespace-pre-wrap break-words text-slate-300">Tu respuesta: {answer}</p>}
         <p className="font-bold">Criterios de corrección · Art. {focus.reference}</p>
         <ul className="list-disc space-y-1 pl-5">{focus.criteria.map(c=><li key={c}>{c}</li>)}</ul>
         <p>{focus.explanation}</p>
         <a className="text-indigo-200 underline" href="https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565#a47" target="_blank" rel="noreferrer">Consultar Ley 39/2015</a>
         <fieldset disabled={disabled||!answer.trim()}><legend>Autoevaluación de tu primera respuesta</legend>
           {([['complete','Completa'],['partial','Parcial'],['missing','No recordada']] as const).map(([v,label])=><label key={v} className="mt-2 flex items-center gap-2"><input type="radio" name="invalidity-rating" value={v} checked={rating===v} onChange={()=>setRating(v)}/>{label}</label>)}
         </fieldset>
         <button type="button" disabled={disabled||!rating} onClick={()=>setPhase('apply')} className="rounded-lg bg-indigo-600 px-3 py-2 font-bold disabled:opacity-50">Aplicar a otro caso</button>
       </>}
       {(phase==='apply'||phase==='done')&&<>
         <p className="font-medium">{focus.application.prompt}</p>
         <fieldset disabled={disabled||phase==='done'}><legend className="sr-only">Selecciona una respuesta</legend>{focus.application.options.map((o,i)=><label key={o} className="mt-2 flex items-start gap-2 rounded-lg border border-slate-600 p-2"><input type="radio" name="invalidity-case" checked={selected===i} onChange={()=>setSelected(i)}/>{o}</label>)}</fieldset>
         {phase==='apply'&&<button type="button" disabled={disabled||selected===null} onClick={()=>{setFinishedAt(Date.now());setPhase('done');}} className="rounded-lg bg-indigo-600 px-3 py-2 font-bold disabled:opacity-50">Comprobar caso</button>}
         {phase==='done'&&<div role="status" className="space-y-2"><p className="font-bold">{selected===focus.application.correct?'Correcto':'Revisa la diferencia'}</p><p>{focus.application.feedback}</p><p className="text-xs text-slate-300">Recuperación autoevaluada y aplicación inmediata con opciones, después de la corrección. No acredita dominio ni retención diferida. El resultado no modifica tus estadísticas.</p><button type="button" onClick={save} className="rounded-lg border border-slate-500 px-3 py-2">Exportar resultado del piloto (sin respuesta escrita ni datos de usuario)</button></div>}
       </>}
     </div>
     <button type="button" onClick={reset} className="mt-3 text-xs font-bold underline">{phase==='done'?'Cerrar refuerzo':'Salir del refuerzo'}</button>
   </>}
 </div>;
}