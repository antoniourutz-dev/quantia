import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import ClipboardList from 'lucide-react/dist/esm/icons/clipboard-list';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard';
import Settings from 'lucide-react/dist/esm/icons/settings';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import { useAppLocale } from '../lib/locale';

type MobileTabKey = 'dashboard' | 'test-selection' | 'stats' | 'study' | 'settings';

export default function MobileTabBar({
  active,
  onChange,
  showDashboard,
}: {
  active: MobileTabKey;
  onChange: (next: MobileTabKey) => void;
  showDashboard: boolean;
}) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);

  const tabs: Array<{
    key: MobileTabKey;
    label: string;
    Icon: typeof LayoutDashboard;
  }> = [
    { key: 'dashboard', label: t('Inicio', 'Hasiera'), Icon: LayoutDashboard },
    { key: 'study', label: t('Estudio', 'Ikasketa'), Icon: BookOpen },
    { key: 'test-selection', label: t('Test', 'Test'), Icon: ClipboardList },
    { key: 'stats', label: t('Estadísticas', 'Estatistikak'), Icon: TrendingUp },
    { key: 'settings', label: t('Ajustes', 'Doikuntzak'), Icon: Settings },
  ];

  const visibleTabs = showDashboard ? tabs : tabs.filter((tab) => tab.key !== 'dashboard');

  return (
    <nav
      aria-label={t('Navegación inferior', 'Beheko nabigazioa')}
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex h-[52px] max-w-md items-center justify-between px-2">
        {visibleTabs.map(({ key, label, Icon }) => {
          const selected = key === active;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={selected ? 'page' : undefined}
              className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 transition-all ${
                selected ? 'text-indigo-600' : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Icon size={20} strokeWidth={selected ? 2.5 : 2} className={selected ? 'scale-110 mb-0.5' : 'mb-0.5'} />
              <span className={`text-[10px] tracking-tight ${selected ? 'font-black' : 'font-bold'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
