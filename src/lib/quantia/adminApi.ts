import { supabase } from '../supabaseClient';
import { supabaseAnonKey, supabaseUrl } from '../supabaseConfig';
import { toDbGrupo, toOptionKey, toSyllabusType } from '../questionContracts';
import { mapQuestion, readNumber, readText } from '../quantiaMappers';
import type {
  AdminQuestionDetail,
  AdminQuestionListItem,
  AdminUserDetail,
  AdminUserListItem,
  OptionKey,
  PracticeQuestionScopeFilter,
  SyllabusType,
} from '../../types';
import {
  getFreshSessionForFunctionInvoke,
  mapPracticeCloudError,
} from './cloudHelpers';

// A manager's permissions are evaluated server-side for every protected operation.
// Avoid any email-based or client-controlled administrative authorization.
export const getQuantiaManagementPermissions = async () => {
  const session = await getFreshSessionForFunctionInvoke();
  const permissions = ['questions.manage', 'catalogs.manage', 'users.manage', 'statistics.read', 'quality.manage'] as const;
  const access = await Promise.all(permissions.map(async (permission) => {
    const { data, error } = await supabase.rpc('has_quantia_permission', { p_permission: permission });
    if (error) throw new Error('No se ha podido validar el acceso administrativo.');
    return [permission, data === true] as const;
  }));
  const owner = await supabase.rpc('quantia_is_owner');
  if (owner.error) throw new Error('No se ha podido validar el acceso administrativo.');
  return { isOwner: owner.data === true, userId: session.user.id, permissions: Object.fromEntries(access) as Record<(typeof permissions)[number], boolean> };
};
const assertAdminSession = async (permission = 'questions.manage') => {
  const session = await getFreshSessionForFunctionInvoke();
  const { data, error } = await supabase.rpc('has_quantia_permission', { p_permission: permission });
  if (error || data !== true) throw new Error('Acceso administrativo denegado.');
  return session;
};

