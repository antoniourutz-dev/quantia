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

const TONE_STYLES: Record<
  NonNullable<TodayPlanStripProps['tone']>,
  {
    containerBorder: string;
    eyebrowBadge: string;
    ctaButton: string;
  }
> = {
  rescue: {
    containerBorder: 'border-amber-400/25',
    eyebrowBadge: 'bg-amber-500/15 text-amber-200 border-amber-400/25',
    ctaButton: 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-amber-950/30',
  },
  protect: {
    containerBorder: 'border-sky-400/25',
    eyebrowBadge: 'bg-sky-500/15 text-sky-200 border-sky-400/25',
    ctaButton: 'bg-sky-400 text-slate-950 hover:bg-sky-300 shadow-sky-950/30',
  },
  build: {
    containerBorder: 'border-indigo-400/25',
    eyebrowBadge: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
    ctaButton: 'bg-indigo-500 text-white hover:bg-indigo-400 shadow-indigo-950/40',
  },
  push: {
    containerBorder: 'border-emerald-400/25',
    eyebrowBadge: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/25',
    ctaButton: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 shadow-emerald-950/30',
  },
  maintain: {
    containerBorder: 'border-indigo-400/20',
    eyebrowBadge: 'bg-white/10 text-indigo-200 border-white/15',
    ctaButton: 'bg-white text-slate-950 hover:bg-indigo-50 shadow-slate-950/30',
  },
};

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
  const styles = TONE_STYLES[tone] ?? TONE_STYLES.maintain;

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
      className={`rounded-2xl border bg-gradient-to-r from-[#0a0a1a] via-slate-900 to-indigo-950 p-4 text-white shadow-sm sm:px-5 ${styles.containerBorder}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
          <Sparkles size={15} className="text-indigo-300" aria-hidden="true" />
          {eyebrow}
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-300">
          <span data-testid="today-plan-streak" className="inline-flex items-center gap-1">
            <Flame size={14} className={safeStreak > 0 ? 'text-amber-400' : 'text-slate-400'} aria-hidden="true" />
            {streakLabel}
          </span>
          {examStrategy ? (
            <span data-testid="today-plan-strategy" data-horizon={examStrategy.horizon} className="inline-flex items-center gap-1">
              <CalendarDays size={14} className="text-indigo-300" aria-hidden="true" />
              {dateLabel ?? (needsDate && onEditExamDate ? (
                <button type="button" disabled={blocked} onClick={onEditExamDate} className="underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:opacity-50">
                  {editDateLabel}
                </button>
              ) : examStrategy.title)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          {firstDiagnostic ? <p className="text-sm font-semibold">{title}</p> : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {sessionMetaLabel ? (
              <span data-testid="today-plan-session-meta" className="text-sm font-bold text-white">{sessionMetaLabel}</span>
            ) : null}
            {goals.length > 0 ? (
              <div data-testid="today-plan-goals" aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {goals.map((goal) => (
                  <span key={goal.kind} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200">
                    {goal.kind === 'review' ? <RefreshCw size={14} className="text-emerald-300 shrink-0" aria-hidden="true" /> : <BookOpen size={14} className="text-indigo-300 shrink-0" aria-hidden="true" />}
                    {goal.count} {shortGoal(goal.kind)}
                  </span>
                ))}
              </div>
            ) : srsBreakdownLabel ? (
              <span data-testid="today-plan-srs-meta" className="text-xs text-slate-300">{srsBreakdownLabel}</span>
            ) : null}
          </div>
          {onDurationChange ? (
            <div role="group" aria-label={isBasque ? 'Saioaren iraupena' : 'Duración de la sesión'} className="flex flex-wrap gap-1.5">
              {([null, ...DAILY_DURATION_OPTIONS] as const).map((value) => (
                <button key={value ?? 'auto'} type="button" aria-pressed={durationMinutes === value}
                  disabled={blocked} onClick={() => onDurationChange(value)}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:opacity-50 ${durationMinutes === value ? 'border-white bg-white text-slate-950' : 'border-white/20 bg-white/5 text-slate-100 hover:bg-white/15'}`}>
                  {value === null ? (isBasque ? 'Automatikoa' : 'Automático') : `${value} min`}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
          {secondaryCtaLabel && onSecondaryAction ? (
            <button type="button" onClick={onSecondaryAction} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">
              <BookOpen size={16} aria-hidden="true" />{secondaryCtaLabel}
            </button>
          ) : null}
          <button type="button" data-testid="today-plan-start" disabled={blocked} aria-busy={launching} onClick={onStartPlan}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-60 ${styles.ctaButton}`}>
            {launching ? (isBasque ? 'Saioa prestatzen…' : 'Preparando sesión…') : firstDiagnostic ? ctaLabel : (isBasque ? 'Entrenamendua hasi' : 'Empezar entrenamiento')}
            {launching ? <Loader2 size={17} className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <details className="group mt-2 border-t border-white/10 pt-2" data-testid="today-plan-details">
        <summary className="flex min-h-[32px] cursor-pointer list-none items-center gap-1 text-xs font-medium text-indigo-200 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 [&::-webkit-details-marker]:hidden">
          {isBasque ? 'Zergatik plan hau?' : '¿Por qué este plan?'}
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-2 pb-1 pt-1 text-xs leading-relaxed text-slate-300">
          {examStrategy ? (
            <div>
              <p className="font-semibold text-white">{examStrategy.title}</p>
              <p>{examStrategy.description}</p>
              {!needsDate && onEditExamDate ? (
                <button type="button" disabled={blocked} onClick={onEditExamDate} className="mt-1 underline underline-offset-2 text-indigo-200 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:opacity-50">{editDateLabel}</button>
              ) : null}
            </div>
          ) : null}
          {goals.map((goal) => (
            <div key={goal.kind}>
              <p className="font-semibold text-white">{goal.count} · {goal.title}</p>
              <p className="break-words">{goal.description}</p>
            </div>
          ))}
          {goals.length > 0 ? <p>{isBasque ? 'Aurreikusitako banaketa; galderen erabilgarritasunaren arabera alda daiteke.' : 'Distribución prevista; puede variar según las preguntas disponibles.'}</p> : null}
          {onDurationChange ? <p>{isBasque ? 'Iraupena orientagarria da, ez denbora-muga bat.' : 'La duración es orientativa, no un límite de tiempo.'}</p> : null}
          <p className="font-semibold text-white">{title}</p>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </details>
    </section>
  );
}
