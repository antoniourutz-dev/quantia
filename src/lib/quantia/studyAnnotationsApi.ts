import { getSafeSupabaseSession, supabase } from '../supabaseClient';
import { readText } from '../quantiaMappers';
import type {
  FreeHighlightColor,
  HighlightType,
  TextHighlight,
} from '../../components/HighlightableText';
import type { PostgrestLikeError } from './cloudHelpers';

// ==========================================
// STUDY MODE LOCAL ACTIONS
// ==========================================


type StudyHighlightContentType = 'question' | 'explanation' | 'answer';

type StudyHighlightSpan = {
  start_index: number;
  end_index: number;
  type: HighlightType;
  color?: FreeHighlightColor;
};

const isHighlightType = (value: unknown): value is HighlightType =>
  value === 'law_reference' ||
  value === 'deadline' ||
  value === 'exception' ||
  value === 'core_concept' ||
  value === 'free';

const isFreeHighlightColor = (value: unknown): value is FreeHighlightColor =>
  value === 'yellow' ||
  value === 'purple' ||
  value === 'cyan' ||
  value === 'pink' ||
  value === 'lime';

const buildSpanId = (span: {
  startIndex: number;
  endIndex: number;
  type: HighlightType;
  color?: FreeHighlightColor;
}) =>
  span.type === 'free' && span.color
    ? `${span.startIndex}:${span.endIndex}:${span.type}:${span.color}`
    : `${span.startIndex}:${span.endIndex}:${span.type}`;

const buildStudyKey = (params: {
  questionId: string;
  contentType: StudyHighlightContentType;
  answerIndex?: number | null;
}) => {
  if (params.contentType === 'explanation') return `${params.questionId}_exp`;
  if (params.contentType === 'answer') return `${params.questionId}_ans_${params.answerIndex ?? 0}`;
  return params.questionId;
};

const parseStudyKey = (
  key: string,
): { baseQuestionId: string; contentType: StudyHighlightContentType; answerIndex: number | null } => {
  const raw = String(key ?? '');
  if (raw.endsWith('_exp')) {
    return { baseQuestionId: raw.slice(0, -4), contentType: 'explanation', answerIndex: null };
  }
  const match = raw.match(/^(.*)_ans_(\d+)$/);
  if (match) {
    return { baseQuestionId: match[1], contentType: 'answer', answerIndex: Number(match[2]) };
  }
  return { baseQuestionId: raw, contentType: 'question', answerIndex: null };
};

export interface StudyQuestionData {
  highlights: Record<string, TextHighlight[]>;
  notes: Record<string, string>;
}

const STUDY_STORE_KEY = 'quantia_study_state';
const LAST_STUDY_QID_KEY = 'quantia_last_study_qid';

const getStudyStoreKey = (userId?: string | null) => {
  const normalized = String(userId ?? '').trim();
  return normalized ? `${STUDY_STORE_KEY}:${normalized}` : STUDY_STORE_KEY;
};

const getLastStudyQidKey = (userId?: string | null) => {
  const normalized = String(userId ?? '').trim();
  return normalized ? `${LAST_STUDY_QID_KEY}:${normalized}` : LAST_STUDY_QID_KEY;
};

const readStudyState = (userId?: string | null): StudyQuestionData => {
  if (typeof window === 'undefined') return { highlights: {}, notes: {} };
  try {
    const raw = window.localStorage.getItem(getStudyStoreKey(userId));
    if (!raw) return { highlights: {}, notes: {} };
    const parsed = JSON.parse(raw) as Partial<StudyQuestionData> | null;
    return {
      highlights: parsed && typeof parsed.highlights === 'object' && parsed.highlights ? parsed.highlights : {},
      notes: parsed && typeof parsed.notes === 'object' && parsed.notes ? parsed.notes : {},
    };
  } catch {
    return { highlights: {}, notes: {} };
  }
};

const writeStudyState = (state: StudyQuestionData, userId?: string | null) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStudyStoreKey(userId), JSON.stringify(state));
  } catch {
    // Ignore quota or blocked storage errors
  }
};

export const clearStudyLocalState = (userId?: string | null) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STUDY_STORE_KEY);
    window.localStorage.removeItem(LAST_STUDY_QID_KEY);
    const normalized = String(userId ?? '').trim();
    if (normalized) {
      window.localStorage.removeItem(getStudyStoreKey(normalized));
      window.localStorage.removeItem(getLastStudyQidKey(normalized));
    }
  } catch {
    // Ignore blocked storage errors
  }
};

