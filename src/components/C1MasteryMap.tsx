import { useState } from 'react';
import type { MasteryTopic } from '../lib/c1MasteryMission';
export default function C1MasteryMap({rows,recommendation}:{rows:MasteryTopic[];recommendation:MasteryTopic|null}){
  const [filter,setFilter]=useState<'all'|'focus'|'done'>('all');
  const [expanded,setExpanded]=useState<string|null>(null);
  const official=rows.filter(r=>r.number!==null);
  const completed=official.filter(r=>r.total>0&&r.mastered===r.total).length;
  const noContent=official.filter(r=>!r.total).length;
  const filtered=rows.filter(r=>filter==='all'||(filter==='focus'&&r.total>r.mastered)||(filter==='done'&&r.total>0&&r.mastered===r.total));
  return <section aria-label="Mapa de dominio" className="space-y-3 border-t border-slate-100 pt-5">
    <div><h4 className="text-lg font-black text-slate-900">Mapa de dominio</h4><p className="text-sm text-slate-600">{completed} de {official.length} temas con su banco elegible consolidado · {noContent} sin preguntas disponibles</p></div>
    {recommendation&&<div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3"><p className="text-xs font-bold uppercase text-indigo-700">Tema prioritario para reforzar</p><p className="font-bold text-slate-900">Tema {recommendation.number}. {recommendation.title}</p><p className="text-xs text-slate-600">{recommendation.ready} preguntas listas para trabajar. Orientación, no ponderación oficial del examen.</p></div>}
    <div role="group" aria-label="Filtrar temas" className="flex flex-wrap gap-2">{([{id:'all',label:'Todos'},{id:'focus',label:'Por consolidar'},{id:'done',label:'Consolidados'}] as const).map(f=><button key={f.id} type="button" aria-pressed={filter===f.id} onClick={()=>setFilter(f.id)} className={`rounded-xl px-3 py-2 text-xs font-bold ${filter===f.id?'bg-indigo-600 text-white':'bg-slate-100 text-slate-700'}`}>{f.label}</button>)}</div>
    <div className="space-y-2">{filtered.map(r=>{const percent=r.total?Math.round(100*r.mastered/r.total):0;return <div key={r.id} className="rounded-xl border border-slate-200 p-3">
      <button type="button" className="w-full text-left" aria-expanded={expanded===r.id} onClick={()=>setExpanded(expanded===r.id?null:r.id)}><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-slate-900">{r.number===null?r.title:`Tema ${r.number}. ${r.title}`}</span><span className="shrink-0 text-xs font-bold text-slate-600">{r.total?percent+'%':'Sin banco'}</span></div>
      {r.total>0&&<div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100" aria-label={r.mastered+' consolidadas de '+r.total}>{[{n:r.mastered,c:'bg-emerald-500'},{n:r.due,c:'bg-indigo-500'},{n:r.waiting,c:'bg-amber-400'},{n:r.reinforce,c:'bg-rose-400'}].map(s=><div key={s.c} className={s.c} style={{width:100*s.n/r.total+'%'}}/>)}</div>}
      <p className="mt-1 text-xs text-slate-500">{r.total?r.mastered+' / '+r.total+' consolidadas':'No evaluable con el banco actual'}</p></button>
      {expanded===r.id&&<p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-600">{r.fresh} nuevas · {r.reinforce} en refuerzo · {r.due} por confirmar · {r.waiting} esperando consolidación</p>}
    </div>})}</div>
    {filtered.length===0&&<p className="text-sm text-slate-500">No hay temas en este estado.</p>}
    <p className="text-xs text-slate-500">Mide preguntas del banco disponible, no el conocimiento íntegro del tema. Las preguntas sin asignación comprobada se muestran aparte y no se inventan correspondencias.</p>
  </section>;
}
