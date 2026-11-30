import type {ConceptMastery} from '../lib/c1ConceptMastery';
export default function C1ConceptStatus({mastery,compact=false}:{mastery:ConceptMastery;compact?:boolean}){
 if(!mastery.total)return <p className="text-xs text-slate-500">Sin preguntas vinculadas</p>;
 return <div className="space-y-1">
   <div className="flex flex-wrap items-center justify-between gap-1 text-xs"><span className="font-semibold">{mastery.mastered}/{mastery.total} consolidadas</span><span className="font-bold">{mastery.percent}%</span></div>
   <div className="flex h-2 overflow-hidden rounded-full bg-slate-200" aria-label={mastery.mastered+' preguntas consolidadas de '+mastery.total}>{[{n:mastery.mastered,c:'bg-emerald-500'},{n:mastery.due,c:'bg-indigo-500'},{n:mastery.waiting,c:'bg-amber-400'},{n:mastery.reinforce,c:'bg-rose-400'}].map(s=><div key={s.c} className={s.c} style={{width:100*s.n/mastery.total+'%'}}/>)}</div>
   {!compact&&<p className="text-xs">{mastery.fresh} nuevas · {mastery.reinforce} en refuerzo · {mastery.due} por confirmar · {mastery.waiting} esperando</p>}
 </div>;
}
