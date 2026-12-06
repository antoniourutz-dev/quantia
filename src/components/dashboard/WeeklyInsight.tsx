import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Lightbulb, TrendingUp } from 'lucide-react';
import { useAppLocale } from '../../lib/locale';

interface WeeklyInsightProps {
  data: Array<{ name: string; questions: number }>;
  summary: string;
  deltaLabel: string;
}

export default function WeeklyInsight({ data, summary, deltaLabel: delta }: WeeklyInsightProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';

  return (
    <div className="bg-white p-5 rounded-[20px] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-6 items-center">

      <div className="flex-1 w-full h-[180px] min-w-0 relative">
        <ResponsiveContainer width="100%" height="100%" className="relative z-10">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }} dy={8} />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: 'rgba(79, 70, 229, 0.05)' }}
              contentStyle={{
                backgroundColor: '#0a0a1a',
                border: 'none',
                borderRadius: '20px',
                color: '#fff',
                padding: '12px 20px',
              }}
              itemStyle={{ color: '#fff', fontWeight: '900', fontSize: '14px' }}
            />
            <Bar dataKey="questions" fill="#4f46e5" radius={[5, 5, 5, 5]} barSize={26}>
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={index === new Date().getDay() - 1 ? '#4f46e5' : '#e2e8f0'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex-1 space-y-3 max-w-lg">
        <div className="inline-flex p-2.5 bg-indigo-50 rounded-xl text-indigo-600">
          <Lightbulb size={20} className="fill-indigo-600/10" />
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-bold text-slate-900 tracking-tight">
            {isBasque ? 'Asteko irakurketa' : 'Lectura de la semana'}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {summary}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm bg-emerald-50 px-3 py-2 rounded-xl w-fit border border-emerald-100">
            <div className="p-1.5 bg-emerald-500 text-white rounded-lg">
              <TrendingUp size={20} />
            </div>
            {delta}
          </div>
          <p className="text-xs font-medium text-slate-500">
            {isBasque ? 'Aste honetako erritmoa' : 'Ritmo de esta semana'}
          </p>
        </div>
      </div>
    </div>
  );
}
