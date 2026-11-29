import { supabase } from './supabaseClient';
import { supabaseAnonKey, supabaseUrl } from './supabaseConfig';
import { buildLegacyInternalEmails } from './authUsername';

type LoginFunctionResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
};

const getLoginFunctionUrl = () =>
  import.meta.env.VITE_LOGIN_WITH_USERNAME_FUNCTION_URL ||
  `${supabaseUrl}/functions/v1/login-with-username`;

const INVALID_CREDENTIALS_MESSAGE = 'Usuario o contraseña incorrectos. Revisa tus datos.';
const GENERIC_LOGIN_ERROR = 'No se ha podido iniciar sesión. Inténtalo de nuevo.';
const CONNECTION_LOGIN_ERROR = 'No se ha podido conectar con el servicio de acceso. Inténtalo de nuevo en unos momentos.';

const normalizeAuthErrorMessage = (rawMessage?: string | null) => {
  const message = String(rawMessage ?? '').trim();
  if (!message) return GENERIC_LOGIN_ERROR;
  if (/invalid login credentials|usuario o contrase|usuario no encontrado/i.test(message)) {
    return INVALID_CREDENTIALS_MESSAGE;
  }
  if (/email not confirmed/i.test(message)) {
    return 'Tu cuenta todavía no está confirmada. Contacta con tu administrador.';
  }
  if (/user is banned|banned/i.test(message)) {
    return 'Tu cuenta está desactivada temporalmente. Contacta con tu administrador.';
  }
  if (/too many requests|rate limit/i.test(message)) {
    return 'Demasiados intentos seguidos. Espera un minuto antes de volver a intentarlo.';
  }
  if (/fetch|network|failed to fetch/i.test(message)) {
    return CONNECTION_LOGIN_ERROR;
  }
  return GENERIC_LOGIN_ERROR;
};

const signInWithLegacyEmail = async (username: string, password: string) => {
  let lastMessage = GENERIC_LOGIN_ERROR;

  for (const email of buildLegacyInternalEmails(username)) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error && data.session) {
      return data.session;
    }

    lastMessage = normalizeAuthErrorMessage(error?.message);
  }

  throw new Error(lastMessage);
};

const tryLegacyFallback = async (username: string, password: string, technicalReason?: string) => {
  try {
    return await signInWithLegacyEmail(username, password);
  } catch (legacyError) {
    if (technicalReason) {
      console.error('[auth] Username login fallback failed:', technicalReason, legacyError);
    }
    const legacyMessage =
      legacyError instanceof Error
        ? normalizeAuthErrorMessage(legacyError.message)
        : GENERIC_LOGIN_ERROR;

    throw new Error(legacyMessage);
  }
};

export const loginWithUsername = async (username: string, password: string) => {
  const normalizedUsername = username.trim();
  if (normalizedUsername.includes('@')) {
    return await tryLegacyFallback(normalizedUsername, password);
  }

  try {
    const response = await fetch(getLoginFunctionUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
      },
      body: JSON.stringify({ username: normalizedUsername, password }),
    });

    const payload = (await response.json().catch(() => null)) as
      | (Partial<LoginFunctionResponse> & { message?: string })
      | null;

    if (response.status === 404) {
      return await tryLegacyFallback(
        normalizedUsername,
        password,
        'Edge Function login-with-username returned 404',
      );
    }

    if (!response.ok || !payload?.access_token || !payload.refresh_token) {
      if (response.status === 401) {
        return await tryLegacyFallback(
          normalizedUsername,
          password,
          payload?.message || 'HTTP 401 from login-with-username',
        );
      }
      return await tryLegacyFallback(
        normalizedUsername,
        password,
        payload?.message || `HTTP ${response.status} from login-with-username`,
      );
    }

    const { data, error } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });

    if (error || !data.session) {
      throw new Error(GENERIC_LOGIN_ERROR);
    }

    return data.session;
  } catch (error) {
    const isNetworkLevelFailure =
      error instanceof TypeError ||
      (error instanceof Error && /fetch|network|failed to fetch/i.test(error.message));

    if (isNetworkLevelFailure) {
      return await tryLegacyFallback(
        normalizedUsername,
        password,
        error instanceof Error ? error.message : 'Network failure',
      );
    }

    if (error instanceof Error && error.message) {
      throw new Error(normalizeAuthErrorMessage(error.message));
    }

    throw new Error(CONNECTION_LOGIN_ERROR);
  }
};
