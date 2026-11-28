import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import Menu from 'lucide-react/dist/esm/icons/menu';
import Trophy from 'lucide-react/dist/esm/icons/trophy';
import type { ShellView as View } from '../../features/authenticatedShell/shellTypes';

type ShellDesktopHeaderProps = {
  currentView: View;
  isTestSelectionView: boolean;
  isStudyView: boolean;
  userEmail: string | undefined;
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
  dataLoading,
  syncingSession,
  headerStatus,
  activeCurriculumLabel,
  onOpenSidebar,
  t,
}: ShellDesktopHeaderProps) {
  return (
    <header
      className={`hidden lg:flex flex-col lg:flex-row lg:items-start justify-between gap-8 animate-in fade-in slide-in-from-top-4 duration-1000 ${
        isTestSelectionView || isStudyView ? 'mb-5 [@media(max-height:800px)]:mb-3' : 'mb-10 lg:mb-16'
      }`}
    >
      <div className="flex items-start gap-4 animate-in fade-in slide-in-from-left-4 duration-1000">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden mt-1 p-3 rounded-2xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 transition-all"
        >
          <Menu className="h-5 w-5 text-slate-700" />
        </button>
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {currentView === 'dashboard' && `${t('Hola', 'Kaixo')}, ${userEmail?.split('@')[0]}`}
            {currentView === 'study-bank' && t('Estudio', 'Ikasketa')}
            {currentView === 'study' && t('Estudio guiado', 'Ikasketa gidatua')}
            {currentView === 'study-notes' && t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak')}
            {currentView === 'study-topics' && t('Temario', 'Gai-zerrenda')}
            {currentView === 'test-selection' && t('Configuración de entrenamiento', 'Entrenamenduaren konfigurazioa')}
            {currentView === 'stats' && t('Inteligencia de datos', 'Datuen adimena')}
            {currentView === 'test-results' && t('Analisis de sesion', 'Saioaren analisia')}
            {currentView === 'settings' && t('Ajustes', 'Doikuntzak')}
          </h1>
          <p className={`text-slate-500 mt-2 text-base sm:text-lg font-medium ${isTestSelectionView ? 'hidden' : ''}`}>
            {currentView === 'dashboard' &&
              t(
                'Tu centro de mando para avanzar en esta oposicion.',
                'Zure aginte-zentroa oposizio honetan aurrera egiteko.',
              )}
            {currentView === 'study' &&
              t(
                'Explora el banco de preguntas por temario y tema.',
                'Arakatu galdera-bankua temario eta gaika.',
              )}
            {currentView === 'test-selection' &&
              t(
                'Optimiza tu tiempo con lotes inteligentes.',
                'Optimizatu zure denbora sorta adimendunekin.',
              )}
            {currentView === 'stats' &&
              t(
                'Predicciones basadas en tu rendimiento real.',
                'Zure benetako errendimenduan oinarritutako iragarpenak.',
              )}
            {currentView === 'settings' &&
              t(
                'Define tu objetivo y ajusta la estrategia diaria.',
                'Zehaztu zure helburua eta egokitu eguneroko estrategia.',
              )}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between lg:justify-end gap-4 lg:gap-6 animate-in fade-in slide-in-from-right-4 duration-1000">
        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">
            {t('Estado', 'Egoera')}
          </span>
          <div className="bg-indigo-50 text-indigo-700 px-4 sm:px-5 py-2.5 rounded-2xl text-sm font-black flex flex-wrap items-center gap-3 border border-indigo-100 shadow-sm shadow-indigo-100/50 max-w-full">
            {dataLoading || syncingSession ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('Sincronizando...', 'Sinkronizatzen...')}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2 border-r border-indigo-200 pr-4">
                  <div className={`w-2 h-2 ${headerStatus.dotClass} rounded-full`} />
                  {headerStatus.readingLabel}
                </div>
                <div className="flex items-center gap-2 border-r border-indigo-200 pr-4 min-w-0">
                  <GraduationCap size={16} className="text-indigo-600 shrink-0" />
                  <span className="font-black text-slate-900/90 truncate max-w-[110px] sm:max-w-[160px]">
                    {activeCurriculumLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-amber-500" />
                  <span className="font-black">{headerStatus.readinessLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 border border-white shadow-md flex items-center justify-center text-slate-400 font-black text-xl overflow-hidden group cursor-pointer">
          <div className="w-full h-full bg-indigo-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform duration-500">
            {userEmail?.[0].toUpperCase()}
          </div>
        </div>
      </div>
    </header>
  );
}