const mergeUniqueHighlights = (
  existing: TextHighlight[] | undefined,
  incoming: TextHighlight[],
): TextHighlight[] => {
  const bySignature = new Map<string, TextHighlight>();
  for (const item of existing ?? []) {
    if (!item || !Number.isFinite(item.startIndex) || !Number.isFinite(item.endIndex)) continue;
    if (!isHighlightType(item.type)) continue;
    const sig = buildSpanId(item);
    bySignature.set(sig, item);
  }
  for (const item of incoming) {
    if (!item || !Number.isFinite(item.startIndex) || !Number.isFinite(item.endIndex)) continue;
    if (!isHighlightType(item.type)) continue;
    const sig = buildSpanId(item);
    bySignature.set(sig, item);
  }
  return Array.from(bySignature.values());
};

export interface UserStudyLibraryData {
  highlights: Record<string, TextHighlight[]>;
  notes: Record<string, string>;
  questionIds: string[];
  updatedAtByQuestionId: Record<string, string>;
}

export const getStudyData = async (questionIds: string[]): Promise<StudyQuestionData> => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const userId = session?.user?.id ?? null;

  const state = readStudyState(userId);
  const res: StudyQuestionData = { highlights: {}, notes: {} };

  for (const qid of questionIds) {
    if (state.highlights[qid]) {
      res.highlights[qid] = mergeUniqueHighlights(undefined, state.highlights[qid]);
    }
    if (state.notes[qid]) res.notes[qid] = state.notes[qid];

    const expKey = `${qid}_exp`;
    if (state.highlights[expKey]) {
      res.highlights[expKey] = mergeUniqueHighlights(undefined, state.highlights[expKey]);
    }

    for (let index = 0; index < 4; index += 1) {
      const answerKey = `${qid}_ans_${index}`;
      if (state.highlights[answerKey]) {
        res.highlights[answerKey] = mergeUniqueHighlights(undefined, state.highlights[answerKey]);
      }
    }
  }

  // If no user, stick to local
  if (!userId) {
    return res;
  }

  try {
    const { data: cloudHighlightsV2, error: h2Error } = await supabase
      .from('user_highlights_v2')
      .select('question_id, content_type, answer_index, spans')
      .in('question_id', questionIds)
      .eq('user_id', userId);

    if (!h2Error && cloudHighlightsV2) {
      const cloudByKey = new Map<string, TextHighlight[]>();
      for (const row of cloudHighlightsV2 as Array<Record<string, unknown>>) {
        const questionId = String(row.question_id ?? '');
        const contentType = String(row.content_type ?? '') as StudyHighlightContentType;
        const answerIndex =
          contentType === 'answer' && typeof row.answer_index === 'number'
            ? Math.max(0, Math.trunc(row.answer_index))
            : null;
        const spans = Array.isArray(row.spans) ? row.spans : [];
        const key = buildStudyKey({ questionId, contentType, answerIndex });
        const parsedSpans: TextHighlight[] = [];
        for (const span of spans) {
          if (!span || typeof span !== 'object' || Array.isArray(span)) continue;
          const spanRecord = span as Record<string, unknown>;
          const startIndex = Number(spanRecord.start_index);
          const endIndex = Number(spanRecord.end_index);
          if (!isHighlightType(spanRecord.type)) continue;
          const type = spanRecord.type;
          const color = isFreeHighlightColor(spanRecord.color) ? spanRecord.color : undefined;
          if (!Number.isFinite(startIndex) || !Number.isFinite(endIndex)) continue;
          parsedSpans.push({
            id: buildSpanId({ startIndex, endIndex, type, color }),
            startIndex,
            endIndex,
            type,
            ...(color ? { color } : {}),
          });
        }
        cloudByKey.set(key, mergeUniqueHighlights(cloudByKey.get(key), parsedSpans));
      }
      for (const [key, spans] of cloudByKey.entries()) {
        res.highlights[key] = mergeUniqueHighlights(res.highlights[key], spans);
      }
    } else {
      const { data: cloudHighlights, error: hError } = await supabase
        .from('user_highlights')
        .select('*')
        .in('question_id', questionIds)
        .eq('user_id', userId);

      if (!hError && cloudHighlights) {
        const cloudByKey = new Map<string, TextHighlight[]>();
        (cloudHighlights as Array<Record<string, unknown>>).forEach((item) => {
          const questionId = String(item.question_id ?? '');
          const startIndex = Number(item.start_index);
          const endIndex = Number(item.end_index);
          if (!questionId || !Number.isFinite(startIndex) || !Number.isFinite(endIndex)) return;
          if (!isHighlightType(item.type)) return;
          const next = cloudByKey.get(questionId) ?? [];
          next.push({
            id: String(item.id ?? buildSpanId({ startIndex, endIndex, type: item.type })),
            startIndex,
            endIndex,
            type: item.type,
          });
          cloudByKey.set(questionId, next);
        });
        for (const [key, spans] of cloudByKey.entries()) {
          res.highlights[key] = mergeUniqueHighlights(res.highlights[key], spans);
        }
      }
    }

    // 2. Fetch Notes from Cloud
    const { data: cloudNotes, error: nError } = await supabase
      .from('user_notes')
      .select('question_id, content')
      .in('question_id', questionIds)
      .eq('user_id', userId);

    if (!nError && cloudNotes) {
      (cloudNotes as Array<Record<string, unknown>>).forEach((item) => {
        const questionId = String(item.question_id ?? '');
        if (!questionId) return;
        res.notes[questionId] = String(item.content ?? '');
      });
    }

    // Sync back to local storage for offline use
    const newState = { ...state };
    Object.keys(res.highlights).forEach((qid) => {
      newState.highlights[qid] = res.highlights[qid];
    });
    Object.keys(res.notes).forEach((qid) => {
      newState.notes[qid] = res.notes[qid];
    });
    writeStudyState(newState, userId);
  } catch (err) {
    console.error('Error fetching study data from Supabase:', err);
  }

  return res;
};

