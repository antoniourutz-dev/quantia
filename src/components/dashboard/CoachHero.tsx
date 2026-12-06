import Sparkles from 'lucide-react/dist/esm/icons/sparkles';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right';

interface CoachHeroProps {
  onAction: () => void;
  label?: string;
  title: string;
  description: string;
  ctaLabel?: string;
  compact?: boolean;
  disabled?: boolean;
  onSecondaryAction?: () => void;
  secondaryCtaLabel?: string;
  sessionMeta?: string | null;
}

export default function CoachHero({ onAction, label = 'Sugerencia de hoy', title, description, ctaLabel = 'Empezar por aquí', compact = false, disabled = false, onSecondaryAction, secondaryCtaLabel, sessionMeta }: CoachHeroProps) {
  return (
    <section className={`quantia-home-panel quantia-coach-hero relative overflow-hidden ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2"><div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-indigo-700"><Sparkles size={16} className="shrink-0" aria-hidden="true"/><span>{label}</span></div>{sessionMeta && !disabled && <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium tabular-nums text-slate-700" data-testid="home-session-meta">{sessionMeta}</span>}</div>
      <h2 data-home-lcp-title="true" className="max-w-4xl text-[1.4rem] font-bold leading-[1.25] tracking-[-0.025em] text-slate-900 sm:text-[1.8rem] lg:text-[2rem]">{title}</h2>
      <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-600">{description}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={onAction} disabled={disabled} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:w-auto">{ctaLabel}<ArrowRight size={17} aria-hidden="true"/></button>
        {onSecondaryAction && secondaryCtaLabel ? <button type="button" onClick={onSecondaryAction} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto">{secondaryCtaLabel}</button> : null}
      </div>
    </section>
  );
}
