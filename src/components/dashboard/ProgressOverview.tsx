import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import Target from 'lucide-react/dist/esm/icons/target';
import BarChart3 from 'lucide-react/dist/esm/icons/bar-chart-3';
import Activity from 'lucide-react/dist/esm/icons/activity';
import { useAppLocale } from '../../lib/locale';
import { formatSyllabusLabel } from '../../types';

interface ProgressOverviewProps {
  curriculum: string;
  commonProgress: number | null;
  specificProgress: number | null;
  weeklyQuestions: number;
  accuracyRate: number | null;
}

export default function ProgressOverview({
  curriculum,
  commonProgress,
  specificProgress,
  weeklyQuestions,
  accuracyRate,
}: ProgressOverviewProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const stats = [
    {
      label: formatSyllabusLabel('common', locale, { curriculum, variant: 'summary' }),
      value: commonProgress == null ? '-' : `${commonProgress}%`,
      icon: BarChart3,
      bgColor: 'bg-indigo-50',
      textColor: 'text-indigo-600',
    },
    {
      label: formatSyllabusLabel('specific', locale, { curriculum, variant: 'summary' }),
      value: specificProgress == null ? '-' : `${specificProgress}%`,
      icon: Target,
      bgColor: 'bg-emerald-50',
      textColor: 'text-emerald-600',
    },
    {
      label: isBasque ? 'Aste honetan' : 'Esta semana',
      value: weeklyQuestions,
      icon: Activity,
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600',
    },
    {
      label: isBasque ? 'Azken doitasuna' : 'Acierto reciente',
      value: accuracyRate == null ? '-' : `${accuracyRate}%`,
      icon: TrendingUp,
      bgColor: 'bg-rose-50',
      textColor: 'text-rose-600',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex min-w-0 flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex items-center gap-2"><stat.icon size={16} className="shrink-0 text-slate-500" aria-hidden="true"/><p className="text-xs font-medium leading-snug text-slate-600">{stat.label}</p></div>
          <p className="text-2xl font-bold tabular-nums tracking-tight text-slate-900">{stat.value}</p>
        </div>
      ))}
    </div>
  );
}
