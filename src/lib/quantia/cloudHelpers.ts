import { supabase } from '../supabaseClient';

export type PostgrestLikeError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

export const normalizeEmail = (value: string | null | undefined) =>
  String(value ?? '').trim().toLowerCase();

export const mapPracticeCloudError = (error: PostgrestLikeError) => {
  const message = String(error.message ?? '');
  const normalizedMessage = message.toLowerCase();

  if (
    normalizedMessage.includes('service is unavailable') ||
    normalizedMessage.includes('bad gateway') ||
    normalizedMessage.includes('gateway timeout') ||
    normalizedMessage.includes('temporarily unavailable') ||
    normalizedMessage.includes('timeout')
  ) {
    return 'El backend de Supabase no esta disponible ahora mismo (proyecto pausado o caida temporal). Reactiva el proyecto en Supabase y vuelve a intentarlo.';
  }
  if (error.code === '42501' || normalizedMessage.includes('not_authenticated')) {
    return 'La sesion ha caducado. Vuelve a iniciar sesion.';
  }
  if (
    normalizedMessage.includes('permission denied') ||
    normalizedMessage.includes('insufficient privilege') ||
    normalizedMessage.includes('row level security') ||
    normalizedMessage.includes('rls')
  ) {
    return 'No hay permisos para leer la tabla de preguntas desde la app (RLS/policies). Activa una policy SELECT para el rol authenticated (o anon si procede) en la tabla preguntas.';
  }
  if (normalizedMessage.includes('could not find the function')) {
    return 'Faltan RPCs del backend de practica en Supabase. Revisa las migraciones.';
  }
  return message || 'No se ha podido completar la operacion.';
};

const getErrorSignature = (error: PostgrestLikeError) =>
  `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();

export const isSchemaCacheSignatureError = (error: PostgrestLikeError) => {
  const signature = getErrorSignature(error);
  return signature.includes('could not find the function') || signature.includes('schema cache');
};

export const isMissingRelationError = (error: PostgrestLikeError) => {
  const signature = getErrorSignature(error);
  return (
    error.code === '42P01' ||
    signature.includes('does not exist') ||
    signature.includes('relation') ||
    signature.includes('could not find the table')
  );
};

export const isMissingColumnError = (error: PostgrestLikeError) => {
  const signature = getErrorSignature(error);
  return error.code === '42703' || signature.includes('column') || signature.includes('field');
};

export const getFreshSessionForFunctionInvoke = async (requiredEmail?: string) => {
  const {
    data: { session: initialSession },
    error,
  } = await supabase.auth.getSession();
  let session = initialSession;

  if (error || !session?.access_token) {
    throw new Error('No hay sesion activa. Inicia sesion de nuevo para guardar el progreso.');
  }

  const expiresAtMs = (session.expires_at ?? 0) * 1000;
  if (expiresAtMs < Date.now() + 90_000) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (!refreshError && refreshed.session?.access_token) {
      session = refreshed.session;
    }
  }

  if (!session?.access_token) {
    throw new Error('No se ha podido refrescar la sesion. Inicia sesion de nuevo.');
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(session.access_token);

  if (userError || !user?.email) {
    throw new Error('La sesion no es valida. Cierra sesion y vuelve a iniciar sesion.');
  }

  if (requiredEmail && normalizeEmail(user.email) !== normalizeEmail(requiredEmail)) {
    throw new Error('Acceso denegado.');
  }

  return {
    ...session,
    user,
  };
};

export const getAccessTokenForFunctionsInvoke = async () => {
  const session = await getFreshSessionForFunctionInvoke();
  return session.access_token;
};
