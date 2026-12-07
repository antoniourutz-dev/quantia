import {useState} from 'react';
import {goldMapReason,matchesGoldMapFilter,type GoldKnowledgeMap,type GoldMapCounts,type GoldMapFilter} from '../lib/goldKnowledgeMap';
import type {GoldStudySelection} from '../lib/goldStudyScope';

const states=[
 {key:'unseen',label:'Sin evidencia',color:'bg-slate-400',text:'text-slate-700'},
 {key:'difficulty',label:'Dificultades',color:'bg-rose-600',text:'text-rose-800'},
 {key:'initial',label:'Comprobación inicial',color:'bg-amber-500',text:'text-amber-800'},
 {key:'needsConfirmation',label:'Por confirmar',color:'bg-blue-500',text:'text-blue-800'},
 {key:'variedSpaced',label:'Evidencia espaciada',color:'bg-emerald-600',text:'text-emerald-800'},
] as const;
const button='q-button q-button--secondary shrink-0 px-3 py-2 text-xs';
function Counts({counts,full=false}:{counts:GoldMapCounts;full?:boolean}){
 if(!counts.total)return <p className="text-xs text-slate-600">Sin material GOLD disponible.</p>;
 return <div className="space-y-2">
   <p className="text-xs font-medium text-slate-700">{counts.total} {counts.total===1?'familia':'familias'} de conocimiento</p>
   <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-slate-100">{states.filter(s=>counts[s.key]>0).map(s=><span key={s.key} className={s.color} style={{flex:counts[s.key]}}/>)}</div>
   <dl className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{states.filter(s=>full||counts[s.key]>0).map(s=><div key={s.key} className="flex items-center gap-1">
     <dt className={s.text}>{s.label}</dt><dd className="font-semibold tabular-nums">{counts[s.key]}</dd>
   </div>)}</dl>
   <p className="text-xs text-slate-600"><strong className="font-semibold text-indigo-800">{counts.reviewDue} repasos pendientes</strong>{counts.reviewDeferred>0?' · '+counts.reviewDeferred+' repasos vencidos aplazados':''}{counts.deferred>counts.reviewDeferred?' · '+(counts.deferred-counts.reviewDeferred)+' otras comprobaciones aplazadas':''}</p>
   <p className="text-xs text-slate-600">{counts.answeredQuestions} de {counts.linkedQuestions} preguntas vinculadas con respuesta evaluable.</p>
 </div>;
}
function Selected({active}:{active:boolean}){return active?<span className="text-xs font-semibold text-indigo-700">Seleccionado</span>:null;}

