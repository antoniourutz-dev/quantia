import {useState} from 'react';
import type {InvalidityFocus} from '../lib/c1InvalidityPilot';
import {guidedInvalidity} from '../lib/c1InvalidityGuided';

type Rating='complete'|'partial'|'missing';
function AdvancedRecall({focus,disabled,entry='recommended'}:{focus:InvalidityFocus;disabled:boolean;entry?:'recommended'|'manual'}){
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

type PilotProps={focus:InvalidityFocus;disabled:boolean;entry?:'recommended'|'manual'};
type Mode='guided'|'practice'|'advanced';
type Result={item:number;stage:string;selected:number;correct:boolean};
export default function C1InvalidityPilot({focus,disabled,entry='recommended'}:PilotProps){
 const [mode,setMode]=useState<Mode|null>(null);
 const [phase,setPhase]=useState<'closed'|'lesson'|'question'|'done'>('closed');
 const [index,setIndex]=useState(0);
 const [selected,setSelected]=useState<number|null>(null);
 const [results,setResults]=useState<Result[]>([]);
 const [started,setStarted]=useState(0);
 const [elapsed,setElapsed]=useState(0);
 const data=guidedInvalidity[focus.questionId];
 const reset=()=>{setMode(null);setPhase('closed');setIndex(0);setSelected(null);setResults([]);setStarted(0);setElapsed(0);};
 const begin=(next:Mode)=>{if(disabled)return;setMode(next);setStarted(Date.now());setPhase(next==='guided'?'lesson':'question');};
 const current=data?.items[index];
 const submitted=results.some(r=>r.item===index);
 const correctCount=results.filter(r=>r.correct).length;
 const check=()=>{if(disabled||submitted||selected===null||!current)return;setResults(old=>old.some(r=>r.item===index)?old:[...old,{item:index,stage:current.stage,selected,correct:selected===current.correct}]);};
 const next=()=>{if(disabled||!submitted)return;if(index+1===data.items.length){setElapsed(Math.max(0,Math.round((Date.now()-started)/1000)));setPhase('done');}else{setIndex(index+1);setSelected(null);}};
 const download=()=>{if(phase!=='done')return;const record={schema:'c1-invalidity-pilot-002',curriculum:'gv_adm_c1_2026',topic:30,sourceQuestionId:focus.questionId,units:focus.units,entry,mode,results,correctCount,total:data.items.length,elapsedSeconds:elapsed,format:'four_option_training_with_feedback',independentRetention:false};const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='quantia-c1-pilot-002.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const primary="min-h-11 rounded-lg bg-indigo-500 px-4 py-2 font-bold text-white disabled:opacity-50";
 const secondary="min-h-11 rounded-lg border border-slate-500 px-4 py-2 font-medium disabled:opacity-50";
 if(!data)return null;
 if(mode==='advanced')return <div className="mt-4"><AdvancedRecall focus={focus} disabled={disabled} entry={entry}/><button type="button" className="mt-3 text-sm underline" onClick={reset}>Volver a elegir modalidad</button></div>;
 return <div className="mt-4 space-y-4 rounded-xl border border-indigo-400/30 bg-slate-900 p-4 text-sm sm:p-5">
  <header><p className="text-xs font-bold text-indigo-200">Tema 30 · Piloto 002 · Aprendizaje guiado</p><h3 className="mt-1 text-base font-bold">{focus.title}</h3><p className="mt-1 text-xs text-slate-300">Ley 39/2015 · Art. {focus.reference}</p></header>
  {phase==='closed'&&<>
   <p className="text-slate-300">{entry==='manual'?'Elige cómo practicar. No necesitas memorizar literalmente la ley.':'Refuerzo sugerido por tu historial. Un fallo no demuestra por sí solo la causa de la dificultad.'}</p>
   <div className="grid gap-3 sm:grid-cols-2">
    <button type="button" disabled={disabled} onClick={()=>begin('guided')} className="rounded-xl border border-indigo-400 bg-indigo-500/15 p-4 text-left disabled:opacity-50"><strong className="block text-indigo-100">Aprender paso a paso</strong><span className="mt-1 block text-slate-300">Recomendado si estás estudiando el artículo. Explicación breve, claves y 4 preguntas.</span></button>
    <button type="button" disabled={disabled} onClick={()=>begin('practice')} className="rounded-xl border border-slate-600 p-4 text-left disabled:opacity-50"><strong className="block">Ya lo he estudiado</strong><span className="mt-1 block text-slate-300">Practica directamente con cuatro alternativas y corrección explicada.</span></button>
   </div>
   <button type="button" disabled={disabled} onClick={()=>begin('advanced')} className="text-xs text-indigo-200 underline disabled:opacity-50">Recuerdo libre (opcional, avanzado)</button>
  </>}
  {phase==='lesson'&&<>
   <div className="rounded-lg bg-slate-950/60 p-4"><p className="text-xs font-bold uppercase tracking-wide text-indigo-200">Entiende la regla</p><p className="mt-2 leading-relaxed">{focus.explanation}</p></div>
   <div className="rounded-lg border border-indigo-400/30 p-4"><p className="font-bold">Qué debes recordar</p><ul className="mt-2 list-disc space-y-2 pl-5 text-slate-100">{data.keys.map(k=><li key={k}>{k}</li>)}</ul></div>
   <div className="rounded-lg bg-slate-950/60 p-4"><p className="font-bold">Ejemplo</p><p className="mt-1 leading-relaxed">{data.example}</p></div>
   <a className="text-indigo-200 underline" href={'https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565#a'+focus.reference.match(/\d+/)?.[0]} target="_blank" rel="noreferrer">Consultar el artículo en el BOE</a>
   <button type="button" disabled={disabled} onClick={()=>setPhase('question')} className={'block w-full '+primary}>Lo entiendo. Practicar</button>
  </>}
  {phase==='question'&&current&&<>
   <div className="flex items-center justify-between text-xs text-indigo-200"><span>{current.stage}</span><span>Pregunta {index+1} de {data.items.length}</span></div>
   <div role="progressbar" aria-label="Preguntas completadas" aria-valuenow={results.length} aria-valuemax={data.items.length} aria-valuemin={0} className="h-1.5 overflow-hidden rounded-full bg-slate-700"><div className="h-full bg-indigo-400" style={{width:100*results.length/data.items.length+'%'}}/></div>
   <fieldset disabled={disabled||submitted}><legend className="mb-3 text-base font-bold leading-relaxed">{current.prompt}</legend>
    <div className="grid gap-2">{current.options.map((option,i)=><label key={option} className={'flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 leading-relaxed '+(submitted&&i===current.correct?'border-emerald-400 bg-emerald-500/10':submitted&&selected===i?'border-rose-400 bg-rose-500/10':selected===i?'border-indigo-400 bg-indigo-500/10':'border-slate-600')}><input className="mt-1" type="radio" name="guided-invalidity" checked={selected===i} onChange={()=>setSelected(i)}/><span><span className="mr-2 font-bold">{String.fromCharCode(65+i)}.</span>{option}</span>{submitted&&i===current.correct&&<span className="ml-auto text-emerald-300" aria-label="Respuesta correcta">✓</span>}</label>)}</div>
   </fieldset>
   {!submitted?<button type="button" disabled={disabled||selected===null} onClick={check} className={'w-full '+primary}>Comprobar respuesta</button>:<>
    <div role="status" className="space-y-2 rounded-lg bg-slate-950/60 p-4"><p className={'font-bold '+(selected===current.correct?'text-emerald-300':'text-amber-200')}>{selected===current.correct?'Correcto':'Vamos a reforzar esta diferencia'}</p><p>{current.feedback}</p>{selected!==current.correct&&<details><summary className="cursor-pointer font-medium text-indigo-200">Repasar las claves antes de continuar</summary><ul className="mt-2 list-disc space-y-1 pl-5">{data.keys.map(k=><li key={k}>{k}</li>)}</ul></details>}</div>
    <button type="button" disabled={disabled} onClick={next} className={'w-full '+primary}>{index===data.items.length-1?'Ver resultado':'Siguiente pregunta'}</button>
   </>}
  </>}
  {phase==='done'&&<>
   <div role="status" className="rounded-lg border border-indigo-400/30 p-4"><p className="text-xs font-bold text-indigo-200">Entrenamiento completado</p><p className="mt-1 text-3xl font-black">{correctCount}/{data.items.length}</p><p className="mt-2">{correctCount===data.items.length?'Has identificado las claves en estas preguntas.':'Conviene revisar las diferencias que todavía no has identificado.'}</p></div>
   <div className="space-y-2">{results.map(result=><p key={result.item} className="flex justify-between gap-2"><span>{result.stage}</span><span className={result.correct?'text-emerald-300':'text-amber-200'}>{result.correct?'Correcta':'Por reforzar'}</span></p>)}</div>
   <p className="text-xs text-slate-300">Resultado de práctica con opciones y corrección inmediata. No acredita dominio ni retención diferida. No modifica tus estadísticas.</p>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={reset} className={primary}>Elegir otra modalidad</button><button type="button" onClick={download} className={secondary}>Exportar resultado</button></div>
  </>}
  {phase!=='closed'&&phase!=='done'&&<button type="button" onClick={reset} className="text-xs font-medium underline">Salir del refuerzo</button>}
 </div>;
}