export const getAllUserStudyData = async (): Promise<UserStudyLibraryData> => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const userId = session?.user?.id ?? null;
  const state = readStudyState(userId);
  const highlights: Record<string, TextHighlight[]> = {};
  const notes: Record<string, string> = {};
  const updatedAtByQuestionId: Record<string, string> = {};

  for (const [key, list] of Object.entries(state.highlights ?? {})) {
    const deduped = mergeUniqueHighlights(undefined, Array.isArray(list) ? list : []);
    if (deduped.length > 0) {
      highlights[key] = deduped;
    }
  }
  for (const [key, content] of Object.entries(state.notes ?? {})) {
    const trimmed = String(content ?? '').trim();
    if (trimmed) {
      notes[key] = String(content);
    }
  }

  if (userId) {
    try {
      const { data: cloudHighlightsV2, error: h2Error } = await supabase
        .from('user_highlights_v2')
        .select('question_id, content_type, answer_index, spans, updated_at')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (!h2Error && cloudHighlightsV2) {
        for (const row of cloudHighlightsV2 as Array<Record<string, unknown>>) {
          const questionId = String(row.question_id ?? '').trim();
          if (!questionId) continue;
          const contentType = String(row.content_type ?? '') as StudyHighlightContentType;
          const answerIndex =
            contentType === 'answer' && typeof row.answer_index === 'number'
              ? Math.max(0, Math.trunc(row.answer_index))
              : null;
          const spans = Array.isArray(row.spans) ? row.spans : [];
          const key = buildStudyKey({ questionId, contentType, answerIndex });
          const parsedSpans: TextHighlight[] = [];
          for (const span of spans) {
            if (!span || typeof span !== 'object' || Array.isArray(span)) continue;
            const spanRecord = span as Record<string, unknown>;
            const startIndex = Number(spanRecord.start_index);
            const endIndex = Number(spanRecord.end_index);
            if (!isHighlightType(spanRecord.type)) continue;
            const color = isFreeHighlightColor(spanRecord.color) ? spanRecord.color : undefined;
            if (!Number.isFinite(startIndex) || !Number.isFinite(endIndex)) continue;
            parsedSpans.push({
              id: buildSpanId({ startIndex, endIndex, type: spanRecord.type, color }),
              startIndex,
              endIndex,
              type: spanRecord.type,
              ...(color ? { color } : {}),
            });
          }
          const merged = mergeUniqueHighlights(highlights[key], parsedSpans);
          if (merged.length > 0) {
            highlights[key] = merged;
            const updatedAt = readText(row.updated_at);
            if (
              updatedAt &&
              (!updatedAtByQuestionId[questionId] || updatedAt > updatedAtByQuestionId[questionId])
            ) {
              updatedAtByQuestionId[questionId] = updatedAt;
            }
          }
        }
      }

      const { data: cloudNotes, error: nError } = await supabase
        .from('user_notes')
        .select('question_id, content, updated_at')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (!nError && cloudNotes) {
        for (const row of cloudNotes as Array<Record<string, unknown>>) {
          const questionId = String(row.question_id ?? '').trim();
          const content = String(row.content ?? '');
          if (!questionId || !content.trim()) continue;
          notes[questionId] = content;
          const updatedAt = readText(row.updated_at);
          if (
            updatedAt &&
            (!updatedAtByQuestionId[questionId] || updatedAt > updatedAtByQuestionId[questionId])
          ) {
            updatedAtByQuestionId[questionId] = updatedAt;
          }
        }
      }
    } catch {
      // Keep local data on error
    }
  }

  const baseIdSet = new Set<string>();
  for (const [key, list] of Object.entries(highlights)) {
    if (list.length === 0) continue;
    const { baseQuestionId } = parseStudyKey(key);
    if (baseQuestionId) baseIdSet.add(baseQuestionId);
  }
  for (const [qid, note] of Object.entries(notes)) {
    if (String(note ?? '').trim()) baseIdSet.add(qid);
  }

  const questionIds = Array.from(baseIdSet).sort((left, right) => {
    const leftTs = updatedAtByQuestionId[left] ?? '';
    const rightTs = updatedAtByQuestionId[right] ?? '';
    if (leftTs !== rightTs) return rightTs.localeCompare(leftTs);
    return left.localeCompare(right);
  });

  return {
    highlights,
    notes,
    questionIds,
    updatedAtByQuestionId,
  };
};

