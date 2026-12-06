import { Suspense, lazy, useMemo, useState } from 'react';
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle';
import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import PlayCircle from 'lucide-react/dist/esm/icons/play-circle';
import Sparkles from 'lucide-react/dist/esm/icons/sparkles';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import CoachHero from './CoachHero';
import ProgressOverview from './ProgressOverview';
import PrimaryActionCard from './PrimaryActionCard';
import SecondaryActions from './SecondaryActions';
import { SyllabusType } from '../../types';
import { useAppLocale } from '../../lib/locale';

const WeeklyInsight = lazy(() => import('./WeeklyInsight'));

interface DashboardProps {
  curriculum: string;
  secondaryHydrated?: boolean;
  actionsDisabled?: boolean;
  coachLabel: string;
  coachTitle: string;
  coachDescription: string;
  coachCtaLabel: string;
  commonProgress: number | null;
  specificProgress: number | null;
  weeklyQuestions: number;
  accuracyRate: number | null;
  primaryCardTitle: string;
  primaryCardDescription: string;
  primaryCardCtaLabel: string;
  primaryCardProgressLabel?: string;
  primaryCardProgressValue?: number;
  weakTitle: string;
  weakDescription: string;
  weakCardCtaLabel: string;
  weakAreasBadge?: string;
  weeklyInsightData: Array<{ name: string; questions: number }>;
  weeklyInsightSummary: string;
  weeklyInsightDelta: string;
  onCoachAction: () => void;
  onPrimaryCardAction: () => void;
  onWeakCardAction: () => void;
  onStartTest: (syllabus: SyllabusType) => void;
  onShowStats: () => void;
  onReviewErrors: () => void;
  onOpenStudy?: () => void;
  priorityAreas?: Array<{ label: string; attempts: number; incorrectAttempts: number }>;
}

