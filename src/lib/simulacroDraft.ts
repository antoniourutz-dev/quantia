import type { AnswerPresentationSnapshot, OptionKey, TestAnswer } from '../types';
import { readAnswerPresentation } from './answerPresentation';

const DRAFT_STORAGE_PREFIX = 'kuantia.simulacro_draft.v1';
const DRAFT_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface SimulacroDraftState {
  version: 1;
  answerOrderSeed?: string | null;
  answerPresentation?: AnswerPresentationSnapshot | null;
  savedAt: number;
  deadlineMs: number;
  currentIndex: number;
  selectedAnswers: Array<OptionKey | null>;
  answerDetails: Array<TestAnswer | null>;
  flaggedQuestionIds: string[];
}

const buildSignature = (questionIds: string[]) => {
  let hash = 2166136261;
  for (const id of questionIds) {
    for (let i = 0; i < id.length; i += 1) {
      hash ^= id.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 124;
    hash = Math.imul(hash, 16777619);
  }
  return `${questionIds.length}:${(hash >>> 0).toString(36)}`;
};

export const buildSimulacroDraftKey = (params: {
  userId?: string | null;
  curriculum?: string | null;
  questionIds: string[];
}) => {
  const userPart = encodeURIComponent((params.userId ?? 'anon').trim() || 'anon');
  const currPart = encodeURIComponent((params.curriculum ?? 'default').trim() || 'default');
  return `${DRAFT_STORAGE_PREFIX}:${userPart}:${currPart}:${buildSignature(params.questionIds)}`;
};

export const loadSimulacroDraft = (
  key: string,
  expectedLength: number,
  now = Date.now(),
): SimulacroDraftState | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SimulacroDraftState>;
    if (parsed.version !== 1) return null;
    if (typeof parsed.savedAt !== 'number' || now - parsed.savedAt > DRAFT_MAX_AGE_MS) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    if (!Array.isArray(parsed.selectedAnswers) || parsed.selectedAnswers.length !== expectedLength) {
      return null;
    }
    if (!Array.isArray(parsed.answerDetails) || parsed.answerDetails.length !== expectedLength) {
      return null;
    }
    if (typeof parsed.deadlineMs !== 'number' || !Number.isFinite(parsed.deadlineMs)) {
      return null;
    }
    const currentIndex =
      typeof parsed.currentIndex === 'number' &&
      parsed.currentIndex >= 0 &&
      parsed.currentIndex < expectedLength
        ? Math.trunc(parsed.currentIndex)
        : 0;
    const flaggedQuestionIds = Array.isArray(parsed.flaggedQuestionIds)
      ? parsed.flaggedQuestionIds.filter((id): id is string => typeof id === 'string')
      : [];
    return {
      version: 1,
      answerOrderSeed: typeof parsed.answerOrderSeed === 'string' ? parsed.answerOrderSeed : null,
      ...(parsed.answerPresentation !== undefined ? { answerPresentation: readAnswerPresentation(parsed.answerPresentation) } : {}),
      savedAt: parsed.savedAt,
      deadlineMs: parsed.deadlineMs,
      currentIndex,
      selectedAnswers: parsed.selectedAnswers as Array<OptionKey | null>,
      answerDetails: parsed.answerDetails as Array<TestAnswer | null>,
      flaggedQuestionIds,
    };
  } catch {
    return null;
  }
};

export const saveSimulacroDraft = (key: string, draft: Omit<SimulacroDraftState, 'version' | 'savedAt'>) => {
  if (typeof window === 'undefined') return;
  try {
    const payload: SimulacroDraftState = {
      version: 1,
      savedAt: Date.now(),
      ...draft,
    };
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore sessionStorage quota or private-mode errors
  }
};

export const clearSimulacroDraft = (key: string) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
};

// V1 indexed a draft by an ordered hash, without storing the full question list.
// Only recover it when a scoped lookup proves exactly which block it belonged to.
export function matchingLegacyDraft(userId: string, curriculum: string, ids: string[]) {
  const key = buildSimulacroDraftKey({userId, curriculum, questionIds: ids});
  const draft = loadSimulacroDraft(key, ids.length);
  if (!draft || !Number.isFinite(draft.savedAt) || draft.savedAt > Date.now() ||
      draft.deadlineMs > Date.now() + ids.length * 90000 ||
      !draft.flaggedQuestionIds.every(id => ids.includes(id)) ||
      !draft.selectedAnswers.every((answer, i) => {
        const d = draft.answerDetails[i];
        return answer === null ? d === null :
          ['a','b','c','d'].includes(answer) && d?.selectedOption === answer &&
          d.questionId === ids[i] && Number.isFinite(Date.parse(d.answeredAt));
      })) return null;
  return {key, draft};
}

export function hasLegacyDraft(userId: string, curriculum: string) {
  const prefix = DRAFT_STORAGE_PREFIX + ':' + encodeURIComponent(userId) + ':' + encodeURIComponent(curriculum) + ':';
  try {
    return Object.keys(sessionStorage).some(key => {
      if (!key.startsWith(prefix)) return false;
      const length = Number(key.slice(prefix.length).split(':')[0]);
      return length > 0 && length <= 120 && Boolean(loadSimulacroDraft(key, length));
    });
  } catch { return false; }
}
