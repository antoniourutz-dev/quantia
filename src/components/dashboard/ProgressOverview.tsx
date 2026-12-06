import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import Target from 'lucide-react/dist/esm/icons/target';
import BarChart3 from 'lucide-react/dist/esm/icons/bar-chart-3';
import Activity from 'lucide-react/dist/esm/icons/activity';
import { useAppLocale, isUnifiedSyllabusCurriculum } from '../../lib/locale';
import { formatSyllabusLabel } from '../../types';

interface ProgressOverviewProps {
  curriculum: string;
  totalProgress?: number | null;
  commonProgress: number | null;
  specificProgress: number | null;
  weeklyQuestions: number;
  accuracyRate: number | null;
  compact?: boolean;
}

export default function ProgressOverview({
  curriculum,
  totalProgress = null,
  commonProgress,
  specificProgress,
  weeklyQuestions,
  accuracyRate,
  compact = false,
}: ProgressOverviewProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const singleScope = isUnifiedSyllabusCurriculum(curriculum);
  const stats = [
    {
      label: isBasque ? 'Gai-zerrenda landua' : 'Temario trabajado',
      scope: 'all',
      progress: totalProgress,
      value: totalProgress == null ? '—' : `${totalProgress}%`,
      icon: Target,
    },
    {
      label: formatSyllabusLabel('common', locale, { curriculum, variant: 'summary' }),
      scope: 'common',
      progress: commonProgress,
      value: commonProgress == null ? '—' : `${commonProgress}%`,
      icon: BarChart3,
      bgColor: 'bg-indigo-50',
      textColor: 'text-indigo-600',
    },
    {
      label: formatSyllabusLabel('specific', locale, { curriculum, variant: 'summary' }),
      scope: 'specific',
      progress: specificProgress,
      value: specificProgress == null ? '—' : `${specificProgress}%`,
      icon: Target,
      bgColor: 'bg-emerald-50',
      textColor: 'text-emerald-600',
    },
    {
      label: isBasque ? 'Azken 7 egunetako galderak' : 'Preguntas · últimos 7 días',
      scope: null,
      progress: null,
      value: weeklyQuestions,
      icon: Activity,
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600',
    },
    {
      label: isBasque ? 'Azken doitasuna' : 'Acierto reciente',
      scope: null,
      progress: null,
      value: accuracyRate == null ? '—' : `${accuracyRate}%`,
      icon: TrendingUp,
      bgColor: 'bg-rose-50',
      textColor: 'text-rose-600',
    },
  ].filter((stat) => stat.scope === null || (singleScope ? stat.scope === 'all' : stat.scope !== 'all'));

  return (
    <div className={`grid grid-cols-2 q-layout-gap ${compact ? '' : singleScope ? 'sm:grid-cols-3' : 'md:grid-cols-4'}`}>
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`q-panel q-card-pad flex min-w-0 flex-col gap-2 ${stat.scope === 'all' ? compact ? 'col-span-2' : 'col-span-2 sm:col-span-1' : ''}`}
        >
          <div className="flex items-center gap-2"><stat.icon size={16} className="shrink-0 text-slate-500" aria-hidden="true"/><p className="text-xs font-medium leading-snug text-slate-600">{stat.label}</p></div>
          <p className="q-stat-number">{stat.value}</p>
          {typeof stat.progress === 'number' && Number.isFinite(stat.progress) && <progress className="q-progress" value={Math.max(0, Math.min(100, stat.progress))} max={100} aria-label={stat.label}/>}
          {stat.scope && <span className="text-[11px] leading-snug text-slate-500">{isBasque ? 'Landutako galderen ehunekoa' : 'Cobertura de preguntas del banco'}</span>}
        </div>
      ))}
    </div>
  );
}
