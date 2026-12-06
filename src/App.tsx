import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import AuthScreen from './components/AuthScreen';
import AppErrorBoundary from './components/app/AppErrorBoundary';
import { loginWithUsername } from './lib/auth';
import { LocaleProvider, getLocaleForCurriculum, useAppLocale, type AppLocale } from './lib/locale';
import { captureClientException, setObservabilityUser } from './lib/observability';
import { supabaseConfigError } from './lib/supabaseConfig';
import { getSafeSupabaseSession, supabase } from './lib/supabaseClient';

const loadAuthenticatedAppShell = () => import('./components/app/AuthenticatedAppShell');
const loadRestrictedQuestionBankShell = () => import('./components/app/RestrictedQuestionBankShell');
const AuthenticatedAppShell = lazy(loadAuthenticatedAppShell);
const RestrictedQuestionBankShell = lazy(loadRestrictedQuestionBankShell);

const PUBLIC_LOCALE_STORAGE_KEY = 'quantia.public_locale.v1';
const ACCESS_SCOPE_POLL_MS = 5 * 60 * 1000;
const ACCESS_SCOPE_FOCUS_THROTTLE_MS = 30 * 1000;

const readSavedPublicLocale = (): AppLocale | null => {
  try {
    const raw = window.localStorage.getItem(PUBLIC_LOCALE_STORAGE_KEY);
    return raw === 'es' || raw === 'eu' ? raw : null;
  } catch {
    return null;
  }
};

function AssignmentGate({session, restricted}: {session: Session; restricted: boolean}) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);
  const [scope, setScope] = useState<{manager:boolean; keys:string[]} | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  useEffect(() => {
    void (restricted ? loadRestrictedQuestionBankShell() : loadAuthenticatedAppShell()).catch(() => undefined);
  }, [restricted]);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    let lastCheckedAt = 0;
    const refresh = async (force = false) => {
      if (!force && typeof document !== 'undefined' && document.hidden) return;
      const now = Date.now();
      if (!force && now - lastCheckedAt < ACCESS_SCOPE_FOCUS_THROTTLE_MS) return;
      lastCheckedAt = now;
      const ticket = ++sequence;
      try {
        const {data,error} = await supabase.rpc('student_access_scope');
        if (!active || ticket !== sequence) return;
        if (error || !Array.isArray(data?.keys) || typeof data?.manager !== 'boolean') {
          throw error ?? new Error('Invalid student_access_scope payload');
        }
        const sortedKeys = [...data.keys].map(String).sort();
        setScope((prev) => {
          if (
            prev &&
            prev.manager === data.manager &&
            prev.keys.length === sortedKeys.length &&
            prev.keys.every((k, i) => k === sortedKeys[i])
          ) {
            return prev;
          }
          return { manager: data.manager, keys: sortedKeys };
        });
        setFailed(false);
      } catch (err) {
        captureClientException(err, { area: 'assignment_gate', userId: session.user.id });
        // Keep the last valid scope on transient background/focus errors so active tests are never destroyed.
        if (active && ticket === sequence) {
          setScope((prev) => {
            if (!prev) setFailed(true);
            return prev;
          });
        }
      }
    };
    void refresh(true);
    const onFocus = () => {
      void refresh(false);
    };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      void refresh(false);
    }, ACCESS_SCOPE_POLL_MS);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [session.user.id, retryToken]);
  if (!scope || (!scope.manager && !scope.keys.length)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          {!scope && !failed ? (
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
          ) : null}
          <h1 className="text-xl font-bold text-slate-900">
            {failed
              ? t('No se pudieron comprobar los permisos', 'Ezin izan dira baimenak egiaztatu')
              : !scope
                ? t('Consultando permisos…', 'Baimenak egiaztatzen…')
                : t('Sin oposiciones asignadas', 'Ez daukazu oposiziorik esleituta')}
          </h1>
          {scope ? (
            <p className="mt-2 text-sm text-slate-600">
              {t(
                'Tu administrador puede asignarte oposiciones desde tu ficha de alumno.',
                'Zure administratzaileak oposizioak esleitu diezazkizuke zure ikasle-fitxatik.',
              )}
            </p>
          ) : failed ? (
            <p className="mt-2 text-sm text-slate-600">
              {t('Comprueba tu conexión e inténtalo de nuevo.', 'Egiaztatu konexioa eta saiatu berriro.')}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col gap-2.5">
            {failed ? (
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setRetryToken((prev) => prev + 1);
                }}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                {t('Reintentar', 'Berriro saiatu')}
              </button>
            ) : null}
            {failed || scope ? (
              <button
                type="button"
                onClick={() => void supabase.auth.signOut()}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                {t('Cerrar sesión', 'Saioa itxi')}
              </button>
            ) : null}
          </div>
        </div>
      </main>
    );
  }
  const keys = scope.manager ? undefined : scope.keys;
  return restricted
    ? <RestrictedQuestionBankShell session={session} assignedKeys={keys} />
    : <AuthenticatedAppShell session={session} assignedKeys={keys} />;
}

