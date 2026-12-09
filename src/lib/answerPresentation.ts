import type { AnswerPresentationSnapshot, Question } from '../types';
import { ANSWER_ORDER_VERSION, answerOrder, canShuffleWithApprovedExplanation, presentOptions, presentRecordedOptions, type AnswerOrderVersion } from './answerOrder';

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

// Detect accidental source changes without storing the full question again.
// Not a cryptographic signature or an authorization mechanism.
function sourceKey(question: Question): string {
  const serialized = JSON.stringify([question.text, question.options.map(o => [o.id, o.text]),
    question.correctAnswer, question.explanation, question.practiceSource ?? null,
    Boolean(question.officialMetadata), Boolean(question.auditIncident)]);
  let hash = 2166136261;
  for (let i = 0; i < serialized.length; i++) {
    hash = Math.imul(hash ^ serialized.charCodeAt(i), 16777619) >>> 0;
  }
  return serialized.length + ':' + hash.toString(16);
}

export function createAnswerPresentation(
  questions: readonly Question[], seed?: string,
  version: AnswerOrderVersion = ANSWER_ORDER_VERSION,
  provenance: AnswerPresentationSnapshot['provenance'] = 'recorded',
): AnswerPresentationSnapshot {
  return { version, provenance, entries: Object.fromEntries(questions.map(question => [
    question.id, { order: answerOrder(question, seed, version), sourceKey: sourceKey(question) },
  ])) };
}

export function readAnswerPresentation(value: unknown): AnswerPresentationSnapshot | null {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3) ||
      (value.provenance !== 'recorded' && value.provenance !== 'reconstructed') ||
      !isRecord(value.entries)) return null;
  const entries = Object.entries(value.entries);
  if (entries.length > 5000 || !entries.every(([id, entry]) =>
    id.length > 0 && isRecord(entry) && typeof entry.sourceKey === 'string' &&
    /^\d+:[a-f0-9]+$/.test(entry.sourceKey) &&
    Array.isArray(entry.order) && entry.order.length <= 4 &&
    new Set(entry.order).size === entry.order.length &&
    entry.order.every(key => ['a', 'b', 'c', 'd'].includes(key)))) return null;
  return value as unknown as AnswerPresentationSnapshot;
}

/** Missing legacy snapshot: reconstruct with the former version, never claim
 * the resulting order was recorded. Malformed snapshots fall back safely. */
export function restoreAnswerPresentation(
  questions: readonly Question[], seed: string | undefined, saved: unknown, legacy: boolean,
): AnswerPresentationSnapshot {
  if (saved !== undefined) {
    return readAnswerPresentation(saved) ?? createAnswerPresentation(questions, undefined, ANSWER_ORDER_VERSION, 'reconstructed');
  }
  return createAnswerPresentation(questions, seed, legacy ? 1 : ANSWER_ORDER_VERSION,
    legacy ? 'reconstructed' : 'recorded');
}

export function hasRecordedSource(question: Question, snapshot?: AnswerPresentationSnapshot): boolean {
  if (!snapshot || !own(snapshot.entries, question.id)) return false;
  const entry = snapshot.entries[question.id];
  return entry.sourceKey === sourceKey(question) &&
    entry.order.length === question.options.length &&
    entry.order.every(id => question.options.some(option => option.id === id)) &&
    new Set(entry.order).size === entry.order.length;
}

export function presentSessionOptions(question: Question, seed?: string, snapshot?: AnswerPresentationSnapshot) {
  // A pre-versioned result without a saved order can only be reconstructed.
  if (!snapshot) return presentOptions(question, seed, undefined, 1);
  // Never apply an order saved against different question content.
  if (!hasRecordedSource(question, snapshot)) return presentOptions(question);
  return presentRecordedOptions(question, snapshot.entries[question.id].order);
}

/** Only call before mounting a fresh session. The source fingerprint is always
 * computed from the canonical question, not the replacement explanation. */
export function createPilotAnswerPresentation(questions: readonly Question[], seed: string,
  approved: ReadonlyMap<string, { explanation: string }>): AnswerPresentationSnapshot {
  const snapshot = createAnswerPresentation(questions, seed, 3);
  for (const q of questions) {
    const neutral = approved.get(q.id)?.explanation;
    if (neutral && canShuffleWithApprovedExplanation(q, neutral)) {
      snapshot.entries[q.id].order = answerOrder({...q, explanation: neutral}, seed, 3);
    }
  }
  return snapshot;
}
