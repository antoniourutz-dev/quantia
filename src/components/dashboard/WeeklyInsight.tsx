import { useAppLocale } from '../../lib/locale';

interface WeeklyInsightProps {
  data: Array<{ name: string; questions: number }>;
  summary: string;
  deltaLabel: string;
}

// The API indexes the rolling window by JS weekday. Always put today on the right.
export default function WeeklyInsight({ data, summary, deltaLabel }: WeeklyInsightProps) {
  const eu = useAppLocale()==='eu';
  const date=new Date();
  const day=date.getDay();
  const ordered=[...data.slice(day+1),...data.slice(0,day+1)];
  const max=Math.max(1,...ordered.map(d=>d.questions));
  const active=ordered.filter(d=>d.questions>0).length;
  return (
    <div className="q-panel q-card-pad space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold text-slate-900">{eu?'Azken zazpi egunak':'Últimos siete días'}</h3>
        <span className="text-sm font-semibold text-indigo-700">{active}/7 {eu?'egun aktibo':'días activos'}</span>
      </div>
      <ol aria-label={eu?'Eguneko galderak':'Preguntas por día'} className="grid grid-cols-7 gap-1">
        {ordered.map(({name,questions},i)=>{
          const today=i===ordered.length-1;
          const when=new Date(date);
          when.setDate(when.getDate()+i-ordered.length+1);
          const title=when.toLocaleDateString(eu?'eu-ES':'es-ES',{weekday:'long',day:'numeric',month:'long'});
          return <li key={i} title={title+' · '+questions} className="flex min-w-0 flex-col items-center gap-1.5">
            <span className="sr-only">{title}</span>
            <b className="text-[11px] tabular-nums text-slate-800">{questions}</b>
            <div className="flex h-24 w-3/4 max-w-9 items-end overflow-hidden rounded-md bg-slate-100" aria-hidden="true">
              <div className={today?'w-full rounded-md bg-indigo-600':'w-full rounded-md bg-indigo-300'} style={{height:questions?Math.max(3,questions/max*100)+'%':'0%'}}/>
            </div>
            <span aria-hidden="true" className={today?'text-xs font-bold text-indigo-700':'text-xs text-slate-600'}>{today?(eu?'Gaur':'Hoy'):name}</span>
          </li>;
        })}
      </ol>
      <p className="text-sm font-semibold text-slate-800">{deltaLabel}</p>
      {summary&&<p className="text-sm leading-relaxed text-slate-600">{summary}</p>}
    </div>
  );
}
