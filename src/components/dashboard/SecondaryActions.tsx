import { ReactNode } from 'react';
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle';
import PlayCircle from 'lucide-react/dist/esm/icons/play-circle';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import { useAppLocale } from '../../lib/locale';

interface SecondaryActionItemProps {
  label: string;
  icon: ReactNode;
  onAction: () => void;
  badge?: string;
}

function SecondaryActionItem({ label, icon, onAction, badge }: SecondaryActionItemProps) {
  return (
    <button
      onClick={onAction}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-slate-50 group"
    >
      <div className="p-2 bg-slate-50 text-slate-500 rounded-lg group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
        {icon}
      </div>
      <div className="flex-1 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-700">{label}</span>
        {badge ? (
          <span className="px-2 py-1 bg-rose-50 text-rose-700 text-xs font-semibold rounded-md">
            {badge}
          </span>
        ) : null}
      </div>
    </button>
  );
}

interface SecondaryActionsProps {
  onSimulation: () => void;
  onStats: () => void;
  onWeakAreas: () => void;
  weakAreasBadge?: string;
}

export default function SecondaryActions({
  onSimulation,
  onStats,
  onWeakAreas,
  weakAreasBadge,
}: SecondaryActionsProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      <SecondaryActionItem
        label={isBasque ? 'Bloke libre bat' : 'Entrenar un bloque'}
        icon={<PlayCircle size={24} />}
        onAction={onSimulation}
      />
      <SecondaryActionItem
        label={isBasque ? 'Nola zoazen' : 'Ver cómo vas'}
        icon={<TrendingUp size={24} />}
        onAction={onStats}
      />
      <SecondaryActionItem
        label={isBasque ? 'Berriz hartu beharrekoa' : 'Lo que te conviene revisar'}
        icon={<AlertCircle size={24} />}
        onAction={onWeakAreas}
        badge={weakAreasBadge}
      />
    </div>
  );
}