export const saveStudyData = async (
  questionId: string,
  data: { highlights?: TextHighlight[]; notes?: string },
  meta?: {
    contentType?: StudyHighlightContentType;
    answerIndex?: number | null;
    category?: string | null;
    baseQuestionId?: string;
  },
) => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const userId = session?.user?.id ?? null;

  // Always update user-scoped local cache first for immediate UI response
  const state = readStudyState(userId);
  if (data.highlights) state.highlights[questionId] = data.highlights;
  if (data.notes !== undefined) state.notes[questionId] = data.notes;
  writeStudyState(state, userId);

  if (!userId) return;

  try {
    if (data.highlights) {
      const parsed = parseStudyKey(questionId);
      const contentType = meta?.contentType ?? parsed.contentType;
      const answerIndex = meta?.answerIndex ?? parsed.answerIndex;
      const baseQuestionId = meta?.baseQuestionId ?? parsed.baseQuestionId;
      const category = meta?.category ?? null;
      const normalizedAnswerIndex =
        contentType === 'answer'
          ? typeof answerIndex === 'number' && Number.isFinite(answerIndex)
            ? Math.max(0, Math.trunc(answerIndex))
            : 0
          : -1;

      const spans: StudyHighlightSpan[] = data.highlights.map((h) => ({
        start_index: h.startIndex,
        end_index: h.endIndex,
        type: h.type,
        ...(h.color ? { color: h.color } : {}),
      }));

      let v2Error: PostgrestLikeError | null = null;
      if (spans.length > 0) {
        const upsertRes = await supabase.from('user_highlights_v2').upsert(
          {
            user_id: userId,
            question_id: baseQuestionId,
            content_type: contentType,
            answer_index: normalizedAnswerIndex,
            category,
            spans,
          },
          { onConflict: 'user_id,question_id,content_type,answer_index' },
        );
        v2Error = upsertRes.error;
      } else {
        const delRes = await supabase
          .from('user_highlights_v2')
          .delete()
          .eq('user_id', userId)
          .eq('question_id', baseQuestionId)
          .eq('content_type', contentType)
          .eq('answer_index', normalizedAnswerIndex);
        v2Error = delRes.error;
      }

      const v2Missing =
        Boolean(v2Error) &&
        (String(v2Error?.code ?? '') === '42P01' ||
          String(v2Error?.message ?? '').toLowerCase().includes('relation'));

      if (v2Error && !v2Missing) {
        throw v2Error;
      }

      if (v2Missing) {
        const legacyDel = await supabase
          .from('user_highlights')
          .delete()
          .eq('question_id', questionId)
          .eq('user_id', userId);
        if (legacyDel.error) throw legacyDel.error;

        const rows = data.highlights.map((h) => ({
          user_id: userId,
          question_id: questionId,
          start_index: h.startIndex,
          end_index: h.endIndex,
          type: h.type,
        }));

        if (rows.length > 0) {
          const legacyIns = await supabase.from('user_highlights').insert(rows);
          if (legacyIns.error) throw legacyIns.error;
        }
      }
    }

    if (data.notes !== undefined) {
      const normalizedNote = String(data.notes ?? '');
      if (normalizedNote.trim()) {
        const upsertResult = await supabase.from('user_notes').upsert(
          {
            user_id: userId,
            question_id: questionId,
            content: normalizedNote,
          },
          { onConflict: 'user_id,question_id' },
        );
        if (upsertResult.error) {
          throw upsertResult.error;
        }
      } else {
        const deleteResult = await supabase
          .from('user_notes')
          .delete()
          .eq('user_id', userId)
          .eq('question_id', questionId);
        if (deleteResult.error) {
          throw deleteResult.error;
        }
      }
    }
  } catch (err) {
    console.error('Error saving study data to Supabase:', err);
  }
};

export const setLastVisitedStudyQuestion = (questionId: string, userId?: string | null) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLastStudyQidKey(userId), questionId);
  } catch {
    // Ignore storage quota or blocked storage errors
  }
};

export const getLastVisitedStudyQuestion = (userId?: string | null): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(getLastStudyQidKey(userId));
  } catch {
    return null;
  }
};

