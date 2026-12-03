import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import Trophy from 'lucide-react/dist/esm/icons/trophy';
import type { ShellView as View } from '../../features/authenticatedShell/shellTypes';

type ShellDesktopHeaderProps = {
  currentView: View;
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

  const title =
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
              ? t('Temario', 'Gai-zerrenda')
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
                      : '';

  const subtitle =
    currentView === 'dashboard'
      ? t(
          'Tu centro de mando para avanzar en esta oposición.',
          'Zure aginte-zentroa oposizio honetan aurrera egiteko.',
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
      className={`hidden lg:flex flex-row items-start justify-between gap-8 ${
        isTestSelectionView || isStudyView ? 'mb-5 [@media(max-height:800px)]:mb-3' : 'mb-8 lg:mb-10'
      }`}
    >
      <div className="min-w-0">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          {title}
        </h1>
        {subtitle && !isTestSelectionView ? (
          <p className="text-slate-500 mt-2 text-base sm:text-lg font-medium">{subtitle}</p>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-4 shrink-0">
        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">
            {t('Estado', 'Egoera')}
          </span>
          <div className="bg-indigo-50 text-indigo-700 px-4 sm:px-5 py-2.5 rounded-2xl text-sm font-black flex flex-wrap items-center gap-3 border border-indigo-100 shadow-sm shadow-indigo-100/50 max-w-full">
            {dataLoading || syncingSession ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t('Sincronizando...', 'Sinkronizatzen...')}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2 border-r border-indigo-200 pr-4">
                  <div className={`w-2 h-2 ${headerStatus.dotClass} rounded-full`} />
                  {headerStatus.readingLabel}
                </div>
                <div className="flex items-center gap-2 border-r border-indigo-200 pr-4 min-w-0">
                  <GraduationCap size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                  <span className="font-black text-slate-900/90 truncate max-w-[140px] sm:max-w-[200px]">
                    {activeCurriculumLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-amber-500" aria-hidden="true" />
                  <span className="font-black">{headerStatus.readinessLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
