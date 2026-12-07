import { useMemo, useState } from 'react';
import ArrowLeft from 'lucide-react/dist/esm/icons/arrow-left';
import Eye from 'lucide-react/dist/esm/icons/eye';
import EyeOff from 'lucide-react/dist/esm/icons/eye-off';
import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import LogIn from 'lucide-react/dist/esm/icons/log-in';
import ShieldCheck from 'lucide-react/dist/esm/icons/shield-check';
import { useAppLocale, type AppLocale } from '../lib/locale';

interface AuthScreenProps {
  error: string | null;
  loading: boolean;
  onSubmit: (username: string, password: string) => Promise<void>;
  onBack?: () => void;
  onChangeLocale?: (next: AppLocale) => void;
}

export default function AuthScreen({
  error,
  loading,
  onSubmit,
  onBack,
  onChangeLocale,
}: AuthScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = (es: string, eu: string) => (isBasque ? eu : es);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit(username, password);
  };

  const headline = useMemo(
    () =>
      isBasque
        ? 'Sartu zure prestakuntza-ingurunera'
        : 'Entra a tu entorno de preparación',
    [isBasque],
  );

  const subhead = useMemo(
    () =>
      isBasque
        ? 'Sarbidea kontrolatua da. Sarbidea baduzu, hasi saioa.'
        : 'Acceso controlado. Si ya tienes cuenta asignada, inicia sesión.',
    [isBasque],
  );

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-gradient-to-br from-white via-slate-50 to-indigo-50 py-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:py-12 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] [@media(max-height:800px)]:sm:py-8">
      <div className="absolute top-0 right-0 -mt-28 -mr-28 h-[760px] w-[760px] rounded-full bg-indigo-500 opacity-15 blur-[170px]" />
      <div className="absolute bottom-0 left-0 -mb-28 -ml-28 h-[560px] w-[560px] rounded-full bg-emerald-500 opacity-10 blur-[150px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(99,102,241,0.08),transparent_45%),radial-gradient(circle_at_85%_70%,rgba(16,185,129,0.06),transparent_45%)]" />

      <div className="relative z-10 w-full max-w-md lg:max-w-6xl">
        {onChangeLocale ? (
          <div className="mb-4 flex justify-end">
            <div
              role="group"
              aria-label={t('Idioma de la interfaz', 'Interfazearen hizkuntza')}
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white/90 p-1 shadow-sm"
            >
              {(['es', 'eu'] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeLocale(code)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-8 items-start">
          <div className="hidden rounded-[3rem] border border-slate-100 bg-white p-10 md:p-12 [@media(max-height:800px)]:p-8 shadow-xl lg:block">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="inline-flex items-center gap-3 rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-700">
                <GraduationCap size={14} aria-hidden="true" />
                kuantia
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">
                <ShieldCheck size={14} aria-hidden="true" />
                {t('Acceso controlado', 'Sarbide kontrolatua')}
              </div>
            </div>

            <h1 className="mt-8 text-4xl md:text-5xl font-black leading-[1.05] tracking-tight text-slate-900">
              {headline}
            </h1>
            <p className="mt-5 text-lg font-medium text-slate-600 leading-relaxed">{subhead}</p>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { k: t('Estudio', 'Ikasketa'), v: t('Temario, notas y subrayados', 'Gai-zerrenda, oharrak eta azpimarrak') },
                { k: t('Tests', 'Testak'), v: t('Simulacros y repaso de fallos', 'Simulakroak eta akatsen errepasoa') },
                { k: t('Progreso', 'Aurrerapena'), v: t('Nota neta y temas clave', 'Nota garbia eta gai gakoak') },
              ].map((item) => (
                <div key={item.k} className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">{item.k}</div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900">{item.v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2.5rem] lg:rounded-[3rem] border border-slate-100 bg-white p-5 sm:p-10 md:p-12 [@media(max-height:800px)]:sm:p-8 shadow-xl lg:mx-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 lg:hidden">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.28em] text-indigo-700">
                <GraduationCap size={14} aria-hidden="true" />
                kuantia
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <ShieldCheck size={12} aria-hidden="true" />
                {t('Acceso controlado', 'Sarbide kontrolatua')}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-slate-500">
                  {t('Inicio de sesión', 'Saio hasiera')}
                </div>
                <h1 className="mt-1.5 text-3xl font-black text-slate-900 tracking-tight lg:hidden">
                  {t('Accede', 'Sartu')}
                </h1>
                <h2 className="mt-1.5 hidden text-3xl font-black text-slate-900 tracking-tight lg:block">
                  {t('Accede', 'Sartu')}
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 lg:hidden">{subhead}</p>
              </div>
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {t('Volver', 'Itzuli')}
                </button>
              ) : null}
            </div>

            <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-username"
                  className="ml-1 block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t('Usuario o correo electrónico', 'Erabiltzailea edo helbide elektronikoa')}
                </label>
                <input
                  id="auth-username"
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-base font-semibold text-slate-800 outline-none transition-all focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 lg:text-sm"
                  placeholder={t('tu.usuario o correo@ejemplo.com', 'zure.erabiltzailea edo posta@adibidea.eus')}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="ml-1 block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t('Contraseña', 'Pasahitza')}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 pr-12 text-base font-semibold text-slate-800 outline-none transition-all focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 lg:text-sm"
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? t('Ocultar contraseña', 'Pasahitza ezkutatu')
                        : t('Mostrar contraseña', 'Pasahitza erakutsi')
                    }
                    className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-semibold text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading || !username.trim() || !password.trim()}
                className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-indigo-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                )}
                {t('Iniciar sesión', 'Saioa hasi')}
              </button>

              <p className="pt-1 text-center text-xs leading-relaxed text-slate-500">
                {t(
                  '¿Necesitas acceso o has olvidado tu contraseña? Contacta con tu academia o administrador para recibir tus credenciales.',
                  'Sarbidea behar duzu edo pasahitza ahaztu zaizu? Jarri harremanetan zure akademia edo administratzailearekin.',
                )}
              </p>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
