import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ClipboardList from 'lucide-react/dist/esm/icons/clipboard-list';
import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import ArrowLeftRight from 'lucide-react/dist/esm/icons/arrow-left-right';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import LogOut from 'lucide-react/dist/esm/icons/log-out';
import Brain from 'lucide-react/dist/esm/icons/brain';
import Route from 'lucide-react/dist/esm/icons/route';
import Database from 'lucide-react/dist/esm/icons/database';
import Settings from 'lucide-react/dist/esm/icons/settings';
import Users from 'lucide-react/dist/esm/icons/users';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import Flame from 'lucide-react/dist/esm/icons/flame';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import Check from 'lucide-react/dist/esm/icons/check';
import X from 'lucide-react/dist/esm/icons/x';
import PanelLeftClose from 'lucide-react/dist/esm/icons/panel-left-close';
import PanelLeftOpen from 'lucide-react/dist/esm/icons/panel-left-open';
import type { CurriculumOption } from '../../lib/quantiaApi';
import Shapes from 'lucide-react/dist/esm/icons/shapes';
import type { ShellView as View } from '../../features/authenticatedShell/shellTypes';
import { curriculumHasActivity } from '../../features/authenticatedShell/shellMetrics';

type ShellSidebarProps = {
  sidebarOpen: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  practiceLocked?: boolean;
  onCloseSidebar: () => void;
  curriculum: string;
  activeCurriculumLabel: string;
  visibleCurriculumOptions: CurriculumOption[];
  curriculumOptionsLoading: boolean;
  onCurriculumChange: (next: string) => void;
  showStreakCard: boolean;
  streakDays: number;
  streakActiveToday?: boolean;
  hasManagementAccess: boolean;
  canManageQuestions: boolean;
  currentView: View;
  goldAllowed?: boolean;
  aptitudeAllowed?: boolean;
  isStudyView: boolean;
  memoryAllowed?: boolean;
  studyHomeView: View;
  userEmail?: string;
  username?: string | null;
  onSelectView: (view: View) => void;
  onLogout: () => void;
  t: (es: string, eu: string) => string;
};

import { warmStudentView } from '../../features/authenticatedShell/studentViewPreload';

type NavButtonProps = {
  active: boolean;
  label: string;
  Icon: typeof BookOpen;
  onClick: () => void;
  previewView?: View;
};

function SidebarNavButton({ active, label, Icon, onClick, previewView }: NavButtonProps) {
  const warm = () => { if (!active && previewView) warmStudentView(previewView); };
  return (
    <button
      type="button"
      onPointerEnter={warm}
      onPointerDown={warm}
      onFocus={warm}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      title={label}
      className={`q-side-link relative w-full flex items-center gap-3 px-3 py-2.5 text-[13.5px] transition-colors group ${
        active
          ? 'bg-white/10 text-white border border-white/5 font-semibold'
          : 'border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 font-medium'
      }`}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-indigo-400"
        />
      ) : null}
      <Icon
        size={17}
        aria-hidden="true"
        className={
          active
            ? 'text-white shrink-0'
            : 'text-slate-400 group-hover:text-slate-200 transition-colors shrink-0'
        }
      />
      <span className="q-side-label truncate">{label}</span>
    </button>
  );
}

