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
}

export default function CoachHero({ onAction, label = 'Sugerencia de hoy', title, description, ctaLabel = 'Empezar por aquí', compact = false, disabled = false, onSecondaryAction, secondaryCtaLabel }: CoachHeroProps) {
  return (
    <section className={`relative overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}`}>
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-indigo-700"><Sparkles size={17} aria-hidden="true"/><span>{label}</span></div>
      <h2 data-home-lcp-title="true" className="max-w-4xl text-[1.45rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">{description}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onAction} disabled={disabled} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:w-auto">{ctaLabel}<ArrowRight size={17} aria-hidden="true"/></button>
        {onSecondaryAction && secondaryCtaLabel ? <button type="button" onClick={onSecondaryAction} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto">{secondaryCtaLabel}</button> : null}
      </div>
    </section>
  );
}
