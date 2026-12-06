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
import { useAppLocale, isSingleScopeCurriculum, isLawSelectionCurriculum } from '../../lib/locale';
import type { DailyExamStrategy } from '../../lib/dailyExamStrategy';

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
  onOpenPractice?: () => void;
  studyLabel?: string;
  sessionMeta?: string | null;
  examStrategy?: DailyExamStrategy | null;
  onEditExamDate?: () => void;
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
  onOpenPractice,
  studyLabel,
  sessionMeta,
  examStrategy,
  onEditExamDate,
  priorityAreas = [],
}: DashboardProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const t = useMemo(() => (es: string, eu: string) => (isBasque ? eu : es), [isBasque]);

  const areas = priorityAreas.filter((area) => area.attempts > 0 && area.incorrectAttempts > 0);
  const singleScope = isSingleScopeCurriculum(curriculum) || isLawSelectionCurriculum(curriculum);
  const openPractice = onOpenPractice ?? (() => onStartTest('specific'));

  return (
    <div className="quantia-home mx-auto max-w-7xl space-y-4 pb-4 sm:space-y-5 lg:pb-10" data-testid="original-home">
      <CoachHero label={coachLabel} title={coachTitle} description={coachDescription} ctaLabel={coachCtaLabel}
        onAction={onCoachAction} onSecondaryAction={onOpenStudy} secondaryCtaLabel={studyLabel ?? t('Abrir temario', 'Gai-zerrenda ireki')}
        sessionMeta={sessionMeta} disabled={actionsDisabled}/>

      <section aria-label={t('Accesos rápidos', 'Sarbide azkarrak')} className="grid grid-cols-2 gap-2 sm:gap-3">
        <button type="button" onClick={openPractice} disabled={actionsDisabled}
          className="quantia-home-panel flex min-h-16 w-full items-center gap-2.5 p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 sm:p-4">
          <PlayCircle size={22} className="shrink-0 text-indigo-600" aria-hidden="true"/>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{t('Repaso libre', 'Errepaso librea')}</span><span className="mt-0.5 hidden text-xs text-slate-600 sm:block">{t('Elige cómo entrenar', 'Aukeratu nola entrenatu')}</span></span>
          <ChevronDown className="hidden h-4 w-4 shrink-0 -rotate-90 text-slate-400 sm:block" aria-hidden="true"/>
        </button>
        <button type="button" onClick={onShowStats} disabled={actionsDisabled}
          className="quantia-home-panel flex min-h-16 w-full items-center gap-2.5 p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 sm:p-4">
          <TrendingUp size={22} className="shrink-0 text-indigo-600" aria-hidden="true"/>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{t('Mi progreso', 'Nire aurrerapena')}</span><span className="mt-0.5 hidden text-xs text-slate-600 sm:block">{t('Consulta tu evolución', 'Ikusi zure bilakaera')}</span></span>
          <ChevronDown className="hidden h-4 w-4 shrink-0 -rotate-90 text-slate-400 sm:block" aria-hidden="true"/>
        </button>
      </section>

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:gap-5">
        <section className="quantia-home-panel min-w-0 p-4 sm:p-5" aria-labelledby="home-priority-title" aria-busy={!secondaryHydrated}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="home-priority-title" className="quantia-home-heading">{t('Temas a reforzar', 'Sendotu beharreko gaiak')}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{t('Según tus errores e intentos registrados.', 'Erregistratutako akatsen eta saiakeren arabera.')}</p>
            </div>
            {secondaryHydrated && areas.length > 0 && <button type="button" onClick={onShowStats} disabled={actionsDisabled} className="shrink-0 rounded-lg px-2 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">{t('Diagnóstico', 'Diagnostikoa')}</button>}
          </div>
          {!secondaryHydrated ? (
            <div className="mt-4 space-y-4" aria-hidden="true">{[0,1,2].map(n => <div key={n} className="h-10 rounded-lg bg-slate-100"/>)}</div>
          ) : areas.length > 0 ? (
            <>
              <ul className="mt-3 divide-y divide-slate-100">
                {areas.map((area, index) => {
                  const validRate = area.incorrectAttempts <= area.attempts;
                  const rate = validRate ? Math.round(area.incorrectAttempts / area.attempts * 100) : null;
                  return <li key={area.label + index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-900">{area.label}</p>
                      <p className="mt-1 text-xs tabular-nums text-slate-600">{area.incorrectAttempts} {t('fallos', 'akats')} / {area.attempts} {t('intentos', 'saiakera')}</p>
                    </div>
                    {rate !== null && <div className="text-right">
                      <span className="block text-sm font-semibold tabular-nums text-slate-900">{rate}%</span>
                      <span className="text-[11px] text-slate-600">{t('fallos', 'akatsak')}</span>
                    </div>}
                    {rate !== null && <progress className="quantia-home-progress col-span-2" value={rate} max={100} aria-label={`${area.label}: ${t('porcentaje de fallos', 'akatsen ehunekoa')}`}/>}
                  </li>;
                })}
              </ul>
              <button type="button" onClick={onReviewErrors} disabled={actionsDisabled} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-indigo-700 hover:border-indigo-200 hover:bg-indigo-50 disabled:opacity-50">
                <AlertCircle size={17} aria-hidden="true"/>{t('Repasar mis fallos', 'Nire akatsak errepasatu')}
              </button>
            </>
          ) : (
            <div className="mt-4 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">{t('Construye tu diagnóstico', 'Eraiki zure diagnostikoa')}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{t('No hay áreas de refuerzo registradas. Continúa practicando y mostraremos aquí los temas que necesiten atención.', 'Ez dago sendotu beharreko gairik erregistratuta. Jarraitu praktikatzen eta arreta behar duten gaiak hemen erakutsiko ditugu.')}</p>
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-4">
          <section aria-label={t('Tu progreso', 'Zure aurrerapena')} aria-busy={!secondaryHydrated}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="quantia-home-heading">{t('Tu progreso', 'Zure aurrerapena')}</h2>
              <button type="button" onClick={onShowStats} disabled={actionsDisabled} className="min-h-10 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">{t('Ver estadísticas', 'Estatistikak ikusi')}</button>
            </div>
            {secondaryHydrated ? <ProgressOverview curriculum={curriculum} commonProgress={commonProgress} specificProgress={specificProgress} weeklyQuestions={weeklyQuestions} accuracyRate={accuracyRate} compact/> : (
              <div className="grid grid-cols-2 gap-2.5" aria-hidden="true">
                {Array.from({ length: singleScope ? 3 : 4 }, (_, n) => <div key={n} className="quantia-home-panel h-24 p-3"><div className="h-3 w-16 rounded bg-slate-100"/><div className="mt-4 h-6 w-12 rounded bg-slate-100"/></div>)}
              </div>
            )}
          </section>
          {secondaryHydrated && examStrategy && (
            <section className="quantia-home-panel p-4" aria-label={t('Horizonte del examen', 'Azterketaren epea')} data-testid="home-exam-strategy">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-600">{t('Horizonte del examen', 'Azterketaren epea')}</p>
                  <h2 className="mt-1 text-sm font-semibold text-slate-900">{examStrategy.title}</h2>
                </div>
                {examStrategy.daysRemaining !== null && examStrategy.daysRemaining >= 0 && <span className="shrink-0 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold tabular-nums text-indigo-800">{examStrategy.daysRemaining} {t('días', 'egun')}</span>}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{examStrategy.description}</p>
              {onEditExamDate && (examStrategy.horizon === 'undated' || examStrategy.horizon === 'past') && <button type="button" onClick={onEditExamDate} className="mt-2 min-h-10 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">{t('Configurar fecha del examen', 'Azterketaren data ezarri')}</button>}
            </section>
          )}
        </div>
      </div>

      <button type="button" onClick={() => setMobileExpanded((previous) => !previous)} disabled={!secondaryHydrated} aria-expanded={mobileExpanded} aria-controls="home-extra-detail" className="quantia-home-panel flex min-h-12 w-full items-center justify-between px-4 py-2 text-sm font-semibold text-slate-700 lg:hidden disabled:opacity-50">
        <span>{mobileExpanded ? t('Ocultar evolución y actividades', 'Ezkutatu bilakaera eta jarduerak') : t('Ver evolución y actividades', 'Ikusi bilakaera eta jarduerak')}</span>
        <ChevronDown className={`h-5 w-5 transition-transform ${mobileExpanded ? 'rotate-180' : ''}`} aria-hidden="true"/>
      </button>

      {secondaryHydrated && (
        <div id="home-extra-detail" className={`space-y-5 ${mobileExpanded ? 'block' : 'hidden lg:block'}`}>
          <section aria-label={t('Entrenamiento recomendado', 'Gomendatutako entrenamendua')}>
            <h2 className="quantia-home-heading mb-3">{t('Continúa tu preparación', 'Jarraitu zure prestakuntza')}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <PrimaryActionCard title={primaryCardTitle} description={primaryCardDescription} icon={<BookOpen size={22}/>} progressLabel={primaryCardProgressLabel} progressValue={primaryCardProgressValue} ctaText={primaryCardCtaLabel} onAction={onPrimaryCardAction} variant="indigo" disabled={actionsDisabled}/>
              {areas.length > 0 && <PrimaryActionCard title={weakTitle} description={weakDescription} icon={<AlertCircle size={22}/>} ctaText={weakCardCtaLabel} onAction={onWeakCardAction} variant="rose" disabled={actionsDisabled}/>}
            </div>
          </section>
          <section aria-label={t('Lo que llevas esta semana', 'Aste honetako mugimendua')}>
            <h2 className="quantia-home-heading mb-3 flex items-center gap-2"><TrendingUp size={16} aria-hidden="true"/>{t('Lo que llevas esta semana', 'Aste honetako mugimendua')}</h2>
            <Suspense fallback={<div className="quantia-home-panel h-40"/>}>
              <WeeklyInsight data={weeklyInsightData} summary={weeklyInsightSummary} deltaLabel={weeklyInsightDelta}/>
            </Suspense>
          </section>
          <section aria-label={t('Más acciones', 'Ekintza gehiago')}>
            <h2 className="quantia-home-heading mb-3 flex items-center gap-2"><Sparkles size={16} aria-hidden="true"/>{t('Más acciones', 'Ekintza gehiago')}</h2>
            <SecondaryActions onSimulation={openPractice} onStats={onShowStats} onWeakAreas={onReviewErrors} weakAreasBadge={weakAreasBadge}/>
          </section>
        </div>
      )}
    </div>
  );
}