export default function ShellSidebar({
  sidebarOpen,
  collapsed,
  onToggleCollapsed,
  practiceLocked = false,
  onCloseSidebar,
  curriculum,
  activeCurriculumLabel,
  visibleCurriculumOptions,
  curriculumOptionsLoading,
  onCurriculumChange,
  showStreakCard,
  streakDays,
  streakActiveToday = false,
  hasManagementAccess,
  canManageQuestions,
  currentView,
  goldAllowed = false,
  aptitudeAllowed = false,
  isStudyView,
  memoryAllowed = false,
  studyHomeView,
  userEmail,
  username,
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

  const safeStreak = Number.isFinite(streakDays) ? Math.max(0, Math.floor(streakDays)) : 0;
  const streakValueLabel = `${safeStreak} ${t(safeStreak === 1 ? 'día' : 'días', 'egun')}`;

  const displayName =
    (username && username.trim()) ||
    userEmail?.split('@')[0]?.trim() ||
    t('Opositor', 'Oposiziogilea');
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'K';

  useEffect(() => {
    if (!curriculumMenuOpen) return;

    const updatePosition = () => {
      const el = curriculumTriggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const desiredWidth = Math.min(360, Math.max(240, window.innerWidth - 24));
      const maxLeft = Math.max(12, window.innerWidth - desiredWidth - 12);
      const desiredHeight = 420;
      const belowTop = rect.bottom + 8;
      const belowSpace = Math.max(0, window.innerHeight - belowTop - 12);
      const aboveSpace = Math.max(0, rect.top - 24);
      const openUpwards = belowSpace < 220 && aboveSpace > belowSpace;
      const maxHeight = Math.min(desiredHeight, openUpwards ? aboveSpace : belowSpace);
      const top = openUpwards ? Math.max(12, rect.top - 8 - maxHeight) : belowTop;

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
  }, [curriculumMenuOpen, collapsed]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, onCloseSidebar]);

  useEffect(() => { if (practiceLocked) setCurriculumMenuOpen(false); }, [practiceLocked]);

  const navigate = (view: View) => {
    onSelectView(view);
    onCloseSidebar();
  };

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        onClick={onCloseSidebar}
        className={`lg:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] transition-opacity ${
          sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />
      <aside
        aria-label={t('Navegación principal', 'Nabigazio nagusia')}
        data-sidebar-mode={collapsed ? 'compact' : 'expanded'}
        className={`q-sidebar shrink-0 text-slate-200 flex flex-col px-3.5 py-5 border-r border-white/[0.07] fixed lg:relative inset-y-0 left-0 z-50 lg:z-20 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        } lg:visible lg:translate-x-0 overflow-y-auto`}
      >
        {/* Cabecera de marca */}
        <div className="q-side-brand flex items-center justify-between px-1.5 mb-5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600">
              <GraduationCap className="text-white w-[18px] h-[18px]" aria-hidden="true" />
            </div>
            <span className="q-side-label font-bold text-[19px] tracking-tight text-white">kuantia</span>
          </div>
          <button type="button" className="q-side-toggle hidden lg:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400" onClick={()=>{setCurriculumMenuOpen(false);onToggleCollapsed();}} aria-expanded={!collapsed} aria-label={collapsed?t('Expandir menú lateral','Alboko menua zabaldu'):t('Reducir menú lateral','Alboko menua txikitu')} title={collapsed?t('Expandir menú lateral','Alboko menua zabaldu'):t('Reducir menú lateral','Alboko menua txikitu')}>
            {collapsed ? <PanelLeftOpen size={19} aria-hidden="true"/> : <PanelLeftClose size={19} aria-hidden="true"/>}
          </button>
          <button
            type="button"
            onClick={onCloseSidebar}
            aria-label={t('Cerrar menú', 'Menua itxi')}
            className="lg:hidden p-1.5 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selector de oposición tipo workspace */}
        <div ref={curriculumMenuRef} className="q-side-context relative z-50 shrink-0">
          <button
            ref={curriculumTriggerRef}
            type="button"
            onClick={() => setCurriculumMenuOpen((prev) => !prev)}
            disabled={curriculumOptionsLoading || practiceLocked}
            title={practiceLocked ? t('Finaliza el test antes de cambiar de oposición', 'Amaitu testa oposizioa aldatu aurretik') : t('Cambiar oposición', 'Oposizioa aldatu')+' · '+activeCurriculumLabel}
            className="q-side-curriculum w-full flex items-center justify-between gap-2.5 text-left rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 outline-none transition-colors hover:bg-white/[0.07] hover:border-white/15 focus-visible:ring-2 focus-visible:ring-indigo-400/60 disabled:opacity-60"
            aria-haspopup="true"
            aria-expanded={curriculumMenuOpen}
          >
            {!curriculumOptionsLoading && <ArrowLeftRight data-testid="curriculum-switch-icon" className="q-side-compact-only h-5 w-5 shrink-0" aria-hidden="true"/>}
            <span className="q-side-compact-only sr-only">{t('Cambiar oposición', 'Oposizioa aldatu')} · {activeCurriculumLabel}</span>
            <div className="q-side-label min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t('Oposición activa', 'Oposizio aktiboa')}
              </div>
              <div className="mt-0.5 text-[13px] font-bold leading-snug text-white line-clamp-2 break-words">
                {activeCurriculumLabel}
              </div>
              <span className="sr-only"> {t('Cambiar oposición', 'Oposizioa aldatu')}</span>
            </div>
            {curriculumOptionsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400 shrink-0" />
            ) : (
              <ChevronDown
                className={`q-side-label h-4 w-4 text-slate-400 transition-transform shrink-0 ${curriculumMenuOpen ? 'rotate-180' : ''}`}
              />
            )}
          </button>

          {curriculumMenuOpen && !practiceLocked
            ? createPortal(
                <div
                  ref={curriculumMenuPanelRef}
                  className="fixed z-[9999] overflow-hidden rounded-2xl border border-white/10 bg-[#0c1226]/95 shadow-2xl backdrop-blur-xl flex flex-col"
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
                  <div className="px-4 py-3.5 border-b border-white/10 shrink-0">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.14em]">
                      {t('Oposición', 'Oposizioa')}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-white break-words">{activeCurriculumLabel}</div>
                    <div className="mt-1 text-[11px] font-medium text-slate-400 leading-relaxed">
                      {t(
                        'Estadísticas y progreso independientes por oposición.',
                        'Oposizio bakoitzak bere estatistikak eta aurrerapena ditu.',
                      )}
                    </div>
                  </div>

                  <div className="p-1.5 flex-1 overflow-y-auto space-y-0.5">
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
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                            unavailable ? 'opacity-70' : ''
                          } ${selected ? 'bg-white/10' : 'hover:bg-white/[0.06]'}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold leading-snug text-white break-words">
                              {opt.label}
                            </div>
                            {subtitle ? (
                              <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                                {subtitle}
                              </div>
                            ) : null}
                          </div>
                          {selected ? (
                            <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0">
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  <div className="border-t border-white/10 p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCurriculumMenuOpen(false);
                        navigate('settings');
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-indigo-300 hover:bg-white/[0.07] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300"
                    >
                      {t('Gestionar oposiciones visibles', 'Ikusgai dauden oposizioak kudeatu')}
                    </button>
                  </div>
                </div>,
                document.body,
              )
            : null}
        </div>

        {/* Racha compacta en 1 línea */}
        {showStreakCard ? (
          <div
            title={
              safeStreak > 0 && streakActiveToday
                ? t(
                    'Hoy cumplido · tu racha sigue activa',
                    'Gaur beteta · zure bolada aktibo dago',
                  )
                : safeStreak > 0
                  ? t(
                      'Pendiente hoy · responde al menos 1 pregunta de test para sumar un día más',
                      'Gaur zain · erantzun gutxienez test galdera 1 beste egun bat gehitzeko',
                    )
                  : t(
                      'Responde al menos 1 pregunta de test hoy para iniciar tu racha',
                      'Erantzun gutxienez test galdera 1 gaur zure bolada hasteko',
                    )
            }
            data-streak-active-today={streakActiveToday ? 'true' : 'false'}
            className="q-side-streak q-side-context mt-2.5 flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Flame
                size={15}
                aria-hidden="true"
                className={
                  safeStreak > 0 && streakActiveToday
                    ? 'text-amber-400 fill-amber-400/35 shrink-0'
                    : safeStreak > 0
                      ? 'text-amber-300/80 shrink-0'
                      : 'text-slate-500 shrink-0'
                }
              />
              <span className="q-side-label text-xs font-medium text-slate-400 truncate">
                {t('Racha diaria', 'Eguneko bolada')}
              </span>
            </div>
            <span className="q-side-compact-only text-xs font-semibold tabular-nums text-amber-200" aria-hidden="true" title={streakValueLabel}>{safeStreak}</span>
            <span
              className={`q-side-label text-xs font-bold tabular-nums shrink-0 ${
                safeStreak > 0 && streakActiveToday
                  ? 'text-amber-200'
                  : safeStreak > 0
                    ? 'text-amber-200/80'
                    : 'text-slate-400'
              }`}
            >
              {streakValueLabel}
            </span>
          </div>
        ) : null}

        {/* Navegación estructurada por secciones */}
        <nav
          aria-label={t('Navegación principal', 'Nabigazio nagusia')}
          className="q-side-navigation mt-5 flex-1 space-y-4"
        >
          {hasManagementAccess ? (
            <div>
              <div className="q-side-label px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {t('Gestión', 'Kudeaketa')}
              </div>
              <div className="space-y-1">
                {aptitudeAllowed&&<SidebarNavButton active={currentView==='dashboard'} label="Kuantia 3.0" Icon={LayoutDashboard} onClick={()=>navigate('dashboard')}/>}
                <SidebarNavButton
                  active={currentView === 'admin-dashboard'}
                  label={t('Admin', 'Admin')}
                  Icon={LayoutDashboard}
                  onClick={() => navigate('admin-dashboard')}
                />
                <SidebarNavButton
                  active={currentView === 'admin-students'}
                  label={t('Alumnos', 'Ikasleak')}
                  Icon={Users}
                  onClick={() => navigate('admin-students')}
                />
                <SidebarNavButton
                  active={currentView === 'admin-questions'}
                  label={t('Preguntas', 'Galderak')}
                  Icon={Database}
                  onClick={() => navigate('admin-questions')}
                />
                <SidebarNavButton
                  active={currentView === 'admin-catalogs'}
                  label={t('Catálogos', 'Katalogoak')}
                  Icon={GraduationCap}
                  onClick={() => navigate('admin-catalogs')}
                />
              </div>
            </div>
          ) : (
            <>
              <SidebarNavButton active={currentView === 'dashboard'} label={t('Inicio', 'Hasiera')} Icon={LayoutDashboard} onClick={() => navigate('dashboard')} />
              <div>
                <div className="q-side-label px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  {t('Preparación', 'Prestakuntza')}
                </div>
                <div className="space-y-1">
                  <SidebarNavButton
                    active={isStudyView && currentView !== 'study-memory'}
                    label={t('Estudio', 'Ikasketa')}
                    Icon={BookOpen}
                    previewView={studyHomeView}
                    onClick={() => navigate(studyHomeView)}
                  />
                  {goldAllowed&&<SidebarNavButton active={currentView==='gold-learning'} label="GOLD-LEARNING" Icon={Route} onClick={()=>navigate('gold-learning')}/>}
                  <SidebarNavButton
                    active={currentView === 'test-selection' || currentView === 'test-results' || currentView === 'test-active'}
                    label={t('Realizar test', 'Testa egin')}
                    Icon={ClipboardList}
                    previewView="test-selection"
                    onClick={() => navigate('test-selection')}
                  />
                  {aptitudeAllowed && <SidebarNavButton active={currentView==='aptitudes'} label="Psicotécnicos" Icon={Shapes} onClick={()=>navigate('aptitudes')}/>}
                </div>
              </div>

              <div>
                <div className="q-side-label px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  {t('Seguimiento', 'Jarraipena')}
                </div>
                <div className="space-y-1">
                  <SidebarNavButton
                    active={currentView === 'stats'}
                    label={t('Estadísticas', 'Estatistikak')}
                    Icon={TrendingUp}
                    previewView="stats"
                    onClick={() => navigate('stats')}
                  />
                </div>
              </div>
            </>
          )}
          {hasManagementAccess&&goldAllowed&&<div>
            <div className="q-side-label px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{t('Preparación','Prestakuntza')}</div>
            <div className="space-y-1">
              <SidebarNavButton active={isStudyView&&currentView!=='study-memory'} label={t('Estudio','Ikasketa')} Icon={BookOpen} previewView={studyHomeView} onClick={()=>navigate(studyHomeView)}/>
              <SidebarNavButton active={currentView==='gold-learning'} label="GOLD-LEARNING" Icon={Route} onClick={()=>navigate('gold-learning')}/>
              <SidebarNavButton active={currentView==='test-selection'||currentView==='test-active'||currentView==='test-results'} label={t('Realizar test','Testa egin')} Icon={ClipboardList} previewView="test-selection" onClick={()=>navigate('test-selection')}/>
              <SidebarNavButton active={currentView==='stats'} label={t('Estadísticas','Estatistikak')} Icon={TrendingUp} previewView="stats" onClick={()=>navigate('stats')}/>
            </div>
          </div>}
          {hasManagementAccess&&aptitudeAllowed&&<SidebarNavButton active={currentView==='aptitudes'} label="Psicotécnicos" Icon={Shapes} onClick={()=>navigate('aptitudes')}/>}
          {memoryAllowed && <div className="space-y-1"><SidebarNavButton active={currentView === 'study-memory'} label="Memoria" Icon={Brain} onClick={() => navigate('study-memory')} /></div>}
        </nav>

        {/* Pie: Ajustes + Perfil compacto + Cerrar sesión discreto */}
        <div className="pt-3 mt-4 border-t border-white/[0.07] space-y-1 shrink-0">
          <SidebarNavButton
            active={currentView === 'settings'}
            label={t('Ajustes', 'Doikuntzak')}
            Icon={Settings}
            previewView="settings"
            onClick={() => navigate('settings')}
          />
          {canManageQuestions ? (
            <SidebarNavButton
              active={currentView === 'admin-questions'}
              label={t('Gestión BD', 'BD kudeaketa')}
              Icon={Database}
              onClick={() => navigate('admin-questions')}
            />
          ) : null}

          <div className="q-side-context pt-2">
            <div className="q-side-profile flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
              <div className="q-side-label flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-400/25 bg-indigo-500/15 text-xs font-bold text-indigo-200"
                >
                  {avatarInitial}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-200">{displayName}</div>
                  {userEmail && !/@(?:oposik|quantia)\.app$/i.test(userEmail.trim()) ? (
                    <div className="truncate text-[10px] text-slate-400">{userEmail}</div>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCloseSidebar();
                  onLogout();
                }}
                disabled={practiceLocked}
                aria-label={t('Cerrar sesión', 'Saioa itxi')}
                title={practiceLocked ? t('Finaliza el test antes de cerrar sesión', 'Amaitu testa saioa itxi aurretik') : t('Cerrar sesión', 'Saioa itxi')}
                className="q-side-logout shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400"
              >
                <LogOut size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
