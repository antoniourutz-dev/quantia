import Summit from '../features/kuantia3/Summit';
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, Flame, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { DAILY_DURATION_OPTIONS, type DailyDuration } from '../lib/dailyDuration';
import type { DailyPlanGoal } from '../lib/dailyPlanGoals';
import type { DailyExamStrategy } from '../lib/dailyExamStrategy';
import { useAppLocale } from '../lib/locale';

export interface TodayPlanStripProps {
  streakDays: number;
  hydrated: boolean;
  disabled?: boolean;
  launching?: boolean;
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  sessionMetaLabel?: string | null;
  srsBreakdownLabel?: string | null;
  goals?: DailyPlanGoal[];
  examStrategy?: DailyExamStrategy | null;
  onEditExamDate?: () => void;
  ctaLabel: string;
  secondaryCtaLabel?: string | null;
  onSecondaryAction?: (() => void) | null;
  tone?: 'rescue' | 'protect' | 'build' | 'push' | 'maintain';
  onStartPlan: () => void;
  durationMinutes?: DailyDuration | null;
  onDurationChange?: (value: DailyDuration | null) => void;
  locale?: 'es' | 'eu';
}

export default function TodayPlanStrip({
  streakDays,
  hydrated,
  disabled = false,
  launching = false,
  eyebrow,
  title,
  subtitle = null,
  sessionMetaLabel = null,
  srsBreakdownLabel = null,
  goals = [],
  examStrategy = null,
  onEditExamDate,
  ctaLabel,
  secondaryCtaLabel = null,
  onSecondaryAction = null,
  tone = 'maintain',
  onStartPlan,
  durationMinutes = null,
  onDurationChange,
  locale,
}: TodayPlanStripProps) {
  const contextLocale = useAppLocale();
  const isBasque = (locale ?? contextLocale) === 'eu';
  const blocked = disabled || launching || !hydrated;
  const safeStreak = Number.isFinite(streakDays) ? Math.max(0, Math.floor(streakDays)) : 0;

  const streakLabel =
    safeStreak > 0
      ? isBasque
        ? `${safeStreak} egun`
        : `${safeStreak} ${safeStreak === 1 ? 'día' : 'días'}`
      : isBasque
        ? '0 egun · Hasi gaur'
        : '0 días · Empieza hoy';

  const firstDiagnostic = Boolean(secondaryCtaLabel && onSecondaryAction);
  const dateLabel = examStrategy?.daysRemaining != null && examStrategy.daysRemaining >= 0
    ? examStrategy.daysRemaining === 0
      ? (isBasque ? 'Azterketa gaur' : 'Examen hoy')
      : examStrategy.daysRemaining === 1
        ? (isBasque ? 'Azterketa bihar' : 'Examen mañana')
        : (isBasque ? `${examStrategy.daysRemaining} egun falta dira` : `${examStrategy.daysRemaining} días para el examen`)
    : null;
  const needsDate = examStrategy?.horizon === 'undated' || examStrategy?.horizon === 'past';
  const editDateLabel = examStrategy?.horizon === 'undated'
    ? (isBasque ? 'Ezarri azterketaren data' : 'Indicar fecha del examen')
    : (isBasque ? 'Aldatu azterketaren data' : 'Modificar fecha del examen');
  const shortGoal = (kind: DailyPlanGoal['kind']) => kind === 'review'
    ? (isBasque ? 'Errepasoa' : 'Repaso')
    : kind === 'focus'
      ? (isBasque ? 'Sendotzea' : 'Refuerzo')
      : (isBasque ? 'Praktika' : 'Práctica');

  return (
    <section
      aria-label={eyebrow}
      data-testid="today-plan-strip"
      data-hydrated={hydrated ? 'true' : 'false'}
      data-tone={tone}
      className="q-panel q-card-pad q-daily-plan"
    >
      <Summit/>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Sparkles size={15} className="text-indigo-600" aria-hidden="true" />
          {eyebrow}
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
          <span data-testid="today-plan-streak" className="inline-flex items-center gap-1">
            <Flame size={14} className={safeStreak > 0 ? 'text-amber-600' : 'text-slate-400'} aria-hidden="true" />
            {streakLabel}
          </span>
          {examStrategy ? (
            <span data-testid="today-plan-strategy" data-horizon={examStrategy.horizon} className="inline-flex items-center gap-1">
              <CalendarDays size={14} className="text-indigo-600" aria-hidden="true" />
              {dateLabel ?? (needsDate && onEditExamDate ? (
                <button type="button" disabled={blocked} onClick={onEditExamDate} className="underline underline-offset-2 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:opacity-50">
                  {editDateLabel}
                </button>
              ) : examStrategy.title)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        <div className="min-w-0 flex-1 space-y-2.5">
          <h3 data-home-lcp-title="true" className="q-daily-title">{title}</h3>
          {subtitle && <p className="text-sm leading-relaxed text-slate-600">{subtitle}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {sessionMetaLabel ? (
              <span data-testid="today-plan-session-meta" className="text-sm font-bold text-slate-900">{sessionMetaLabel}</span>
            ) : null}
            {goals.length > 0 ? (
              <div data-testid="today-plan-goals" aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {goals.map((goal) => (
                  <span key={goal.kind} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    {goal.kind === 'review' ? <RefreshCw size={14} className="text-emerald-700 shrink-0" aria-hidden="true" /> : <BookOpen size={14} className="text-indigo-600 shrink-0" aria-hidden="true" />}
                    {goal.count} {shortGoal(goal.kind)}
                  </span>
                ))}
              </div>
            ) : srsBreakdownLabel ? (
              <span data-testid="today-plan-srs-meta" className="text-xs text-slate-600">{srsBreakdownLabel}</span>
            ) : null}
          </div>
          {onDurationChange ? (
            <div role="group" aria-label={isBasque ? 'Saioaren iraupena' : 'Duración de la sesión'} className="flex flex-wrap gap-1.5">
              {([null, ...DAILY_DURATION_OPTIONS] as const).map((value) => (
                <button key={value ?? 'auto'} type="button" aria-pressed={durationMinutes === value}
                  disabled={blocked} onClick={() => onDurationChange(value)}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:opacity-50 ${durationMinutes === value ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                  {value === null ? (isBasque ? 'Automatikoa' : 'Automático') : `${value} min`}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
          {secondaryCtaLabel && onSecondaryAction ? (
            <button type="button" onClick={onSecondaryAction} className="q-button q-button--secondary inline-flex items-center justify-center gap-2 px-4 py-2 text-sm">
              <BookOpen size={16} aria-hidden="true" />{secondaryCtaLabel}
            </button>
          ) : null}
          <button type="button" data-testid="today-plan-start" disabled={blocked} aria-busy={launching} onClick={onStartPlan}
            className="q-button q-button--primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm">
            {launching ? (isBasque ? 'Saioa prestatzen…' : 'Preparando sesión…') : firstDiagnostic ? ctaLabel : (isBasque ? 'Entrenamendua hasi' : 'Empezar entrenamiento')}
            {launching ? <Loader2 size={17} className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <details className="group mt-2 border-t border-slate-200 pt-2" data-testid="today-plan-details">
        <summary className="flex min-h-[32px] cursor-pointer list-none items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 [&::-webkit-details-marker]:hidden">
          {isBasque ? 'Zergatik plan hau?' : '¿Por qué este plan?'}
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-2 pb-1 pt-1 text-xs leading-relaxed text-slate-600">
          {examStrategy ? (
            <div>
              <p className="font-semibold text-slate-900">{examStrategy.title}</p>
              <p>{examStrategy.description}</p>
              {!needsDate && onEditExamDate ? (
                <button type="button" disabled={blocked} onClick={onEditExamDate} className="mt-1 underline underline-offset-2 text-indigo-700 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:opacity-50">{editDateLabel}</button>
              ) : null}
            </div>
          ) : null}
          {goals.map((goal) => (
            <div key={goal.kind}>
              <p className="font-semibold text-slate-900">{goal.count} · {goal.title}</p>
              <p className="break-words">{goal.description}</p>
            </div>
          ))}
          {goals.length > 0 ? <p>{isBasque ? 'Aurreikusitako banaketa; galderen erabilgarritasunaren arabera alda daiteke.' : 'Distribución prevista; puede variar según las preguntas disponibles.'}</p> : null}
          {onDurationChange ? <p>{isBasque ? 'Iraupena orientagarria da, ez denbora-muga bat.' : 'La duración es orientativa, no un límite de tiempo.'}</p> : null}
        </div>
      </details>
    </section>
  );
}
