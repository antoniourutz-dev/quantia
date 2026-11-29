import { createClient, type Session } from '@supabase/supabase-js';
import { supabaseAnonKey, supabaseUrl } from './supabaseConfig';

const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
const supabaseAuthStorageKey = `sb-${projectRef}-auth-token`;
const supabaseAuthStorageKeys = [
  supabaseAuthStorageKey,
  `${supabaseAuthStorageKey}-code-verifier`,
  'supabase.auth.token',
  'supabase.auth.token-code-verifier',
];

const getBrowserStorages = (): Storage[] => {
  if (typeof window === 'undefined') return [];
  const storages: Storage[] = [];
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {
    // Storage access may be blocked in private browsing or sandboxed iframes.
  }
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {
    // Ignore blocked sessionStorage.
  }
  return storages;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '';
};

const readAuthErrorMessage = (payload: unknown) => {
  if (!payload || typeof payload !== 'object') return '';
  const record = payload as Record<string, unknown>;
  return getErrorMessage(record.error_description ?? record.msg ?? record.message ?? '');
};

export const isInvalidRefreshTokenError = (error: unknown) => {
  const message = getErrorMessage(error).toLowerCase();
  return message.includes('invalid refresh token') || message.includes('refresh token not found');
};

const hasSessionTokenShape = (value: unknown): boolean => {
  if (!value || typeof value !== 'object') return false;

  if (Array.isArray(value)) {
    return value.some((entry) => hasSessionTokenShape(entry));
  }

  const record = value as Record<string, unknown>;
  const accessToken = typeof record.access_token === 'string' ? record.access_token.trim() : '';
  const refreshToken = typeof record.refresh_token === 'string' ? record.refresh_token.trim() : '';

  if (accessToken || refreshToken) {
    return Boolean(accessToken && refreshToken);
  }

  return (
    hasSessionTokenShape(record.currentSession) ||
    hasSessionTokenShape(record.session) ||
    hasSessionTokenShape(record.data)
  );
};

export const clearSupabaseAuthStorage = () => {
  for (const storage of getBrowserStorages()) {
    for (const key of supabaseAuthStorageKeys) {
      try {
        storage.removeItem(key);
      } catch {
        // Ignore storage write errors.
      }
    }
  }
};

const sanitizeSupabaseAuthStorage = () => {
  for (const storage of getBrowserStorages()) {
    let rawValue: string | null = null;
    try {
      rawValue = storage.getItem(supabaseAuthStorageKey);
    } catch {
      continue;
    }
    if (!rawValue) continue;

    try {
      const parsedValue = JSON.parse(rawValue) as unknown;
      if (!hasSessionTokenShape(parsedValue)) {
        clearSupabaseAuthStorage();
        return;
      }
    } catch {
      clearSupabaseAuthStorage();
      return;
    }
  }
};

sanitizeSupabaseAuthStorage();

const safeFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof Request ? input.url : '';

  if (response.status === 400 && /\/auth\/v1\/token\b/i.test(url) && /grant_type=refresh_token/i.test(url)) {
    const payload = (await response.clone().json().catch(() => null)) as unknown;
    if (isInvalidRefreshTokenError(readAuthErrorMessage(payload))) {
      clearSupabaseAuthStorage();
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    const text = await response.text().catch(() => '');
    const snippet = text.trim().slice(0, 120);
    throw new Error(`Respuesta HTML inesperada (${response.status}) desde ${url || 'fetch'}. ${snippet}`);
  }
  return response;
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: safeFetch } });

export const getSafeSupabaseSession = async (): Promise<Session | null> => {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (!error) {
    return session;
  }

  if (isInvalidRefreshTokenError(error)) {
    clearSupabaseAuthStorage();
    return null;
  }

  throw error;
};
