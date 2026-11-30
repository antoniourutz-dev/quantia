import { useEffect,useState } from 'react';
import type { Question } from '../types';
import type { MasteryMission, MasteryTopic } from '../lib/c1MasteryMission';
import C1MasteryMap from './C1MasteryMap';
import { startCaseQuestions, type PracticalCase } from '../lib/practicalCases';
export default function C1MasteryChallenge({curriculum,userId,syncing,onStart}:{curriculum:string;userId:string|null;syncing:boolean;onStart?: (questions:Question[],title:string)=>void}) {
  const [result,setResult]=useState<(MasteryMission<Question>&{map?:MasteryTopic[];recommendation?:MasteryTopic|null;practical?:{total:number;completed:number;strong:number;recommended:PracticalCase|null;reason:string|null;unavailable:boolean}})|null>(null);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [launching,setLaunching]=useState(false);
  const [launchError,setLaunchError]=useState(false);
  const launchCombined=async()=>{
    if(!result?.practical?.recommended||!onStart||launching)return;
    setLaunching(true);setLaunchError(false);
    try{const practical=await startCaseQuestions(curriculum,[result.practical.recommended]);
      if(practical.some(q=>result.batch.some(t=>t.id===q.id)))throw Error('Solapamiento de preguntas');
      onStart([...result.batch,...practical],'Desafío C1 · Teoría y aplicación');
    }catch{setLaunchError(true);}finally{setLaunching(false);}
  };
  useEffect(()=>{
    let active=true;
    setResult(null);setError(false);
    if(!userId||syncing)return;
    void import('../lib/c1TrainingProgressApi').then(api=>api.loadC1MasteryMission(curriculum,userId)).then(data=>{if(active)setResult(data);}).catch(()=>{if(active)setError(true);});
    return()=>{active=false;};
  },[curriculum,userId,retry,syncing]);
  const percent=result?.total ? Math.round(100*result.mastered/result.total):0;
  return <section className="space-y-5 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-8">
    <div><p className="text-xs font-black uppercase tracking-widest text-indigo-600">Objetivo: consolidar el banco</p><h3 className="mt-1 text-xl font-black text-slate-900">Desafío C1</h3></div>
    {!userId?<p className="text-sm text-slate-600">Inicia sesión para recuperar tu progreso.</p>:error?<p role="alert" className="text-sm text-amber-800">No se ha podido recuperar el desafío. <button type="button" onClick={()=>setRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!result?<p role="status" className="text-sm text-slate-600">Preparando tu desafío…</p>:<>
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4"><p className="text-xs font-bold text-indigo-700">Preguntas consolidadas</p><p className="mt-1 text-3xl font-black text-indigo-900">{result.mastered} <span className="text-lg text-indigo-700">/ {result.total}</span></p><div role="progressbar" aria-label="Preguntas consolidadas" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-3 overflow-hidden rounded-full bg-indigo-100"><div className="h-full rounded-full bg-indigo-600" style={{width:percent+'%'}}/></div><p className="mt-2 text-xs text-slate-600">{percent}% del banco teórico elegible actual</p></div>

      {result.total===0?<p className="text-sm text-slate-600">No hay preguntas teóricas elegibles para tu selección.</p>:result.mastered===result.total?<p className="font-bold text-emerald-700">¡Objetivo alcanzado! Has consolidado todo el banco elegible actual.</p>:result.batch.length===0?<p className="text-sm text-slate-600">No hay preguntas listas para un nuevo intento. El descanso entre respuestas forma parte del desafío.</p>:<button type="button" disabled={syncing||launching||!onStart} onClick={()=>onStart?.(result.batch,'Desafío C1 · Dominio del banco')} className={result.practical?.recommended?'w-full rounded-xl border border-indigo-200 p-3 font-semibold text-indigo-700 disabled:opacity-50':'w-full rounded-2xl bg-indigo-600 p-4 font-black text-white disabled:opacity-50'}>{result.practical?.recommended?'Solo teoría':'Continuar desafío'} · {result.batch.length} preguntas</button>}
      {result.practical&&<section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4" aria-label="Aplicación práctica">
        <h4 className="font-black text-slate-900">Aplicación práctica</h4>
        {result.practical.total>0?<><p className="text-sm text-slate-700">{result.practical.completed} / {result.practical.total} casos con resolución completa · {result.practical.strong} con al menos 80 % de aciertos en la última resolución completa.</p>{result.practical.recommended&&<><p className="text-sm font-semibold">Caso recomendado: {result.practical.recommended.title} · {result.practical.reason}</p><button type="button" disabled={syncing||launching||!onStart} onClick={()=>void launchCombined()} className="w-full rounded-xl bg-emerald-700 p-3 font-bold text-white disabled:opacity-50">{launching?'Preparando…':result.batch.length?'Misión integral · '+result.batch.length+' teóricas + un caso completo':'Continuar con aplicación práctica'}</button></>}</>:<p className="text-sm text-slate-600">{result.practical.unavailable?'No se ha podido verificar el catálogo práctico.':'Todavía no hay casos prácticos publicados.'}</p>}
        {result.practical.unavailable&&result.practical.total>0&&<p className="text-xs text-amber-800">Hay casos cuya integridad no se ha podido comprobar.</p>}{launchError&&<p role="alert" className="text-sm text-rose-700">No se ha podido cargar el supuesto completo. Reintenta o continúa solo con teoría.</p>}
        <details className="text-xs text-slate-500"><summary className="cursor-pointer">Cómo se mide</summary>El 80 % es un objetivo de entrenamiento, no el corte oficial.</details>
      </section>}
      <details className="border-t border-slate-100 pt-3"><summary className="cursor-pointer text-sm font-bold">Ver progreso y detalles</summary><div className="mt-3 space-y-3"><p className="text-xs text-slate-600">Consolidación: dos aciertos en sesiones separadas por al menos 24 horas. Un fallo reabre el refuerzo.</p>
      <div className="grid grid-cols-2 gap-2">{[{n:result.fresh,label:'Sin responder'},{n:result.reinforce,label:'En refuerzo'},{n:result.due,label:'Listas para confirmar'},{n:result.waiting,label:'Pendientes de consolidar'}].map(item=><div key={item.label} className="rounded-xl border border-slate-200 p-3"><p className="text-xl font-black text-slate-900">{item.n}</p><p className="text-xs text-slate-600">{item.label}</p></div>)}</div>
      {result.map && <C1MasteryMap rows={result.map} recommendation={result.recommendation??null}/>}
      <p className="text-xs text-slate-500">Cuenta respuestas reales de test, incluso las de otros modos. La consolidación teórica no incluye casos prácticos ni mide la nota oficial. El banco puede variar con tu filtro de origen.</p>
      <button type="button" disabled={syncing} className="text-sm font-bold text-indigo-700 disabled:opacity-50" onClick={()=>setRetry(n=>n+1)}>Actualizar progreso</button></div></details>
    </>}
  </section>;
}
