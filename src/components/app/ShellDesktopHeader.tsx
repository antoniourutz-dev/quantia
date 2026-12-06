import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import Trophy from 'lucide-react/dist/esm/icons/trophy';
import type { ShellView as View } from '../../features/authenticatedShell/shellTypes';

type ShellDesktopHeaderProps = {
  currentView: View;
  titleOverride?: string;
  isTestSelectionView: boolean;
  isStudyView: boolean;
  userEmail: string | undefined;
  username?: string | null;
  dataLoading: boolean;
  syncingSession: boolean;
  headerStatus: {
    dotClass: string;
    readingLabel: string;
    readinessLabel: string;
  };
  activeCurriculumLabel: string;
  onOpenSidebar: () => void;
  t: (es: string, eu: string) => string;
};

export default function ShellDesktopHeader({
  currentView,
  titleOverride,
  isTestSelectionView,
  isStudyView,
  userEmail,
  username,
  dataLoading,
  syncingSession,
  headerStatus,
  activeCurriculumLabel,
  t,
}: ShellDesktopHeaderProps) {
  if (
    currentView === 'admin-dashboard' ||
    currentView === 'admin-students' ||
    currentView === 'admin-questions' ||
    currentView === 'admin-catalogs' || currentView === 'admin-audio' ||
    currentView === 'admin-quality' ||
    currentView === 'telemetry'
  ) {
    return null;
  }

  const displayName =
    (username && username.trim()) ||
    userEmail?.split('@')[0]?.trim() ||
    t('Opositor', 'Oposiziogilea');

  const title = titleOverride ?? (
    currentView === 'dashboard'
      ? `${t('Hola', 'Kaixo')}, ${displayName}`
      : currentView === 'study-memory'
        ? 'Memoria'
        : currentView === 'study-bank'
        ? t('Estudio', 'Ikasketa')
        : currentView === 'study'
          ? t('Estudio guiado', 'Ikasketa gidatua')
          : currentView === 'study-notes'
            ? t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak')
            : currentView === 'study-topics'
              ? t('Temario y recursos', 'Gai-zerrenda eta baliabideak')
              : currentView === 'study-audio'
                ? 'Kuantia Audio'
                : currentView === 'test-selection'
                ? t('Realizar test', 'Testa egin')
                : currentView === 'stats'
                  ? t('Estadísticas', 'Estatistikak')
                  : currentView === 'test-results'
                    ? t('Análisis de sesión', 'Saioaren analisia')
                    : currentView === 'settings'
                      ? t('Ajustes', 'Doikuntzak')
                      : '');

  const subtitle =
    currentView === 'dashboard'
      ? t(
          'Tu preparación, un paso cada día.',
          'Zure prestaketa, urrats bat egunero.',
        )
      : currentView === 'study'
        ? t(
            'Explora el banco de preguntas por temario y tema.',
            'Arakatu galdera-bankua gai-zerrenda eta gaika.',
          )
        : currentView === 'stats'
          ? t(
              'Evolución, nota neta y temas prioritarios basados en tu rendimiento real.',
              'Bilakaera, nota garbia eta lehentasunezko gaiak zure benetako errendimenduan oinarrituta.',
            )
          : currentView === 'settings'
            ? t(
                'Define tu objetivo, penalización y ritmo diario.',
                'Zehaztu zure helburua, penalizazioa eta eguneroko erritmoa.',
              )
            : '';

  return (
    <header
      className={`q-shell-desktop-header hidden lg:flex q-content-width flex-row items-start justify-between gap-4 ${
        isTestSelectionView || isStudyView ? 'mb-5 [@media(max-height:800px)]:mb-3' : 'mb-5 lg:mb-6'
      }`}
    >
      <div className="min-w-0">
        <h1 className="text-2xl xl:text-[1.85rem] font-bold leading-tight text-slate-900 tracking-[-0.025em]">
          {title}
        </h1>
        {subtitle && !isTestSelectionView ? (
          <p className="text-slate-600 mt-1 text-sm font-medium">{subtitle}</p>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2 min-w-0 max-w-[50%]">
        <div className="flex flex-col items-end">
          <span className="sr-only">
            {t('Estado', 'Egoera')}
          </span>
          <div className="q-status px-3.5 py-2 text-xs font-medium flex flex-wrap items-center gap-2 max-w-full">
            {dataLoading || syncingSession ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t('Sincronizando...', 'Sinkronizatzen...')}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 border-r border-slate-200 pr-2">
                  <div className={`w-2 h-2 ${headerStatus.dotClass} rounded-full`} />
                  {headerStatus.readingLabel}
                </div>
                <div className="flex items-center gap-2 border-r border-slate-200 pr-2 min-w-0">
                  <GraduationCap size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-slate-900/90 truncate max-w-[140px] sm:max-w-[200px]">
                    {activeCurriculumLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-amber-500" aria-hidden="true" />
                  <span className="font-semibold">{headerStatus.readinessLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
