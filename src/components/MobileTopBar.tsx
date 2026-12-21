import { useEffect, useMemo, useRef, useState } from 'react';
import Check from 'lucide-react/dist/esm/icons/check';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import LogOut from 'lucide-react/dist/esm/icons/log-out';
import User from 'lucide-react/dist/esm/icons/user';
import X from 'lucide-react/dist/esm/icons/x';
import { useAppLocale } from '../lib/locale';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CurriculumOption } from '../lib/quantiaApi';

export default function MobileTopBar({
  title,
  quickNav,
  subtitle,
  statusLabel,
  dotClass,
  curriculumId,
  curriculumOptions,
  curriculumOptionsLoading,
  compact = false,
  practiceLocked = false,
  onSelectCurriculum,
  onManageCurriculums,
  onLogout,
}: {
  title: string;
  quickNav?: React.ReactNode;
  subtitle: string;
  statusLabel?: string | null;
  dotClass: string;
  curriculumId: string;
  curriculumOptions: CurriculumOption[];
  curriculumOptionsLoading: boolean;
  compact?: boolean;
  practiceLocked?: boolean;
  onSelectCurriculum: (next: string) => void;
  onManageCurriculums: () => void;
  onLogout: () => void;
}) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState('');
  const accountDialogRef = useRef<HTMLDivElement>(null);
  const curriculumDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (practiceLocked) { setAccountOpen(false); setSheetOpen(false); } }, [practiceLocked]);

  useDialogA11y({
    open: accountOpen && !practiceLocked,
    onClose: () => setAccountOpen(false),
    containerRef: accountDialogRef,
  });

  useDialogA11y({
    open: sheetOpen && !practiceLocked,
    onClose: () => setSheetOpen(false),
    containerRef: curriculumDialogRef,
  });

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return curriculumOptions;
    return curriculumOptions.filter((opt) => opt.label.toLowerCase().includes(q) || opt.id.toLowerCase().includes(q));
  }, [curriculumOptions, query]);

  return (
    <>
      <div className="q-mobile-header lg:hidden fixed inset-x-0 top-0 z-40 border-b border-[var(--qt-border)] bg-[var(--qt-surface)]">
        <div
          className={`mx-auto max-w-7xl px-4 transition-[padding] duration-200 ${
            compact
              ? 'pb-2 pt-[calc(0.3rem+env(safe-area-inset-top))]'
              : 'pb-3 pt-[calc(0.55rem+env(safe-area-inset-top))]'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className={`truncate font-bold tracking-tight text-slate-900 ${compact ? 'text-[1rem]' : 'text-[1.08rem]'}`}>
                {title}
              </h1>
              <div className="mt-1 flex min-w-0 items-center gap-2 text-[11px] font-medium leading-tight text-slate-600">
                {statusLabel ? <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} /> : null}
                {statusLabel ? <span className="truncate">{statusLabel}</span> : null}
                {statusLabel ? <span className="shrink-0 text-slate-400" aria-hidden="true">/</span> : null}
                <span className="truncate">{subtitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {quickNav}
              <button
                type="button"
                disabled={practiceLocked}
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  setQuery('');
                  setSheetOpen(true);
                }}
                aria-label={t('Cambiar oposición', 'Oposizioa aldatu')}
                aria-haspopup="dialog"
                aria-expanded={sheetOpen && !practiceLocked}
                className={`inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-800 transition-colors ${
                  compact ? 'h-11 max-w-[8.5rem] text-xs' : 'h-11 max-w-[9.75rem] text-xs'
                }`}
              >
                <span className={quickNav?'hidden min-w-0 truncate sm:inline':'min-w-0 truncate'}>{t('Oposición', 'Oposizioa')}</span>
                {quickNav&&<span className="sm:hidden" aria-hidden="true"><svg width="16" height="16" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 7h15l-4-4M20 17H5l4 4"/></svg></span>}
                <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={practiceLocked}
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  setAccountOpen(true);
                }}
                aria-label={t('Abrir cuenta', 'Kontua ireki')}
                aria-haspopup="dialog"
                aria-expanded={accountOpen && !practiceLocked}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors"
              >
                <User size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {accountOpen && !practiceLocked ? (
        <div className="lg:hidden fixed inset-0 z-50">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setAccountOpen(false)}
            className="absolute inset-0 bg-black/40"
            aria-hidden="true"
          />
          <div
            ref={accountDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-account-sheet-title"
            tabIndex={-1}
            className="q-mobile-sheet"
          >
            <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
              <h2 id="mobile-account-sheet-title" className="text-xl font-bold tracking-tight text-slate-900">
                {t('Cuenta', 'Kontua')}
              </h2>
              <button
                type="button"
                aria-label={t('Cerrar panel de cuenta', 'Kontu-panela itxi')}
                onClick={() => setAccountOpen(false)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-700 hover:bg-slate-100"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="q-mobile-sheet-body px-4">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-semibold text-rose-700"
              >
                <LogOut size={18} aria-hidden="true" />
                {t('Cerrar sesión', 'Saioa itxi')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {sheetOpen && !practiceLocked ? (
        <div className="lg:hidden fixed inset-0 z-50">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-black/40"
            aria-hidden="true"
          />
          <div
            ref={curriculumDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-curriculum-sheet-title"
            tabIndex={-1}
            className="q-mobile-sheet"
          >
            <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
              <h2 id="mobile-curriculum-sheet-title" className="text-xl font-bold tracking-tight text-slate-900">
                {t('Mis oposiciones', 'Nire oposizioak')}
              </h2>
              <button
                type="button"
                aria-label={t('Cerrar selector de oposición', 'Oposizio-hautatzailea itxi')}
                onClick={() => setSheetOpen(false)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-700 hover:bg-slate-100"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="q-mobile-sheet-body px-4">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t('Buscar oposición', 'Bilatu oposizioa')}
                className="q-control my-2 w-full px-4 py-2 text-base font-medium"
                placeholder={t('Buscar...', 'Bilatu...')}
              />
              {curriculumOptionsLoading ? (
                <div className="flex items-center justify-center gap-3 px-6 py-10 font-bold text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('Cargando...', 'Kargatzen...')}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSelectCurriculum(opt.id);
                        setSheetOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-left transition-all hover:bg-slate-100"
                    >
                      <div className="min-w-0">
                        <div className="break-words text-sm font-semibold leading-snug text-slate-900">{opt.label}</div>
                        {opt.id === curriculumId ? <div className="mt-1 text-xs font-bold text-emerald-700">{t('Oposición activa', 'Oposizio aktiboa')}</div> : null}
                      </div>
                      {opt.id === curriculumId ? (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50">
                          <Check className="h-5 w-5 text-emerald-700" />
                        </div>
                      ) : null}
                    </button>
                  ))}
                  {filteredOptions.length === 0 ? <p className="px-5 py-4 text-sm text-slate-600">{t('No hay oposiciones que coincidan.', 'Ez da bat datorren oposiziorik aurkitu.')}</p> : null}
                  <button type="button" onClick={() => { setSheetOpen(false); onManageCurriculums(); }} className="w-full rounded-2xl px-5 py-4 text-left text-sm font-bold text-indigo-700 hover:bg-indigo-50">
                    {t('Gestionar oposiciones visibles', 'Ikusgai dauden oposizioak kudeatu')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