const CURRICULUM_STORAGE_KEY = 'quantia_curriculum';
const LEGACY_CURRICULUM_STORAGE_KEY = 'osakitest_curriculum';
const DEFAULT_PUBLIC_CURRICULUM = 'administrativo';

type SessionAppMetadata = Record<string, unknown> & {
  role?: unknown;
};

const readLastKnownCurriculum = () => {
  try {
    return (
      window.localStorage.getItem(CURRICULUM_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_CURRICULUM_STORAGE_KEY) ||
      DEFAULT_PUBLIC_CURRICULUM
    );
  } catch {
    return DEFAULT_PUBLIC_CURRICULUM;
  }
};

const readSessionAppMetadata = (session: Session): SessionAppMetadata | null => {
  const metadata = session.user.app_metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  return metadata as SessionAppMetadata;
};

export default function App() {
  const [sessionReady, setSessionReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [publicLocaleOverride, setPublicLocaleOverride] = useState<AppLocale | null>(() => readSavedPublicLocale());

  const publicLocale = useMemo(
    () => publicLocaleOverride ?? getLocaleForCurriculum(readLastKnownCurriculum()),
    [publicLocaleOverride, session],
  );
  const isBasque = publicLocale === 'eu';
  const t = useCallback((es: string, eu: string) => (isBasque ? eu : es), [isBasque]);

  const handleChangePublicLocale = useCallback((next: AppLocale) => {
    setPublicLocaleOverride(next);
    try {
      window.localStorage.setItem(PUBLIC_LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore blocked storage
    }
  }, []);

  useEffect(() => {
    let disposed = false;

    getSafeSupabaseSession()
      .then((nextSession) => {
        if (disposed) return;
        setSession(nextSession);
        setObservabilityUser(nextSession?.user.id ?? null);
        setSessionReady(true);
      })
      .catch((error) => {
        if (disposed) return;
        captureClientException(error, { area: 'session_bootstrap' });
        setAuthError(
          error instanceof Error ? error.message : t('No se ha podido leer la sesión.', 'Ezin izan da saioa irakurri.'),
        );
        setSessionReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setObservabilityUser(nextSession?.user.id ?? null);
      setAuthError(null);
    });

    return () => {
      disposed = true;
      subscription.unsubscribe();
    };
  }, [t]);

  const handleLogin = useCallback(async (username: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const nextSession = await loginWithUsername(username, password);
      setSession(nextSession);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : t('No se ha podido iniciar sesión.', 'Ezin izan da saioa hasi.'),
      );
    } finally {
      setAuthLoading(false);
    }
  }, [t]);

  if (supabaseConfigError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-10 text-center">
        <div className="mb-6 max-w-md rounded-3xl border border-rose-100 bg-rose-50 p-6 text-rose-600 shadow-sm">
          <h1 className="mb-2 text-xl font-bold">{t('Error de configuración', 'Konfigurazio errorea')}</h1>
          <p className="font-medium">
            {t(
              'Faltan las variables de entorno de Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).',
              'Supabase ingurune-aldagaiak falta dira (VITE_SUPABASE_URL eta VITE_SUPABASE_ANON_KEY).',
            )}
          </p>
        </div>
      </main>
    );
  }

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <AppErrorBoundary>
        <LocaleProvider locale={publicLocale}>
          <AuthScreen
            error={authError}
            loading={authLoading}
            onSubmit={handleLogin}
            onChangeLocale={handleChangePublicLocale}
          />
        </LocaleProvider>
      </AppErrorBoundary>
    );
  }

  const appMetadata = readSessionAppMetadata(session);
  const appRole = typeof appMetadata?.role === 'string' ? appMetadata.role : '';
  const isRestrictedQuestionBankViewer = appRole === 'restricted_question_bank_viewer';

  return (
    <AppErrorBoundary>
      <LocaleProvider locale={publicLocale}>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          }
        >
          <AssignmentGate key={session.user.id} session={session} restricted={isRestrictedQuestionBankViewer} />
        </Suspense>
      </LocaleProvider>
    </AppErrorBoundary>
  );
}
