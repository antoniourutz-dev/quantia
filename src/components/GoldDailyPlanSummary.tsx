import type {GoldDailyPlan,GoldPlannerLane} from '../lib/goldDailyPlanner';
import {GOLD_TOPIC_COUNT,GOLD_TOPIC_NUMBERS} from '../lib/goldCurriculum';

type Props={plan:GoldDailyPlan;active?:boolean};
const laneStyle:Record<GoldPlannerLane,string>={
 review:'border-sky-300/20 bg-sky-300/[0.05]',
 repair:'border-amber-300/20 bg-amber-300/[0.05]',
 advance:'border-emerald-300/20 bg-emerald-300/[0.05]',
};
const topicLabel=(topics:readonly number[])=>topics.length===1?'Tema '+topics[0]:'Temas '+topics.join(', ');
function reviewDate(at:number|null,timeZone:string):string|null{
 if(at===null||!Number.isFinite(at))return null;
 try{return new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',timeZone}).format(at);}
 catch{return null;}
}

/** Read-only daily proposal. Estimated workload is never elapsed study time. */
export default function GoldDailyPlanSummary({plan,active=false}:Props){
 const next=plan.blocks.find(block=>block.id===plan.nextBlockId);
 const labels=new Map(plan.lanes.map(lane=>[lane.kind,lane.label]));
 const topics=GOLD_TOPIC_NUMBERS.map(topicNumber=>plan.topics.find(topic=>topic.topicNumber===topicNumber)??{
  topicNumber,availableFamilies:0,seenFamilies:0,answeredToday:0,lastPracticedAt:null,plannedQuestions:0,
 });
 const seenTopics=topics.filter(topic=>topic.seenFamilies>0).length;
 const nextReview=reviewDate(plan.nextReviewAt,plan.timeZone);
 const goalReached=plan.estimatedCompletedMinutes>=plan.budgetMinutes;
 const extraWorked=Math.max(0,plan.estimatedCompletedMinutes-plan.budgetMinutes);
 return <section aria-label="Plan diario GOLD-PLANNER" className="space-y-3 rounded-2xl border border-indigo-300/20 bg-white/[0.03] p-3 text-white sm:p-4">
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><p className="text-[10px] font-bold tracking-widest text-indigo-200">GOLD-PLANNER</p><h3 className="mt-0.5 text-sm font-bold">Plan de hoy</h3></div>
   <p className="rounded-lg bg-white/[0.06] px-2 py-1 text-xs text-slate-200">Objetivo: {plan.budgetMinutes} min estimados</p>
  </div>
  <ul aria-label="Reparto del tiempo" className="grid grid-cols-3 gap-2">
   {plan.lanes.map(lane=><li key={lane.kind} className={'min-w-0 rounded-xl border p-2 sm:p-3 '+laneStyle[lane.kind]}>
    <h4 className="break-words text-[11px] font-semibold text-slate-200 sm:text-xs">{lane.label}</h4>
    <p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{plan.additionalMode?lane.completedMinutes:lane.allocatedMinutes}<span className="ml-1 text-[11px] font-normal text-slate-300">min</span></p>
    <p className="mt-1 text-[10px] leading-relaxed text-slate-300 sm:text-[11px]">{lane.completedMinutes} min de trabajo estimado realizado{plan.additionalMode&&lane.plannedMinutes>0&&<span className="block mt-1">+ {lane.plannedMinutes} min propuestos</span>}</p>
   </li>)}
  </ul>
  <p className="text-xs leading-relaxed text-slate-300">{plan.estimatedCompletedMinutes} min de trabajo estimado hoy · {plan.answeredToday} respuestas sincronizadas. {goalReached?'Objetivo alcanzado.':'Quedan '+plan.remainingMinutes+' min del objetivo orientativo.'}</p>
  {goalReached&&<p className="text-xs font-semibold text-emerald-200">Objetivo cumplido{extraWorked>0?' · '+extraWorked+' min estimados adicionales realizados':''}. Puedes seguir aprendiendo.</p>}
  <div className="rounded-xl bg-indigo-300/[0.06] px-3 py-2 text-xs leading-relaxed">
   {active?<p>Continúa tu bloque guardado; reajustaremos el siguiente al sincronizar.</p>:
    plan.state==='complete'?<p>Objetivo orientativo de hoy cubierto. No quedan bloques guiados elegibles ahora; puedes continuar con el entrenador habitual.</p>:
    plan.state==='empty'?<p>Todavía no hay material disponible para planificar.</p>:
    next?<><p className="font-semibold">{plan.additionalMode?'Siguiente bloque adicional:':'Siguiente:'} {labels.get(next.kind)} · {next.estimatedMinutes} min estimados</p><p className="mt-0.5 text-slate-300">{next.mode==='study'?'Lectura y comprobación · ':''}{topicLabel(next.topicNumbers)}</p></>:
    <p>No hay bloques disponibles ahora. Volveremos a planificar cuando haya trabajo pendiente disponible.</p>}
   {!active&&['waiting','complete'].includes(plan.state)&&nextReview&&<p className="mt-1 text-slate-300">Próxima revisión calculada: {nextReview}.</p>}
  </div>
  <details className="group rounded-xl border border-white/10">
   <summary className="cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold text-indigo-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300">Reparto y recorrido por los {GOLD_TOPIC_COUNT} temas<span className="ml-1 font-normal text-slate-300">· {seenTopics} con evidencia</span></summary>
   <div className="space-y-4 border-t border-white/10 px-3 py-3 text-xs">
    <ul aria-label="Criterios del reparto" className="space-y-2 text-slate-300">
     {plan.lanes.map(lane=><li key={lane.kind}><strong className="font-semibold text-slate-100">{lane.label}:</strong> {lane.reason} <span>{lane.plannedMinutes} min propuestos · {lane.questionCount} preguntas.</span></li>)}
    </ul>
    {plan.blocks.length>0&&<div><h4 className="mb-2 font-semibold text-slate-100">Bloques previstos</h4><ol aria-label="Bloques previstos" className="space-y-2 text-slate-300">
     {plan.blocks.map((block,i)=><li key={block.id} className="rounded-lg bg-white/[0.03] p-2">
      <p className="font-medium text-slate-100">{i+1}. {labels.get(block.kind)} · {block.estimatedMinutes} min estimados · {topicLabel(block.topicNumbers)}</p>
      <p className="mt-0.5">{block.reason}</p>
      {block.reservedMinutes>block.estimatedMinutes&&<p className="mt-0.5">Hasta {block.reservedMinutes} min reservados para lectura y comprobaciones.</p>}
     </li>)}
    </ol></div>}
    <div><h4 className="mb-2 font-semibold text-slate-100">Recorrido por el temario</h4><ul aria-label={'Estado de los '+GOLD_TOPIC_COUNT+' temas'} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
     {topics.map(topic=><li key={topic.topicNumber} className="min-w-0 rounded-lg border border-white/10 px-2 py-2 text-slate-300">
      <p className="font-semibold text-slate-100">Tema {topic.topicNumber}</p>
      <p className="mt-0.5">{!topic.availableFamilies?'Sin material disponible':topic.seenFamilies>0?topic.seenFamilies+' de '+topic.availableFamilies+' familias con evidencia':'Pendiente de evaluar'}</p>
      {topic.answeredToday>0&&<p>{topic.answeredToday} respuestas hoy</p>}
      {topic.plannedQuestions>0&&<p>{topic.plannedQuestions} preguntas previstas</p>}
     </li>)}
    </ul></div>
    {(plan.dueRemaining>0||plan.deferredFamilies>0||plan.unallocatedMinutes>0)&&<p className="text-slate-300">{plan.dueRemaining>0&&<span>{plan.dueRemaining} familias con repaso pendiente. </span>}{plan.deferredFamilies>0&&<span>{plan.deferredFamilies} familias aplazadas. </span>}{plan.unallocatedMinutes>0&&<span>{plan.unallocatedMinutes} min sin asignar a material disponible.</span>}</p>}
   </div>
  </details>
  <p className="text-[11px] leading-relaxed text-slate-400">Tiempos orientativos según las actividades y las respuestas sincronizadas; no miden el tiempo real de estudio. Tener evidencia de un tema no acredita su dominio.</p>
 </section>;
}
