import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ClipboardList from 'lucide-react/dist/esm/icons/clipboard-list';
import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import LogOut from 'lucide-react/dist/esm/icons/log-out';
import Database from 'lucide-react/dist/esm/icons/database';
import Settings from 'lucide-react/dist/esm/icons/settings';
import Users from 'lucide-react/dist/esm/icons/users';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import Flame from 'lucide-react/dist/esm/icons/flame';
import Star from 'lucide-react/dist/esm/icons/star';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import Check from 'lucide-react/dist/esm/icons/check';
import X from 'lucide-react/dist/esm/icons/x';
import type { CurriculumOption } from '../../lib/quantiaApi';
import type { ShellView as View } from '../../features/authenticatedShell/shellTypes';
import { curriculumHasActivity } from '../../features/authenticatedShell/shellMetrics';

type ShellSidebarProps = {
  sidebarOpen: boolean;
  onCloseSidebar: () => void;
  curriculum: string;
  activeCurriculumLabel: string;
  visibleCurriculumOptions: CurriculumOption[];
  curriculumOptionsLoading: boolean;
  onCurriculumChange: (next: string) => void;
  showStreakCard: boolean;
  streakDays: number;
  hasManagementAccess: boolean;
  canManageQuestions: boolean;
  currentView: View;
  isStudyView: boolean;
  studyHomeView: View;
  onSelectView: (view: View) => void;
  onLogout: () => void;
  t: (es: string, eu: string) => string;
};

