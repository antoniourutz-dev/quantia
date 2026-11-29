import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';

const DEFAULT_ALLOWED_CURRICULUM_KEYS = ['administrativo', 'auxiliar-administrativo'] as const;

const readText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const canonicalizeAccessKey = (value: string) =>
  value.trim().toLowerCase().replace(/[_\s]+/g, '-').replace(/-+/g, '-');

const getSupabaseUrl = () => Deno.env.get('SUPABASE_URL') ?? '';

const getServiceRoleKey = () =>
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  Deno.env.get('SERVICE_ROLE_KEY') ??
  '';

const getAuthToken = (req: Request) => {
  const authHeader = req.headers.get('authorization') ?? '';
  const [scheme, token] = authHeader.split(/\s+/, 2);
  if (!scheme || !token || scheme.toLowerCase() !== 'bearer') {
    throw new Error('Missing authorization header.');
  }
  return token.trim();
};

const readAllowedCurriculumKeys = () => {
  const fromEnv = readText(Deno.env.get('RESTRICTED_QUESTION_BANK_GUEST_ALLOWED_CURRICULUM_KEYS') ?? '')
    .split(',')
    .map(canonicalizeAccessKey)
    .filter(Boolean);

  if (fromEnv.length > 0) return fromEnv;

  return Array.from(DEFAULT_ALLOWED_CURRICULUM_KEYS);
};

Deno.serve(async (req) => {
  const preflight = corsPreflightResponse(req);
  if (preflight) return preflight;

  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse = (body: unknown, init: ResponseInit = {}) =>
    new Response(JSON.stringify(body), {
      ...init,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        ...corsHeaders,
        ...(init.headers ?? {}),
      },
    });

  try {
    if (req.method !== 'POST') {
      return jsonResponse({ message: 'Method not allowed.' }, { status: 405 });
    }

    const supabaseUrl = getSupabaseUrl();
    const serviceKey = getServiceRoleKey();
    if (!supabaseUrl || !serviceKey) {
      throw new Error('Supabase env missing.');
    }

    const accessToken = getAuthToken(req);
    const allowed = readAllowedCurriculumKeys();

    const service = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data: userData, error: userError } = await service.auth.getUser(accessToken);
    if (userError || !userData.user) {
      return jsonResponse({ message: 'Sesión no válida.' }, { status: 401 });
    }

    const caller = userData.user as unknown as Record<string, unknown>;
    const bannedUntilRaw = typeof caller.banned_until === 'string' ? caller.banned_until : null;
    if (bannedUntilRaw && Date.parse(bannedUntilRaw) > Date.now()) {
      return jsonResponse({ message: 'Acceso denegado.' }, { status: 403 });
    }

    const isAnonymous = caller.is_anonymous === true;
    const currentAppMetadata =
      userData.user.app_metadata && typeof userData.user.app_metadata === 'object'
        ? (userData.user.app_metadata as Record<string, unknown>)
        : {};
    const existingRole = typeof currentAppMetadata.role === 'string' ? currentAppMetadata.role : '';

    if (!isAnonymous || (existingRole && existingRole !== 'restricted_question_bank_viewer')) {
      return jsonResponse(
        { message: 'Solo las sesiones de invitado anónimo pueden activar el acceso restringido.' },
        { status: 403 },
      );
    }

    const userId = userData.user.id;

    const { error: updateError } = await service.auth.admin.updateUserById(userId, {
      app_metadata: {
        ...currentAppMetadata,
        role: 'restricted_question_bank_viewer',
        allowed_curriculum_keys: allowed,
        allowedCurriculumKeys: allowed,
      },
    });
    if (updateError) throw updateError;

    const { error: upsertError } = await service
      .schema('public')
      .from('restricted_question_bank_access')
      .upsert(
        {
          user_id: userId,
          role: 'restricted_question_bank_viewer',
          allowed_curriculum_keys: allowed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
    if (upsertError) throw upsertError;

    return jsonResponse({ userId, role: 'restricted_question_bank_viewer', allowedCurriculumKeys: allowed });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return jsonResponse({ message }, { status: 400 });
  }
});