const adminInvokeFunction = async <T = unknown>(functionName: string, body: Record<string, unknown>): Promise<T> => {
  const url = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/${functionName}`;
  const send = async (accessToken: string) =>
    fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: supabaseAnonKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });

  const session = await assertAdminSession('users.manage');
  const response = await send(session.access_token);

  const contentType = response.headers.get('content-type') ?? '';
  const raw = await response.text();
  const normalizedRaw = raw.trim();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    /^<!doctype html\b/i.test(normalizedRaw) ||
    /^<html\b/i.test(normalizedRaw) ||
    /^<head\b/i.test(normalizedRaw) ||
    /^<body\b/i.test(normalizedRaw);

  if (looksLikeHtml) {
    const snippet = normalizedRaw.replace(/\s+/g, ' ').slice(0, 140);
    const deploymentHint =
      response.status === 404
        ? `La Edge Function ${functionName} no parece estar desplegada en Supabase.`
        : `La Edge Function ${functionName} ha respondido con HTML en lugar de JSON.`;
    throw new Error(`${deploymentHint} Revisa el despliegue de funciones. ${snippet}`.trim());
  }

  let parsed: unknown = null;
  try {
    parsed = raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    if (raw) {
      throw new Error(`La Edge Function ${functionName} ha devuelto una respuesta no válida para JSON.`);
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Sesión no válida para invocar Edge Functions. Cierra sesión y vuelve a iniciar sesión.');
    }
    const parsedObject =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const errorLabel =
      parsedObject && typeof parsedObject.error === 'string'
        ? String(parsedObject.error)
        : parsedObject && typeof parsedObject.message === 'string'
          ? String(parsedObject.message)
          : typeof parsed === 'string'
            ? parsed
            : '';
    const detail =
      parsedObject && typeof parsedObject.detail === 'string' ? String(parsedObject.detail) : '';
    const message =
      (detail ? `${errorLabel}: ${detail}` : errorLabel) ||
      `Edge Function ${functionName} fallo (${response.status}).`;
    throw new Error(message);
  }

  return parsed as T;
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const mapAdminQuestionListItem = (row: Record<string, unknown>): AdminQuestionListItem | null => {
  const id = readText(row.id ?? row.question_id ?? row.uuid ?? row.slug);
  if (!id) return null;
  const text = readText(row.pregunta ?? row.question_text ?? row.text);
  if (!text) return null;
  const syllabus = toSyllabusType(
    row.grupo ?? row.scope ?? row.syllabus ?? row.temario_pregunta ?? row.tema_pregunta ?? row.subject_key,
  );
  const correctAnswer = toOptionKey(row.respuesta_correcta ?? row.correct_answer ?? row.correctAnswer);
  const number = readNumber(row.numero ?? row.question_number ?? row.number);
  return {
    id,
    oppositionId: readText(row.opposition_id ?? row.oposicion_id ?? row.oppositionId) ?? null,
    curriculum: readText(row.curriculum ?? row.oposicion ?? row.opposition) ?? null,
    curriculumKey: readText(row.curriculum_key ?? row.curriculumKey) ?? null,
    number,
    text,
    correctAnswer,
    syllabus,
    category: readText(row.subject_key ?? row.category) ?? null,
    lawReference: readText(row.ley_referencia ?? row.law_reference ?? row.lawReference) ?? null,
    topic: readText(row.temario_pregunta ?? row.topic ?? row.block ?? row.temario) ?? null,
    languageCode: readText(row.language_code ?? row.languageCode) ?? null,
    difficulty: readNumber(row.difficulty) ?? null,
    updatedAt: readText(row.updated_at ?? row.updatedAt) ?? null,
  };
};

export const adminFindAdjacentQuestionId = async (params: {
  direction: 'prev' | 'next';
  oppositionId: string;
  curriculum?: string | null;
  curriculumKey?: string | null;
  syllabus: SyllabusType;
  fromNumber: number;
  languageCode?: string | null;
  topic?: string | null;
}): Promise<{ id: string; number: number } | null> => {
  await assertAdminSession();
  const oppositionId = readText(params.oppositionId);
  if (!oppositionId) throw new Error('opposition_id inválido.');
  const fromNumber = typeof params.fromNumber === 'number' && Number.isFinite(params.fromNumber) ? params.fromNumber : NaN;
  if (!Number.isFinite(fromNumber)) throw new Error('Número inválido.');

  let query = supabase
    .from('preguntas')
    .select('id,numero')
    .eq('opposition_id', oppositionId)
    .eq('grupo', toDbGrupo(params.syllabus));

  const curriculum = readText(params.curriculum);
  if (curriculum) query = query.eq('curriculum', curriculum);
  const curriculumKey = readText(params.curriculumKey);
  if (curriculumKey) query = query.eq('curriculum_key', curriculumKey);
  const languageCode = readText(params.languageCode);
  if (languageCode) query = query.eq('language_code', languageCode);
  const topic = readText(params.topic);
  if (topic) query = query.eq('temario_pregunta', topic);

  query =
    params.direction === 'next'
      ? query.gt('numero', fromNumber).order('numero', { ascending: true }).order('id', { ascending: true })
      : query.lt('numero', fromNumber).order('numero', { ascending: false }).order('id', { ascending: false });

  const { data, error } = await query.limit(1);
  if (error) throw new Error(mapPracticeCloudError(error));
  const row = Array.isArray(data) ? ((data[0] ?? null) as Record<string, unknown> | null) : null;
  if (!row) return null;
  const id = readText(row.id);
  const number = readNumber(row.numero, NaN);
  if (!id || !Number.isFinite(number)) return null;
  return { id, number };
};

export const adminListQuestions = async (params: {
  curriculum?: string | null;
  oppositionId?: string | null;
  curriculumKey?: string | null;
  questionScope?: PracticeQuestionScopeFilter;
  search?: string;
  topic?: string | null;
  lawReference?: string | null;
  languageCode?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<{ items: AdminQuestionListItem[]; page: number; pageSize: number; hasNextPage: boolean }> => {
  await assertAdminSession();
  const page = Math.max(1, Math.round(params.page ?? 1));
  const pageSize = Math.max(10, Math.min(200, Math.round(params.pageSize ?? 50)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('preguntas')
    .select(
      'id,opposition_id,curriculum,curriculum_key,numero,pregunta,respuesta_correcta,grupo,ley_referencia,temario_pregunta,subject_key,language_code,difficulty,updated_at',
      { count: 'exact' },
    )
    .order('updated_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  const curriculum = readText(params.curriculum);
  if (curriculum) {
    query = query.eq('curriculum', curriculum);
  }

  const oppositionId = readText(params.oppositionId);
  if (oppositionId) {
    query = query.eq('opposition_id', oppositionId);
  }

  const curriculumKey = readText(params.curriculumKey);
  if (curriculumKey) {
    query = query.eq('curriculum_key', curriculumKey);
  }

  const scope = params.questionScope ?? 'all';
  if (scope === 'common') query = query.eq('grupo', 'comun');
  if (scope === 'specific') query = query.eq('grupo', 'especifico');

  const search = readText(params.search);
  if (search) {
    const asNumber = Number(search);
    if (Number.isFinite(asNumber) && String(search).trim().length <= 6) {
      query = query.eq('numero', asNumber);
    } else {
      const escaped = String(search).replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim();
      query = query.or(`pregunta.ilike.%${escaped}%,temario_pregunta.ilike.%${escaped}%,ley_referencia.ilike.%${escaped}%`);
    }
  }

  const topic = readText(params.topic);
  if (topic) {
    query = query.ilike('temario_pregunta', `%${topic}%`);
  }

  const lawReference = readText(params.lawReference);
  if (lawReference) {
    query = query.ilike('ley_referencia', `%${lawReference}%`);
  }

  const languageCode = readText(params.languageCode);
  if (languageCode) {
    query = query.eq('language_code', languageCode);
  }

  const { data, error, count } = await query;
  if (error) throw new Error(mapPracticeCloudError(error));

  const items = (Array.isArray(data) ? data : [])
    .map((row) => mapAdminQuestionListItem((row ?? null) as Record<string, unknown>))
    .filter(Boolean) as AdminQuestionListItem[];

  const total = typeof count === 'number' ? count : items.length;
  return {
    items,
    page,
    pageSize,
    hasNextPage: to < total,
  };
};

export const adminGetQuestionDetail = async (questionId: string): Promise<AdminQuestionDetail> => {
  await assertAdminSession();
  const id = readText(questionId);
  if (!id) throw new Error('Pregunta inválida.');
  const { data, error } = await supabase.from('preguntas').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(mapPracticeCloudError(error));
  if (!data) throw new Error('No se ha encontrado la pregunta seleccionada.');

  const mapped = mapQuestion((data ?? null) as Record<string, unknown>);
  if (!mapped) throw new Error('No se ha podido interpretar la pregunta seleccionada.');
  const listItem = mapAdminQuestionListItem((data ?? null) as Record<string, unknown>);
  if (!listItem) throw new Error('No se ha podido interpretar la pregunta seleccionada.');

  return {
    ...listItem,
    options: mapped.options,
    explanation: mapped.explanation,
    editorialExplanation: readText((data as Record<string, unknown>).explicacion_editorial) ?? null,
    questionScopeKey: readText((data as Record<string, unknown>).question_scope_key) ?? null,
    subjectKey: readText((data as Record<string, unknown>).subject_key) ?? null,
    subjectId: readText((data as Record<string, unknown>).subject_id) ?? null,
    scopeId: readText((data as Record<string, unknown>).scope_id) ?? null,
    generalLawId: readText((data as Record<string, unknown>).general_law_id) ?? null,
    generalLawBlockId: readText((data as Record<string, unknown>).general_law_block_id) ?? null,
    generalLawQuestionType: readText((data as Record<string, unknown>).general_law_question_type) ?? null,
    dominantTrapType: readText((data as Record<string, unknown>).dominant_trap_type) ?? null,
  };
};

export const adminCreateQuestion = async (input: {
  oppositionId: string;
  curriculum: string;
  curriculumKey?: string | null;
  syllabus: SyllabusType;
  number: number | null;
  text: string;
  options: { a: string; b: string; c?: string | null; d?: string | null };
  correctAnswer: OptionKey;
  explanation: string | null;
  editorialExplanation?: string | null;
  topic?: string | null;
  lawReference?: string | null;
  questionScopeKey?: string | null;
  subjectKey?: string | null;
  subjectId?: string | null;
  scopeId?: string | null;
  generalLawId?: string | null;
  generalLawBlockId?: string | null;
  generalLawQuestionType?: string | null;
  dominantTrapType?: string | null;
  languageCode?: string | null;
  difficulty?: number | null;
}): Promise<AdminQuestionDetail> => {
  await assertAdminSession();

  const oppositionId = readText(input.oppositionId);
  const curriculum = readText(input.curriculum);
  const text = readText(input.text);
  if (!oppositionId || !isUuid(oppositionId)) throw new Error('La oposición (opposition_id) es obligatoria.');
  if (!curriculum) throw new Error('El curriculum es obligatorio.');
  if (!text) throw new Error('La pregunta es obligatoria.');
  const a = readText(input.options.a);
  const b = readText(input.options.b);
  const c = readText(input.options.c);
  const d = readText(input.options.d);
  if (!a || !b) throw new Error('Las opciones A y B son obligatorias.');
  if (input.correctAnswer === 'c' && !c) throw new Error('La opción C es obligatoria si es la respuesta correcta.');
  if (input.correctAnswer === 'd' && !d) throw new Error('La opción D es obligatoria si es la respuesta correcta.');

  const generalLawId = readText(input.generalLawId);
  const generalLawBlockId = readText(input.generalLawBlockId);
  const curriculumKey = readText(input.curriculumKey);
  if (generalLawId && (!generalLawBlockId || !curriculumKey)) {
    throw new Error('Para preguntas de leyes generales, general_law_id requiere general_law_block_id y curriculum_key.');
  }

  const payload: Record<string, unknown> = {
    opposition_id: oppositionId,
    curriculum,
    curriculum_key: curriculumKey ?? null,
    grupo: toDbGrupo(input.syllabus),
    numero: typeof input.number === 'number' && Number.isFinite(input.number) ? input.number : null,
    pregunta: text,
    opcion_a: a,
    opcion_b: b,
    opcion_c: c ?? null,
    opcion_d: d ?? null,
    respuesta_correcta: input.correctAnswer,
    explicacion: readText(input.explanation) ?? null,
    explicacion_editorial: readText(input.editorialExplanation) ?? null,
    ley_referencia: readText(input.lawReference) ?? null,
    temario_pregunta: readText(input.topic) ?? null,
    question_scope_key: readText(input.questionScopeKey) ?? null,
    subject_key: readText(input.subjectKey) ?? null,
    subject_id: readText(input.subjectId) ?? null,
    scope_id: readText(input.scopeId) ?? null,
    general_law_id: generalLawId ?? null,
    general_law_block_id: generalLawBlockId ?? null,
    general_law_question_type: readText(input.generalLawQuestionType) ?? null,
    dominant_trap_type: readText(input.dominantTrapType) ?? null,
    language_code: readText(input.languageCode) ?? null,
    difficulty: typeof input.difficulty === 'number' && Number.isFinite(input.difficulty) ? input.difficulty : null,
  };

  const { data, error } = await supabase.from('preguntas').insert(payload).select('*').single();
  if (error) throw new Error(mapPracticeCloudError(error));

  const created = await adminGetQuestionDetail(readText((data as unknown as Record<string, unknown>)?.id) ?? '');
  return created;
};

export const adminUpdateQuestion = async (
  questionId: string,
  input: {
    oppositionId: string;
    curriculum: string;
    curriculumKey?: string | null;
    syllabus: SyllabusType;
    number: number | null;
    text: string;
    options: { a: string; b: string; c?: string | null; d?: string | null };
    correctAnswer: OptionKey;
    explanation: string | null;
    editorialExplanation?: string | null;
    topic?: string | null;
    lawReference?: string | null;
    questionScopeKey?: string | null;
    subjectKey?: string | null;
    subjectId?: string | null;
    scopeId?: string | null;
    generalLawId?: string | null;
    generalLawBlockId?: string | null;
    generalLawQuestionType?: string | null;
    dominantTrapType?: string | null;
    languageCode?: string | null;
    difficulty?: number | null;
  },
): Promise<AdminQuestionDetail> => {
  await assertAdminSession();
  const id = readText(questionId);
  if (!id) throw new Error('Pregunta inválida.');

  const oppositionId = readText(input.oppositionId);
  const curriculum = readText(input.curriculum);
  const text = readText(input.text);
  if (!oppositionId || !isUuid(oppositionId)) throw new Error('La oposición (opposition_id) es obligatoria.');
  if (!curriculum) throw new Error('El curriculum es obligatorio.');
  if (!text) throw new Error('La pregunta es obligatoria.');
  const a = readText(input.options.a);
  const b = readText(input.options.b);
  const c = readText(input.options.c);
  const d = readText(input.options.d);
  if (!a || !b) throw new Error('Las opciones A y B son obligatorias.');
  if (input.correctAnswer === 'c' && !c) throw new Error('La opción C es obligatoria si es la respuesta correcta.');
  if (input.correctAnswer === 'd' && !d) throw new Error('La opción D es obligatoria si es la respuesta correcta.');

  const generalLawId = readText(input.generalLawId);
  const generalLawBlockId = readText(input.generalLawBlockId);
  const curriculumKey = readText(input.curriculumKey);
  if (generalLawId && (!generalLawBlockId || !curriculumKey)) {
    throw new Error('Para preguntas de leyes generales, general_law_id requiere general_law_block_id y curriculum_key.');
  }

  const payload: Record<string, unknown> = {
    opposition_id: oppositionId,
    curriculum,
    curriculum_key: curriculumKey ?? null,
    grupo: toDbGrupo(input.syllabus),
    numero: typeof input.number === 'number' && Number.isFinite(input.number) ? input.number : null,
    pregunta: text,
    opcion_a: a,
    opcion_b: b,
    opcion_c: c ?? null,
    opcion_d: d ?? null,
    respuesta_correcta: input.correctAnswer,
    explicacion: readText(input.explanation) ?? null,
    explicacion_editorial: readText(input.editorialExplanation) ?? null,
    ley_referencia: readText(input.lawReference) ?? null,
    temario_pregunta: readText(input.topic) ?? null,
    question_scope_key: readText(input.questionScopeKey) ?? null,
    subject_key: readText(input.subjectKey) ?? null,
    subject_id: readText(input.subjectId) ?? null,
    scope_id: readText(input.scopeId) ?? null,
    general_law_id: generalLawId ?? null,
    general_law_block_id: generalLawBlockId ?? null,
    general_law_question_type: readText(input.generalLawQuestionType) ?? null,
    dominant_trap_type: readText(input.dominantTrapType) ?? null,
    language_code: readText(input.languageCode) ?? null,
    difficulty: typeof input.difficulty === 'number' && Number.isFinite(input.difficulty) ? input.difficulty : null,
  };

  const { error } = await supabase.from('preguntas').update(payload).eq('id', id);
  if (error) throw new Error(mapPracticeCloudError(error));

  return adminGetQuestionDetail(id);
};

export const adminResolveOppositionConfigByOppositionId = async (
  oppositionId: string,
): Promise<{ curriculum: string | null; curriculumKey: string | null }> => {
  await assertAdminSession();
  const normalized = readText(oppositionId);
  if (!normalized) return { curriculum: null, curriculumKey: null };
  try {
    const { data, error } = await supabase
      .from('opposition_configs')
      .select('config_json')
      .eq('opposition_id', normalized)
      .maybeSingle();
    if (error) return { curriculum: null, curriculumKey: null };
    const record = (data ?? null) as Record<string, unknown> | null;
    const cfg = (record?.config_json ?? null) as Record<string, unknown> | null;
    return {
      curriculum: readText(cfg?.curriculum) ?? null,
      curriculumKey: readText(cfg?.curriculum_key ?? cfg?.curriculumKey) ?? null,
    };
  } catch {
    return { curriculum: null, curriculumKey: null };
  }
};

export const adminListUsers = async (params: {
  search?: string;
  page?: number;
  perPage?: number;
}): Promise<{ items: AdminUserListItem[]; page: number; perPage: number; total: number | null }> => {
  await assertAdminSession('users.manage');
  const payload = await adminInvokeFunction<Record<string, unknown>>('admin-users', {
    action: 'list',
    search: readText(params.search) ?? null,
    page: Math.max(1, Math.round(params.page ?? 1)),
    perPage: Math.max(10, Math.min(200, Math.round(params.perPage ?? 50))),
  });
  const itemsRaw = (payload?.items ?? []) as unknown[];
  const items: AdminUserListItem[] = itemsRaw
    .map((row) => (row ?? null) as Record<string, unknown>)
    .map((row) => ({
      userId: readText(row.userId ?? row.user_id) ?? '',
      email: readText(row.email) ?? null,
      createdAt: readText(row.createdAt ?? row.created_at) ?? null,
      lastSignInAt: readText(row.lastSignInAt ?? row.last_sign_in_at) ?? null,
      currentUsername: readText(row.currentUsername ?? row.current_username) ?? null,
      activeOppositionId: readText(row.activeOppositionId ?? row.active_opposition_id ?? row.opposition_id) ?? null,
      activeCurriculum: readText(row.activeCurriculum ?? row.active_curriculum ?? row.curriculum) ?? null,
    }))
    .filter((row) => Boolean(row.userId));
  return {
    items,
    page: readNumber(payload?.page) ?? Math.max(1, Math.round(params.page ?? 1)),
    perPage: readNumber(payload?.perPage) ?? Math.max(10, Math.min(200, Math.round(params.perPage ?? 50))),
    total: readNumber(payload?.total) ?? null,
  };
};

export const adminLearningRecord = (userId:string, section:string, page:number) =>
  adminInvokeFunction<{rows:Record<string,unknown>[];count:number}>('admin-users',{action:'learning_record',userId,section,page});

export const adminGetUserDetail = async (userId: string): Promise<AdminUserDetail> => {
  await assertAdminSession('users.manage');
  const id = readText(userId);
  if (!id) throw new Error('Usuario inválido.');
  const payload = await adminInvokeFunction<Record<string, unknown>>('admin-users', { action: 'detail', userId: id });
  return {
    userId: readText(payload?.userId ?? payload?.user_id) ?? id,
    email: readText(payload?.email) ?? null,
    createdAt: readText(payload?.createdAt ?? payload?.created_at) ?? null,
    lastSignInAt: readText(payload?.lastSignInAt ?? payload?.last_sign_in_at) ?? null,
    currentUsername: readText(payload?.currentUsername ?? payload?.current_username) ?? null,
    activeOppositionId: readText(payload?.activeOppositionId ?? payload?.active_opposition_id ?? payload?.opposition_id) ?? null,
    activeCurriculum: readText(payload?.activeCurriculum ?? payload?.active_curriculum ?? payload?.curriculum) ?? null,
    goldAiEnabled: typeof payload?.goldAiEnabled === 'boolean' ? payload.goldAiEnabled : undefined,
    sessionsTotal: readNumber(payload?.sessionsTotal ?? payload?.sessions_total) ?? null,
    sessionsLast7d: readNumber(payload?.sessionsLast7d ?? payload?.sessions_last_7d) ?? null,
    accuracyRateLast7d: typeof payload?.accuracyRateLast7d === 'number' ? payload.accuracyRateLast7d : null,
    totalAnsweredLast7d: readNumber(payload?.totalAnsweredLast7d ?? payload?.total_answered_last_7d) ?? null,
  };
};

export const adminSetGoldAiAccess = async (input: { userId: string; enabled: boolean }): Promise<boolean> => {
  const userId = readText(input.userId);
  if (!userId || typeof input.enabled !== 'boolean') throw new Error('Datos inválidos.');
  const result = await adminInvokeFunction<Record<string, unknown>>('admin-users', {
    action: 'set_gold_ai_access',
    userId,
    enabled: input.enabled,
  });
  if (result?.ok !== true || result.goldAiEnabled !== input.enabled) {
    throw new Error('No se ha podido confirmar la autorización de GOLD AI.');
  }
  return input.enabled;
};

export const adminCreateUser = async (input: { email: string; password: string; username?: string | null }) => {
  await assertAdminSession('users.manage');
  const email = readText(input.email);
  const password = readText(input.password);
  if (!email || !password) throw new Error('Email y contraseña son obligatorios.');
  await adminInvokeFunction('admin-users', {
    action: 'create',
    email,
    password,
    username: readText(input.username) ?? null,
  });
};

export const adminCreateRestrictedQuestionBankViewer = async (input: {
  email: string;
  password?: string | null;
  username?: string | null;
  allowedCurriculumKeys?: string[] | null;
  redirectTo?: string | null;
}): Promise<{ userId: string; magicLink: string | null }> => {
  await assertAdminSession('users.manage');
  const email = readText(input.email);
  if (!email) throw new Error('Email es obligatorio.');
  const payload = await adminInvokeFunction<Record<string, unknown>>('admin-users', {
    action: 'create_restricted_question_bank_viewer',
    email,
    password: readText(input.password) ?? null,
    username: readText(input.username) ?? null,
    allowedCurriculumKeys: Array.isArray(input.allowedCurriculumKeys) ? input.allowedCurriculumKeys : null,
    redirectTo: readText(input.redirectTo) ?? null,
  });
  const userId = readText(payload?.userId ?? payload?.user_id) ?? '';
  const magicLink = readText(payload?.magicLink ?? payload?.magic_link) ?? null;
  if (!userId) throw new Error('No se ha podido crear el usuario restringido.');
  return { userId, magicLink: magicLink || null };
};

export const adminUpdateUserName = async (input: { userId: string; username: string }) => {
  await assertAdminSession('users.manage');
  const userId = readText(input.userId);
  const username = readText(input.username);
  if (!userId || !username) throw new Error('Datos inválidos.');
  await adminInvokeFunction('admin-users', { action: 'update_name', userId, username });
};

export const adminDeleteUser = async (userId: string) => {
  await assertAdminSession('users.manage');
  const id = readText(userId);
  if (!id) throw new Error('Usuario inválido.');
  await adminInvokeFunction('admin-users', { action: 'delete', userId: id });
};

export const adminResetUserData = async (userId: string) => {
  await assertAdminSession('users.manage');
  const id = readText(userId);
  if (!id) throw new Error('Usuario inválido.');
  await adminInvokeFunction('admin-users', { action: 'reset_progress', userId: id });
};

export const adminSetUserPassword = async (input: { userId: string; password: string }) => {
  await assertAdminSession('users.manage');
  const userId = readText(input.userId);
  const password = readText(input.password);
  if (!userId || !password) throw new Error('Datos inválidos.');
  await adminInvokeFunction('admin-users', { action: 'set_password', userId, password });
};

export const adminSetUserActive = async (input: { userId: string; active: boolean }) => {
  await assertAdminSession('users.manage');
  const userId = readText(input.userId);
  if (!userId) throw new Error('Datos inválidos.');
  await adminInvokeFunction('admin-users', { action: input.active ? 'enable' : 'disable', userId });
};

export const adminSetUserActiveOpposition = async (input: { userId: string; oppositionId: string }) => {
  await assertAdminSession('users.manage');
  const userId = readText(input.userId);
  const oppositionId = readText(input.oppositionId);
  if (!userId || !oppositionId) throw new Error('Datos inválidos.');
  await adminInvokeFunction('admin-users', { action: 'set_active_opposition', userId, oppositionId });
};

const ADMIN_CATALOG_TABLES = [
  { schema: 'public', table: 'oppositions' },
  { schema: 'public', table: 'opposition_configs' },
  { schema: 'public', table: 'subjects' },
  { schema: 'public', table: 'question_scopes' },
  { schema: 'public', table: 'user_opposition_profiles' },
  { schema: 'app', table: 'general_laws' },
  { schema: 'app', table: 'general_law_blocks' },
] as const;
const isAllowedAdminCatalogTable = (schema: string, table: string) =>
  ADMIN_CATALOG_TABLES.some((entry) => entry.schema === schema && entry.table === table);

export const adminListCatalogTables = async (tables: { schema: string; table: string }[]) => {
  await assertAdminSession('catalogs.manage');
  const input = Array.isArray(tables) ? tables : [];
  const grouped = new Map<string, string[]>();
  for (const entry of input) {
    const schema = readText(entry.schema);
    const table = readText(entry.table);
    if (!schema || !table) continue;
    if (!isAllowedAdminCatalogTable(schema, table)) continue;
    const list = grouped.get(schema) ?? [];
    list.push(table);
    grouped.set(schema, list);
  }

  const discovered: { schema: string; table: string }[] = [];
  for (const [schema, list] of grouped.entries()) {
    const { data, error } = await supabase.rpc('admin_list_tables_v2', { p_schema: schema, p_tables: list });
    if (error) throw new Error(mapPracticeCloudError(error));
    const rows = (Array.isArray(data) ? data : []) as unknown[];
    for (const row of rows) {
      const record = (row ?? null) as Record<string, unknown>;
      const table = readText(record.table_name ?? record.tableName);
      if (table) discovered.push({ schema, table });
    }
  }
  return discovered;
};

export const adminGetTableColumns = async (params: { schema: string; table: string }) => {
  await assertAdminSession('catalogs.manage');
  const schema = readText(params.schema);
  const name = readText(params.table);
  if (!schema || !name || !isAllowedAdminCatalogTable(schema, name)) throw new Error('Tabla no permitida.');
  const { data, error } = await supabase.rpc('admin_get_table_columns_v2', { p_schema: schema, p_table: name });
  if (error) throw new Error(mapPracticeCloudError(error));
  const rows = (Array.isArray(data) ? data : []) as unknown[];
  return rows
    .map((row) => (row ?? null) as Record<string, unknown>)
    .map((row) => ({
      ordinalPosition: readNumber(row.ordinal_position ?? row.ordinalPosition, 0),
      columnName: readText(row.column_name ?? row.columnName) ?? '',
      dataType: readText(row.data_type ?? row.dataType) ?? '',
      isNullable: Boolean(row.is_nullable ?? row.isNullable),
      columnDefault: readText(row.column_default ?? row.columnDefault),
      udtName: readText(row.udt_name ?? row.udtName) ?? '',
    }))
    .filter((row) => Boolean(row.columnName));
};

export const adminUpsertCatalogRow = async (params: {
  schema: 'public' | 'app';
  table: string;
  action: 'list' | 'insert' | 'update';
  row?: Record<string, unknown>;
  where?: Record<string, unknown>;
}): Promise<Record<string, unknown>[] > => {
  await assertAdminSession('catalogs.manage');
  const schema = readText(params.schema) as 'public' | 'app';
  const table = readText(params.table);
  if (!schema || !table || !isAllowedAdminCatalogTable(schema, table)) throw new Error('Tabla no permitida.');
  const client = schema === 'app' ? supabase.schema('app') : supabase;

  if (params.action === 'list') {
    const { data, error } = await client.from(table).select('*').limit(100);
    if (error) throw new Error(mapPracticeCloudError(error));
    return (Array.isArray(data) ? data : []) as Record<string, unknown>[];
  }

  const row = params.row ?? {};
  if (params.action === 'insert') {
    const { data, error } = await client.from(table).insert(row).select('*');
    if (error) throw new Error(mapPracticeCloudError(error));
    return (Array.isArray(data) ? data : []) as Record<string, unknown>[];
  }

  const where = params.where ?? {};
  const { data, error } = await client.from(table).update(row).match(where).select('*');
  if (error) throw new Error(mapPracticeCloudError(error));
  return (Array.isArray(data) ? data : []) as Record<string, unknown>[];
};