/** The map explains existing evidence. It never writes mastery or opens a test. */
export default function GoldKnowledgeMapPanel({map,selection,disabled,onSelect,expanded,onExpandedChange,activeFilter,onFilterChange}:{map:GoldKnowledgeMap;selection:GoldStudySelection;disabled:boolean;onSelect:(scope:GoldStudySelection)=>void;expanded?:boolean;onExpandedChange?:(value:boolean)=>void;activeFilter?:GoldMapFilter;onFilterChange?:(value:GoldMapFilter)=>void}){
 const [localFilter,setLocalFilter]=useState<GoldMapFilter>('all');
 const [localOpen,setLocalOpen]=useState(false);
 const filter=activeFilter??localFilter,open=expanded??localOpen;
 const setFilter=(value:GoldMapFilter)=>{setLocalFilter(value);onFilterChange?.(value);};
 const setOpen=(value:boolean)=>{setLocalOpen(value);onExpandedChange?.(value);};
 const detail=map.detail?.topicNumber===selection.topicNumber?map.detail:undefined;
 const selectedTopic=map.topics.find(t=>t.topicNumber===selection.topicNumber);
 const shown=map.topics.filter(t=>matchesGoldMapFilter(t.counts,filter));
 const priority=map.topics.filter(t=>t.counts.total>0).sort((a,b)=>
   Number(b.counts.availableDifficulty>0)-Number(a.counts.availableDifficulty>0)||
   Number(b.counts.reviewDue>0)-Number(a.counts.reviewDue>0)||
   Number(b.counts.unseen>0)-Number(a.counts.unseen>0)||
   b.counts.availableDifficulty-a.counts.availableDifficulty||b.counts.reviewDue-a.counts.reviewDue||
   b.counts.unseen-a.counts.unseen||b.counts.needsConfirmation-a.counts.needsConfirmation||
   b.counts.initial-a.counts.initial||a.topicNumber-b.topicNumber)[0];
 const needsAction=priority&&(priority.counts.availableDifficulty>0||priority.counts.reviewDue>0||priority.counts.unseen>0||priority.counts.needsConfirmation>0||priority.counts.initial>0);
 return <details className="q-gold-details rounded-xl border border-slate-200" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
   <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">Mapa de conocimientos</summary>
   {open&&<section aria-label="Mapa de conocimientos GOLD" className="space-y-4 border-t border-slate-200 p-3 sm:p-4">
     <div className="space-y-2">
       <h3 className="font-semibold">Tu aprendizaje global</h3>
       <Counts counts={map.overall} full/>
       <p className="text-xs text-slate-600">El mapa utiliza respuestas confirmadas de las preguntas GOLD disponibles. Sin evidencia no significa que no hayas leído el material. La evidencia espaciada requiere respuestas independientes de reconocimiento y aplicación en sesiones separadas; no certifica el dominio completo. El repaso es independiente del nivel de evidencia.</p>
     </div>
     {priority&&needsAction&&<div className="space-y-2 rounded-lg border border-indigo-200 p-3">
       <h4 className="text-sm font-semibold">Por dónde seguir</h4>
       <p className="text-sm">Tema {priority.topicNumber} · {priority.title}</p>
       <p className="text-xs text-slate-600">{goldMapReason(priority.counts)}</p>
       <button type="button" className={button} disabled={disabled} onClick={()=>onSelect({topicNumber:priority.topicNumber})}>Seleccionar tema sugerido</button>
       <p className="text-xs text-slate-600">GOLD preparará el siguiente bloque disponible y respetará las comprobaciones ya guardadas.</p>
     </div>}
     <label className="block text-xs font-semibold text-slate-700">Mostrar conocimientos
       <select className="q-control mt-1 block w-full px-3 py-2 text-sm" aria-label="Filtrar mapa de conocimientos" value={filter} onChange={e=>setFilter(e.target.value as GoldMapFilter)}>
         <option value="all">Todos</option>
         <option value="difficulty">Con dificultades</option>
         <option value="review">Con repasos pendientes</option>
         {states.filter(s=>s.key!=='difficulty').map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
       </select>
     </label>
     {detail&&selectedTopic&&<div className="space-y-3 border-t border-slate-200 pt-4">
       <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Tema {selectedTopic.topicNumber} · Apartados y conocimientos</h3><button type="button" className={button} disabled={disabled} onClick={()=>onSelect({topicNumber:null})}>Formación integral</button></div>
       <Counts counts={selectedTopic.counts} full/>
       <p className="text-xs text-slate-600">Las familias vinculadas a varias reglas pueden aparecer en más de un apartado; el total del tema las cuenta una sola vez. Las respuestas evaluables de cada regla muestran su evidencia local.</p>
       {detail.unmappedQuestions>0&&<p className="text-xs text-slate-600">{detail.unmappedQuestions} preguntas vinculadas al tema no tienen una regla navegable verificada en esta versión del manual. Se incluyen en el total del tema, no en los apartados de abajo.</p>}
       {detail.sections.filter(s=>matchesGoldMapFilter(s.counts,filter)).map(s=><details key={s.epigraph} className="rounded-lg border border-slate-200">
         <summary className="cursor-pointer p-3 text-sm font-semibold">{s.title} · {s.counts.total} {s.counts.total===1?'familia':'familias'}</summary>
         <div className="space-y-3 border-t border-slate-200 p-3">
           <Counts counts={s.counts}/>
           <p className="text-xs text-slate-600">{goldMapReason(s.counts)}</p>
           <div className="flex flex-wrap items-center gap-2">
             <button type="button" className={button} disabled={disabled||!s.counts.total} onClick={()=>onSelect({topicNumber:detail.topicNumber,epigraph:s.epigraph})}>Estudiar apartado</button>
             <Selected active={selection.epigraph===s.epigraph&&!selection.anchor}/>
           </div>
           <ul className="divide-y divide-slate-200">{s.rules.filter(r=>matchesGoldMapFilter(r.counts,filter)).map(r=><li key={r.anchor} className="space-y-2 py-3">
             <div className="flex flex-wrap items-start justify-between gap-2"><h4 className="min-w-0 flex-1 text-sm font-medium">{r.title}</h4><Selected active={selection.anchor===r.anchor}/></div>
             <Counts counts={r.counts}/><p className="text-xs text-slate-600">{goldMapReason(r.counts)}</p>
             <button type="button" className={button} disabled={disabled||!r.counts.total} aria-label={'Estudiar conocimiento: '+r.title} onClick={()=>onSelect({topicNumber:detail.topicNumber,epigraph:s.epigraph,anchor:r.anchor})}>Estudiar conocimiento</button>
           </li>)}</ul>
         </div>
       </details>)}
       {detail.sections.filter(s=>matchesGoldMapFilter(s.counts,filter)).length===0&&<p className="text-xs text-slate-600">No hay apartados navegables con este estado.</p>}
     </div>}
     {detail?<details className="rounded-lg border border-slate-200"><summary className="cursor-pointer p-3 text-sm font-semibold">Ver todos los temas</summary><div className="p-3"><div className="space-y-2">
       <div className="flex flex-wrap items-center justify-between gap-2">
         <h3 className="font-semibold">Temas del temario</h3>
         {selection.topicNumber!==null&&<button type="button" className={button} disabled={disabled} onClick={()=>onSelect({topicNumber:null})}>Volver a formación integral</button>}
       </div>
       {shown.length===0&&<p role="status" className="text-xs text-slate-600">No hay temas con este estado en el material disponible.</p>}
       <ul className="divide-y divide-slate-200">
         {shown.map(t=><li key={t.topicNumber} className="space-y-2 py-3">
           <div className="flex flex-wrap items-start justify-between gap-2">
             <h4 className="min-w-0 flex-1 text-sm font-semibold">Tema {t.topicNumber} · {t.title}</h4>
             <Selected active={selection.topicNumber===t.topicNumber&&!selection.epigraph}/>
             {t.counts.total>0&&<button type="button" className={button} disabled={disabled} aria-label={'Estudiar tema '+t.topicNumber} onClick={()=>onSelect({topicNumber:t.topicNumber})}>Estudiar</button>}
           </div>
           <Counts counts={t.counts}/>
           {t.counts.total>0&&<p className="text-xs text-slate-600">{goldMapReason(t.counts)}</p>}
         </li>)}
       </ul>
     </div></div></details>:<div className="space-y-2">
       <div className="flex flex-wrap items-center justify-between gap-2">
         <h3 className="font-semibold">Temas del temario</h3>
         {selection.topicNumber!==null&&<button type="button" className={button} disabled={disabled} onClick={()=>onSelect({topicNumber:null})}>Volver a formación integral</button>}
       </div>
       {shown.length===0&&<p role="status" className="text-xs text-slate-600">No hay temas con este estado en el material disponible.</p>}
       <ul className="divide-y divide-slate-200">
         {shown.map(t=><li key={t.topicNumber} className="space-y-2 py-3">
           <div className="flex flex-wrap items-start justify-between gap-2">
             <h4 className="min-w-0 flex-1 text-sm font-semibold">Tema {t.topicNumber} · {t.title}</h4>
             <Selected active={selection.topicNumber===t.topicNumber&&!selection.epigraph}/>
             {t.counts.total>0&&<button type="button" className={button} disabled={disabled} aria-label={'Estudiar tema '+t.topicNumber} onClick={()=>onSelect({topicNumber:t.topicNumber})}>Estudiar</button>}
           </div>
           <Counts counts={t.counts}/>
           {t.counts.total>0&&<p className="text-xs text-slate-600">{goldMapReason(t.counts)}</p>}
         </li>)}
       </ul>
     </div>}
   </section>}
 </details>;
}
