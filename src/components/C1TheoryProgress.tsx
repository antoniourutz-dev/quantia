import { useEffect, useRef, useState } from 'react';
import type { summarizeC1Theory } from '../lib/c1CaseProgress';
export default function C1TheoryProgress({curriculum,userId}:{curriculum:string;userId:string}) {
  const [result,setResult] = useState<ReturnType<typeof summarizeC1Theory>|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
  const load=async()=>{
    setBusy(true);setError(false);setResult(null);
    try { const api=await import('../lib/c1TrainingProgressApi'); const data=await api.loadC1TheoryProgress(curriculum,userId); if(alive.current)setResult(data); }
    catch {if(alive.current)setError(true);}
    finally {if(alive.current)setBusy(false);}
  };
  return <section className="space-y-2 rounded-2xl border border-slate-200 p-4" aria-label="Progreso teórico">
    <h4 className="font-bold text-slate-900">Tu progreso teórico</h4>
    {result && <><p className="text-sm text-slate-700">{result.answered} de {result.total} preguntas respondidas · {result.answered ? Math.round(100*result.latestCorrect/result.answered)+' % de aciertos en la última respuesta por pregunta' : 'Sin respuestas registradas'}</p><p className="text-xs text-slate-500">Banco teórico disponible para tu selección de origen. No incluye vistas ni casos prácticos; no es una predicción de aprobado.</p></>}
    {error && <p role="alert" className="text-sm text-amber-800">No se ha podido consultar el progreso.</p>}
    <button type="button" disabled={busy} onClick={()=>void load()} className="text-sm font-bold text-indigo-700 disabled:opacity-50">{busy?'Consultando…':result?'Actualizar progreso':'Consultar progreso teórico'}</button>
  </section>;
}