export default function ShellSidebar({
  sidebarOpen,
  onCloseSidebar,
  curriculum,
  activeCurriculumLabel,
  visibleCurriculumOptions,
  curriculumOptionsLoading,
  onCurriculumChange,
  showStreakCard,
  streakDays,
  hasManagementAccess,
  canManageQuestions,
  currentView,
  isStudyView,
  studyHomeView,
  onSelectView,
  onLogout,
  t,
}: ShellSidebarProps) {
  const [curriculumMenuOpen, setCurriculumMenuOpen] = useState(false);
  const [curriculumMenuStyle, setCurriculumMenuStyle] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const curriculumMenuRef = useRef<HTMLDivElement | null>(null);
  const curriculumTriggerRef = useRef<HTMLButtonElement | null>(null);
  const curriculumMenuPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!curriculumMenuOpen) return;

    const updatePosition = () => {
      const el = curriculumTriggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const desiredWidth = Math.min(400, Math.max(240, window.innerWidth - 24));
      const maxLeft = Math.max(12, window.innerWidth - desiredWidth - 12);
      const desiredHeight = 420;
      const belowTop = rect.bottom + 12;
      const belowSpace = Math.max(0, window.innerHeight - belowTop - 12);
      const aboveSpace = Math.max(0, rect.top - 24);
      const openUpwards = belowSpace < 220 && aboveSpace > belowSpace;
      const maxHeight = Math.min(desiredHeight, openUpwards ? aboveSpace : belowSpace);
      const top = openUpwards ? Math.max(12, rect.top - 12 - maxHeight) : belowTop;

      setCurriculumMenuStyle({
        top,
        left: Math.min(rect.left, maxLeft),
        width: desiredWidth,
        maxHeight: Math.max(200, maxHeight),
      });
    };

    updatePosition();
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const container = curriculumMenuRef.current;
      const panel = curriculumMenuPanelRef.current;
      if (!container) return;
      if (event.target instanceof Node && container.contains(event.target)) return;
      if (panel && event.target instanceof Node && panel.contains(event.target)) return;
      setCurriculumMenuOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCurriculumMenuOpen(false);
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [curriculumMenuOpen]);

  return (
    <>
      <button
        type="button"
        onClick={onCloseSidebar}
        className={`lg:hidden fixed inset-0 z-40 bg-black/40 transition-opacity ${
          sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />
      <aside
        className={`w-72 bg-[#0a0a1a] text-white flex flex-col p-8 [@media(max-height:800px)]:p-5 shadow-2xl border-r border-white/5 fixed lg:relative inset-y-0 left-0 z-50 lg:z-20 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 overflow-y-auto`}
      >
        <div className="lg:hidden flex items-center justify-end mb-4 px-2">
          <button
            type="button"
            onClick={onCloseSidebar}
            className="p-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all"
          >
            <X className="h-5 w-5 text-white" />
          </button>
        </div>
        <div ref={curriculumMenuRef} className="relative z-50 mb-12 [@media(max-height:800px)]:mb-6 px-2">
          <button
            ref={curriculumTriggerRef}
            type="button"
            onClick={() => setCurriculumMenuOpen((prev) => !prev)}
            disabled={curriculumOptionsLoading}
            className="w-full flex items-center justify-between gap-4 group text-left rounded-3xl px-3 py-2.5 outline-none transition-all hover:bg-white/5 focus:bg-white/5 disabled:opacity-60 disabled:hover:bg-transparent"
            aria-label={t('Cambiar oposición', 'Oposizioa aldatu')}
            aria-haspopup="true"
            aria-expanded={curriculumMenuOpen}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="bg-gradient-to-br from-indigo-500 to-emerald-500 p-2.5 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-500 shrink-0">
                <GraduationCap className="text-white w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-black text-2xl tracking-tighter">kuantia</span>
                  <span className="text-slate-500 font-black text-xs">•</span>
                </div>
                <div className="mt-1 text-xs font-bold leading-snug text-slate-200 break-words">
                  <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                    {t('Oposición activa', 'Oposizio aktiboa')}
                  </span>
                  {activeCurriculumLabel}
                </div>
              </div>
            </div>

            {curriculumOptionsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <ChevronDown
                className={`h-4 w-4 transition-transform shrink-0 ${curriculumMenuOpen ? 'rotate-180' : ''}`}
              />
            )}
          </button>

          {curriculumMenuOpen
            ? createPortal(
                <div
                  ref={curriculumMenuPanelRef}
                  className="fixed z-[9999] overflow-hidden rounded-3xl border border-white/10 bg-[#0b1024]/95 shadow-2xl backdrop-blur-xl flex flex-col"
                  style={
                    curriculumMenuStyle
                      ? {
                          top: curriculumMenuStyle.top,
                          left: curriculumMenuStyle.left,
                          width: curriculumMenuStyle.width,
                          maxHeight: curriculumMenuStyle.maxHeight,
                        }
                      : undefined
                  }
                >
                  <div className="px-5 py-4 border-b border-white/10 shrink-0">
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      {t('Oposicion', 'Oposizioa')}
                    </div>
                    <div className="mt-1 text-sm font-black text-white break-words">{activeCurriculumLabel}</div>
                    <div className="mt-2 text-[10px] font-bold text-slate-400 leading-relaxed">
                      {t(
                        'Estadisticas y progreso independientes por oposicion.',
                        'Oposizio bakoitzak bere estatistikak eta aurrerapena ditu.',
                      )}
                    </div>
                  </div>

                  <div className="p-2 flex-1 overflow-y-auto">
                    {visibleCurriculumOptions.map((opt) => {
                      const unavailable =
                        (opt.questionCount === 0 || opt.questionCount == null) &&
                        !curriculumHasActivity(opt);
                      const selected = opt.id === curriculum;
                      const subtitle = unavailable
                        ? t('Disponibilidad por comprobar', 'Erabilgarritasuna egiaztatzeko')
                        : null;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (selected) {
                              setCurriculumMenuOpen(false);
                              onCloseSidebar();
                              return;
                            }
                            onCurriculumChange(opt.id);
                            setCurriculumMenuOpen(false);
                            onCloseSidebar();
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left transition-all ${
                            unavailable
                              ? 'opacity-70 hover:bg-white/5 active:bg-white/10'
                              : 'hover:bg-white/5 active:bg-white/10'
                          } ${selected ? 'bg-white/10' : ''}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-black leading-snug text-white break-words">{opt.label}</div>
                            {subtitle ? (
                              <div className="mt-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                {subtitle}
                              </div>
                            ) : null}
                          </div>
                          {selected ? (
                            <div className="w-8 h-8 rounded-2xl bg-emerald-500/15 border border-emerald-400/20 flex items-center justify-center">
                              <Check className="h-4 w-4 text-emerald-300" />
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-2xl bg-white/5 border border-white/10" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="border-t border-white/10 p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCurriculumMenuOpen(false);
                        onCloseSidebar();
                        onSelectView('settings');
                      }}
                      className="w-full rounded-xl px-4 py-3 text-left text-sm font-bold text-indigo-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300"
                    >
                      {t('Gestionar oposiciones visibles', 'Ikusgai dauden oposizioak kudeatu')}
                    </button>
                  </div>
                </div>,
                document.body,
              )
            : null}
        </div>

        {/* Gamification Sidebar Block - Enhanced */}
        {showStreakCard && (
          <div className="mb-12 [@media(max-height:800px)]:mb-6 [@media(max-height:700px)]:mb-4 p-5 [@media(max-height:800px)]:p-4 [@media(max-height:700px)]:p-3 bg-white/5 rounded-[2rem] border border-white/10 backdrop-blur-md relative overflow-hidden group shrink-0 [@media(max-height:650px)]:hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-20 h-20 bg-indigo-500 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity"></div>

            <div className="flex items-center justify-between mb-6 [@media(max-height:800px)]:mb-3 relative z-10">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[9px] font-black text-indigo-300 uppercase tracking-widest truncate">
                  {t('Racha diaria', 'Eguneko bolada')}
                </span>
                <div className="flex items-center gap-2">
                  <Flame size={16} className="text-amber-500 fill-amber-500/20 animate-pulse shrink-0" />
                  <span className="text-xl [@media(max-height:800px)]:text-lg font-black truncate">
                    {streakDays} {t('días', 'egun')}
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 [@media(max-height:800px)]:w-8 [@media(max-height:800px)]:h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Star size={16} className="text-indigo-400 fill-indigo-400/20" />
              </div>
            </div>
          </div>
        )}

        <nav className="flex-1 space-y-3 [@media(max-height:800px)]:space-y-2 [@media(max-height:700px)]:space-y-1.5">
          {hasManagementAccess ? (
            <>
              <button
                onClick={() => {
                  onSelectView('admin-dashboard');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'admin-dashboard'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <LayoutDashboard
                  size={22}
                  className={currentView === 'admin-dashboard' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Admin', 'Admin')}
                </span>
              </button>
              <button
                onClick={() => {
                  onSelectView('admin-students');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'admin-students'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Users
                  size={22}
                  className={currentView === 'admin-students' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Alumnos', 'Ikasleak')}
                </span>
              </button>
              <button
                onClick={() => {
                  onSelectView('admin-questions');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'admin-questions'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Database
                  size={22}
                  className={currentView === 'admin-questions' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Preguntas', 'Galderak')}
                </span>
              </button>
              <button
                onClick={() => {
                  onSelectView('admin-catalogs');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'admin-catalogs'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <GraduationCap
                  size={22}
                  className={currentView === 'admin-catalogs' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Catálogos', 'Katalogoak')}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  onSelectView('test-selection');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'test-selection' || currentView === 'test-results'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <ClipboardList
                  size={22}
                  className={currentView === 'test-selection' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Realizar test', 'Testa egin')}
                </span>
              </button>
              <button
                onClick={() => {
                  onSelectView('stats');
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  currentView === 'stats'
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <TrendingUp
                  size={22}
                  className={currentView === 'stats' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Estadisticas', 'Estatistikak')}
                </span>
              </button>
              <button
                onClick={() => {
                  onSelectView(studyHomeView);
                  onCloseSidebar();
                }}
                className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                  isStudyView
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <BookOpen
                  size={22}
                  className={isStudyView ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'}
                />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                  {t('Estudio', 'Ikasketa')}
                </span>
              </button>
            </>
          )}
        </nav>

        <div className="pt-8 [@media(max-height:800px)]:pt-6 [@media(max-height:700px)]:pt-4 border-t border-white/5 space-y-3 [@media(max-height:700px)]:space-y-2">
          <button
            onClick={() => {
              onSelectView('settings');
              onCloseSidebar();
            }}
            className={`w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 ${
              currentView === 'settings'
                ? 'bg-white/10 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Settings size={22} />
            <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
              {t('Ajustes', 'Doikuntzak')}
            </span>
          </button>
          {canManageQuestions ? (
            <button
              onClick={() => {
                onSelectView('admin-questions');
                onCloseSidebar();
              }}
              className={`w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 ${
                currentView === 'admin-questions'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Database size={22} />
              <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">
                {t('Gestión BD', 'BD kudeaketa')}
              </span>
            </button>
          ) : null}
          <button
            onClick={() => {
              onCloseSidebar();
              onLogout();
            }}
            className="w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl text-rose-400 hover:bg-rose-500/10 transition-all duration-300"
          >
            <LogOut size={22} />
            <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm font-bold">
              {t('Cerrar sesion', 'Saioa itxi')}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
