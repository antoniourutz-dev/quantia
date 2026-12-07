import Route from 'lucide-react/dist/esm/icons/route';
import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import ClipboardList from 'lucide-react/dist/esm/icons/clipboard-list';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard';
import Settings from 'lucide-react/dist/esm/icons/settings';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import { useAppLocale } from '../lib/locale';
import { warmStudentView } from '../features/authenticatedShell/studentViewPreload';
import type { ShellView } from '../features/authenticatedShell/shellTypes';

type MobileTabKey = 'dashboard' | 'gold-learning' | 'test-selection' | 'stats' | 'study' | 'settings';

export default function MobileTabBar({
  active,
  onChange,
  showDashboard,
  goldAllowed = false,
  studyView = 'study-bank',
}: {
  active: MobileTabKey;
  onChange: (next: MobileTabKey) => void;
  showDashboard: boolean;
  goldAllowed?: boolean;
  studyView?: ShellView;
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
    ...(goldAllowed?[{key:'gold-learning' as const,label:'GOLD',Icon:Route}]:[]),
    { key: 'test-selection', label: t('Test', 'Test'), Icon: ClipboardList },
    { key: 'stats', label: t('Estadísticas', 'Estatistikak'), Icon: TrendingUp },
    { key: 'settings', label: t('Ajustes', 'Doikuntzak'), Icon: Settings },
  ];

  const visibleTabs = showDashboard ? tabs : tabs.filter((tab) => tab.key !== 'dashboard');

  return (
    <nav
      aria-label={t('Navegación inferior', 'Beheko nabigazioa')}
      className="q-mobile-nav lg:hidden fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)]"
    >
      <div className="q-mobile-nav-inner mx-auto flex max-w-lg items-center justify-between gap-0.5 px-2">
        {visibleTabs.map(({ key, label, Icon }) => {
          const selected = key === active;
          const warm = () => { if (!selected) warmStudentView(key === 'study' ? studyView : key); };
          return (
            <button
              key={key}
              type="button"
              onPointerEnter={warm}
              onPointerDown={warm}
              onFocus={warm}
              onClick={() => onChange(key)}
              aria-current={selected ? 'page' : undefined}
              aria-label={key==='gold-learning'?'GOLD-LEARNING':undefined}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                selected ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Icon size={20} strokeWidth={selected ? 2.5 : 2} aria-hidden="true" className={selected ? 'rounded-full bg-indigo-100 box-content px-2 py-1' : 'px-2 py-1 box-content'} />
              <span className={`max-w-full truncate text-[10px] leading-tight tracking-normal ${selected ? 'font-semibold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
