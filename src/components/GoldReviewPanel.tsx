import {useEffect,useState} from 'react';
import {isGoldExamDay,type GoldReviewOverview} from '../lib/goldReview';
import type {GoldStudySelection} from '../lib/goldStudyScope';

function dayLabel(day:string){return new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));}
export default function GoldReviewPanel({overview:o,selection,disabled,onMode,onExamDay,calendarExpanded,onCalendarExpanded}:{overview:GoldReviewOverview;selection:GoldStudySelection;disabled:boolean;onMode:(enabled:boolean)=>void;onExamDay:(day:string)=>void;calendarExpanded?:boolean;onCalendarExpanded?:(expanded:boolean)=>void}){
 const [draft,setDraft]=useState(selection.examDay??'');
 useEffect(()=>setDraft(selection.examDay??''),[selection.examDay]);
 const button='q-button q-button--secondary px-3 py-2 text-xs';
 return <section aria-label="Repaso inteligente" className="space-y-3 rounded-xl border border-slate-200 p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Repaso inteligente</h3>
     <button type="button" className={button} disabled={disabled} onClick={()=>onMode(!selection.reviewOnly)}>{selection.reviewOnly?'Volver al aprendizaje':'Activar modo repaso'}</button>
   </div>
   <p className="text-xs text-slate-600">{selection.topicNumber===null?'Repaso general de la oposición':selection.anchor?'Repaso del conocimiento seleccionado':selection.epigraph?'Repaso del apartado seleccionado':'Repaso del tema '+selection.topicNumber}. Solo conocimientos con respuestas confirmadas.</p>
   <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
    <div><dt>Disponibles ahora</dt><dd className="text-lg font-semibold tabular-nums">{o.available}</dd></div>
    <div><dt>Por confirmar</dt><dd className="text-lg font-semibold tabular-nums">{o.limitedEvidence}</dd></div>
    <div><dt>Con variante independiente</dt><dd className="text-lg font-semibold tabular-nums">{o.dueVariantAvailable}</dd></div>
   </dl>
   {o.repeatedOnly>0&&<p className="text-xs text-slate-600">{o.repeatedOnly} familias tienen evidencia de una sola unidad independiente pese a varias sesiones. Repetirla no demuestra dominio.</p>}
   {(o.deferred+o.blockedToday+o.activeBlocked)>0&&<p className="text-xs text-slate-600">{o.deferred} aplazadas por el sistema · {o.blockedToday} trabajadas hoy · {o.activeBlocked} en un bloque activo.</p>}
   <details className="rounded-lg border border-slate-200" open={calendarExpanded} onToggle={e=>onCalendarExpanded?.(e.currentTarget.open)}>
     <summary className="cursor-pointer p-3 text-sm font-medium">Calendario de repasos</summary>
     <div className="space-y-3 border-t border-slate-200 p-3 text-xs">
       <p>Vencimientos previstos a partir de tu historial. Las respuestas futuras pueden cambiar estas fechas.</p>
       <dl className="space-y-2">
         <div className="flex justify-between"><dt>Ya vencidos (sin aplazamiento)</dt><dd className="font-semibold">{o.due}</dd></div>
         {o.dates.map(d=><div key={d.day} className="flex justify-between"><dt>{dayLabel(d.day)}</dt><dd className="font-semibold">{d.count}</dd></div>)}
         {o.later>0&&<div className="flex justify-between"><dt>Después de 14 días</dt><dd className="font-semibold">{o.later}</dd></div>}
       </dl>
       {o.dates.length===0&&!o.later&&<p className="text-slate-600">No hay próximos vencimientos calculados en este ámbito.</p>}
       <label className="block font-medium">Fecha de examen (opcional)
         <input type="date" aria-label="Fecha de examen" className="q-control mt-1 block w-full px-3 py-2" value={draft} disabled={disabled} onChange={e=>setDraft(e.target.value)}/>
       </label>
       <button type="button" className={button} disabled={disabled||draft===(selection.examDay??'')||!!draft&&!isGoldExamDay(draft)} onClick={()=>onExamDay(draft)}>Guardar fecha</button>
       {o.daysToExam!==null&&<p className="text-slate-600">{o.daysToExam<0?'La fecha indicada ya ha pasado.':o.daysToExam===0?'El examen es hoy.':('Días hasta el examen: '+o.daysToExam+'.')} {o.examPriority?'Prioridad de recuperación y confirmación activada en el modo repaso.':''} {o.afterExam>0?o.afterExam+' familias tienen su siguiente revisión prevista después del examen.':''} No se acortan los intervalos ni se ignoran los bloqueos.</p>}
     </div>
   </details>
 </section>;
}
