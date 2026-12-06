import { ReactNode } from 'react';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right';

interface PrimaryActionCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  progressLabel?: string;
  progressValue?: number;
  ctaText: string;
  onAction: () => void;
  variant?: 'indigo' | 'emerald' | 'rose';
  disabled?: boolean;
}

export default function PrimaryActionCard({
  title,
  description,
  icon,
  progressLabel,
  progressValue,
  ctaText,
  onAction,
  variant = 'indigo',
  disabled = false,
}: PrimaryActionCardProps) {
  const colorMap = {
    indigo: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-600',
      cta: 'bg-indigo-600 hover:bg-indigo-700 shadow-glow-indigo',
      progress: 'bg-gradient-to-r from-indigo-500 to-indigo-700',
    },
    emerald: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
      cta: 'bg-emerald-600 hover:bg-emerald-700 shadow-glow-emerald',
      progress: 'bg-gradient-to-r from-emerald-500 to-emerald-700',
    },
    rose: {
      bg: 'bg-rose-50',
      text: 'text-rose-600',
      cta: 'bg-rose-600 hover:bg-rose-700 shadow-glow-rose',
      progress: 'bg-gradient-to-r from-rose-500 to-rose-700',
    },
  };

  const colors = colorMap[variant];

  return (
    <div className="flex h-full flex-col items-start gap-3 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`} aria-hidden="true">{icon}</div>
      <div className="flex-1 space-y-2">
        <h3 className="text-lg font-bold leading-tight tracking-tight text-slate-900">{title}</h3>
        <p className="text-sm leading-relaxed text-slate-600">{description}</p>
        {progressLabel && typeof progressValue === 'number' ? <div className="space-y-2 pt-2">
          <div className="flex justify-between gap-2 text-xs font-medium text-slate-600"><span>{progressLabel}</span><span className={colors.text}>{progressValue}%</span></div>
          <progress className="h-2 w-full accent-indigo-600" value={Math.max(0, Math.min(100, progressValue))} max={100} aria-label={progressLabel}/>
        </div> : null}
      </div>
      <button type="button" onClick={onAction} disabled={disabled} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50">{ctaText}<ArrowRight size={17} aria-hidden="true"/></button>
    </div>
  );
}
