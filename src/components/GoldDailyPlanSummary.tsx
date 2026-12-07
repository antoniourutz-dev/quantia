import type {GoldDailyPlan} from '../lib/goldDailyPlanner';

/** Student progress only. Planner accounting remains in the model. */
export default function GoldDailyPlanSummary({plan,active=false}:{plan:GoldDailyPlan;active?:boolean}){
 const route=plan.learningRoute;
 const practiced=plan.topics.filter(t=>t.seenFamilies>0).length;
 return <section aria-label="Tu progreso de aprendizaje" className="space-y-3 text-sm text-slate-700">
  <h3 className="font-semibold text-slate-900">Tu recorrido</h3>
  <dl className="space-y-2">
   <div className="flex justify-between gap-3"><dt>Hoy has respondido</dt><dd className="font-semibold tabular-nums">{plan.answeredToday} preguntas</dd></div>
   {route?<div className="flex justify-between gap-3"><dt>Apartados comprobados</dt><dd className="font-semibold tabular-nums">{route.checkedSections} de {route.totalSections}</dd></div>:
    <div className="flex justify-between gap-3"><dt>Temas practicados</dt><dd className="font-semibold tabular-nums">{practiced} de {plan.topics.length}</dd></div>}
  </dl>
  <p className="text-xs text-slate-600">{active?'Tu actividad sigue guardada.':route?'Comprobación inicial del material disponible; seguiremos repasándolo.':'Practicar un tema no significa haberlo consolidado.'}</p>
 </section>;
}
