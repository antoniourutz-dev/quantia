import { useMemo, useState } from 'react';
import ArrowLeft from 'lucide-react/dist/esm/icons/arrow-left';
import Eye from 'lucide-react/dist/esm/icons/eye';
import EyeOff from 'lucide-react/dist/esm/icons/eye-off';
import Summit from '../features/kuantia3/Summit';
import { Brand } from '../features/preparation/Brand';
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
        ? 'Zer landuko duzu gaur?'
        : '¿Qué vas a preparar hoy?',
    [isBasque],
  );

  const subhead = useMemo(
    () =>
      isBasque
        ? 'Antolatu astea, landu zalantzak eta ikusi zer errepasatu hurrengo saioan.'
        : 'Organiza tu semana, practica lo que más te cuesta y descubre qué repasar en la próxima sesión.',
    [isBasque],
  );

  return (
    <main className="kp-access">
      <div className="kp-login">
        <header className="kp-ident">
          <div><Brand/></div>
        {onChangeLocale ? (
          <div className="flex justify-end">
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

        </header>
        <div className="kp-login-grid">
          <section className="kp-cover">
            <Summit/>
            <div>
              <span>{t('Tu preparación','Zure prestakuntza')}</span>
              <h1>{headline}</h1>
              <p>{subhead}</p>
            </div>
          </section>
          <div className="kp-form">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                  <ShieldCheck size={16} aria-hidden="true"/>
                  {t('Inicio de sesión', 'Saio hasiera')}
                </span>
                <h2 className="mt-1.5 text-3xl font-bold text-slate-900 tracking-tight">{t('Accede', 'Sartu')}</h2>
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