export default function Dashboard({
  curriculum,
  secondaryHydrated = true,
  actionsDisabled = false,
  coachLabel,
  coachTitle,
  coachDescription,
  coachCtaLabel,
  commonProgress,
  specificProgress,
  weeklyQuestions,
  accuracyRate,
  primaryCardTitle,
  primaryCardDescription,
  primaryCardCtaLabel,
  primaryCardProgressLabel,
  primaryCardProgressValue,
  weakTitle,
  weakDescription,
  weakCardCtaLabel,
  weakAreasBadge,
  weeklyInsightData,
  weeklyInsightSummary,
  weeklyInsightDelta,
  onCoachAction,
  onPrimaryCardAction,
  onWeakCardAction,
  onStartTest,
  onShowStats,
  onReviewErrors,
  onOpenStudy,
  priorityAreas = [],
}: DashboardProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const t = useMemo(() => (es: string, eu: string) => (isBasque ? eu : es), [isBasque]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 pb-8 sm:space-y-5 lg:pb-12">
      <CoachHero label={coachLabel} title={coachTitle} description={coachDescription} ctaLabel={coachCtaLabel}
        onAction={onCoachAction} onSecondaryAction={onOpenStudy} secondaryCtaLabel={t('Abrir temario', 'Gai-zerrenda ireki')} disabled={actionsDisabled}/>

      <section aria-label={t('Tu progreso', 'Zure aurrerapena')} aria-busy={!secondaryHydrated}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">{t('Tu progreso', 'Zure aurrerapena')}</h2>
          <button type="button" onClick={onShowStats} disabled={actionsDisabled} className="min-h-10 rounded-lg px-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">{t('Ver estadísticas', 'Estatistikak ikusi')}</button>
        </div>
        {secondaryHydrated ? <ProgressOverview curriculum={curriculum} commonProgress={commonProgress} specificProgress={specificProgress} weeklyQuestions={weeklyQuestions} accuracyRate={accuracyRate}/> : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 rounded-2xl border border-slate-200 bg-white p-4"><div className="h-3 w-24 rounded bg-slate-100"/><div className="mt-4 h-6 w-12 rounded bg-slate-100"/></div>)}
          </div>
        )}
      </section>

      {secondaryHydrated && (
        <section className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="home-priority-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="home-priority-title" className="text-base font-semibold text-slate-900">{t('Temas prioritarios hoy', 'Gaurko lehentasunezko gaiak')}</h2>
            <button type="button" onClick={onShowStats} disabled={actionsDisabled} className="min-h-10 rounded-lg px-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">{t('Ver diagnóstico', 'Diagnostikoa ikusi')}</button>
          </div>
          {priorityAreas.length > 0 ? (
            <ul className="mt-1 divide-y divide-slate-100">
              {priorityAreas.map((area, index) => (
                <li key={area.label + index} className="flex items-center gap-3 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><BookOpen size={17} aria-hidden="true"/></div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-slate-900">{area.label}</p>
                    <p className="text-xs text-slate-500">{area.incorrectAttempts} {t('errores registrados', 'erregistratutako akatsak')} · {area.attempts} {t('intentos', 'saiakera')}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm leading-relaxed text-slate-600">{t('Aún no hay áreas prioritarias registradas. El diagnóstico se actualizará con tu práctica.', 'Oraindik ez dago lehentasunezko gairik. Diagnostikoa praktikarekin eguneratuko da.')}</p>}
        </section>
      )}

      <button type="button" onClick={() => onStartTest('specific')} disabled={actionsDisabled} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-slate-50 disabled:opacity-50">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><PlayCircle size={21} aria-hidden="true"/></span>
          <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{t('Repaso libre', 'Errepaso librea')}</span><span className="block text-xs text-slate-500">{t('Elige cómo entrenar', 'Aukeratu nola entrenatu')}</span></span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 -rotate-90 text-slate-400" aria-hidden="true"/>
      </button>

      <button type="button" onClick={() => setMobileExpanded((previous) => !previous)} disabled={!secondaryHydrated} aria-expanded={mobileExpanded} aria-controls="home-extra-detail" className="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 lg:hidden disabled:opacity-50">
        <span>{mobileExpanded ? t('Ver menos', 'Gutxiago ikusi') : t('Ver detalle', 'Xehetasunak ikusi')}</span>
        <ChevronDown className={`h-5 w-5 transition-transform ${mobileExpanded ? 'rotate-180' : ''}`} aria-hidden="true"/>
      </button>

      {secondaryHydrated && (
        <div id="home-extra-detail" className={`space-y-5 ${mobileExpanded ? 'block' : 'hidden lg:block'}`}>
          <section aria-label={t('Entrenamiento recomendado', 'Gomendatutako entrenamendua')}>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">{t('Continúa tu preparación', 'Jarraitu zure prestakuntza')}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <PrimaryActionCard title={primaryCardTitle} description={primaryCardDescription} icon={<BookOpen size={22}/>} progressLabel={primaryCardProgressLabel} progressValue={primaryCardProgressValue} ctaText={primaryCardCtaLabel} onAction={onPrimaryCardAction} variant="indigo" disabled={actionsDisabled}/>
              <PrimaryActionCard title={weakTitle} description={weakDescription} icon={<AlertCircle size={22}/>} ctaText={weakCardCtaLabel} onAction={onWeakCardAction} variant="rose" disabled={actionsDisabled}/>
            </div>
          </section>
          <section aria-label={t('Lo que llevas esta semana', 'Aste honetako mugimendua')}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><TrendingUp size={16} aria-hidden="true"/>{t('Lo que llevas esta semana', 'Aste honetako mugimendua')}</h2>
            <Suspense fallback={<div className="h-40 rounded-[20px] border border-slate-200 bg-white"/>}>
              <WeeklyInsight data={weeklyInsightData} summary={weeklyInsightSummary} deltaLabel={weeklyInsightDelta}/>
            </Suspense>
          </section>
          <section aria-label={t('Más acciones', 'Ekintza gehiago')}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><Sparkles size={16} aria-hidden="true"/>{t('Más acciones', 'Ekintza gehiago')}</h2>
            <SecondaryActions onSimulation={() => onStartTest('specific')} onStats={onShowStats} onWeakAreas={onReviewErrors} weakAreasBadge={weakAreasBadge}/>
          </section>
        </div>
      )}
    </div>
  );
}
