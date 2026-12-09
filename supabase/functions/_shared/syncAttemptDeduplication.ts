/**
 * Claves de idempotencia para sync-practice-session (Edge + tests Vitest).
 * Misma clave = mismo intento lógico: (question_id, answered_at normalizado).
 */

export function normalizeAnsweredAtForKey(answeredAt: string): string {
  const trimmed = answeredAt.trim();
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return trimmed;
  return new Date(ms).toISOString();
}

/** Clave estable para comparar payload con filas existentes en question_attempt_events. */
export function attemptDedupKey(questionId: string, answeredAt: string): string {
  return `${questionId}\u0000${normalizeAnsweredAtForKey(answeredAt)}`;
}

/**
 * En un mismo payload, conserva la última ocurrencia por (question_id, answered_at normalizado)
 * y mantiene el orden de primera aparición de cada clave.
 */
export function dedupeAttemptsStable<T extends { question_id: string; answered_at: string }>(attempts: T[]): T[] {
  const lastByKey = new Map<string, T>();
  for (const a of attempts) {
    lastByKey.set(attemptDedupKey(a.question_id, a.answered_at), a);
  }
  const out: T[] = [];
  const done = new Set<string>();
  for (const a of attempts) {
    const k = attemptDedupKey(a.question_id, a.answered_at);
    if (done.has(k)) continue;
    done.add(k);
    const last = lastByKey.get(k);
    if (last) out.push(last);
  }
  return out;
}

export function partitionAttemptsByExistingKeys<T extends { question_id: string; answered_at: string }>(
  attempts: T[],
  existingKeys: ReadonlySet<string>,
): { pending: T[]; duplicateIgnored: number } {
  const pending: T[] = [];
  let duplicateIgnored = 0;
  for (const a of attempts) {
    const k = attemptDedupKey(a.question_id, a.answered_at);
    if (existingKeys.has(k)) {
      duplicateIgnored += 1;
    } else {
      pending.push(a);
    }
  }
  return { pending, duplicateIgnored };
}


type ReplayAttempt = {
  question_id: string;
  answered_at: string;
  selected_option: string | null;
  correct_option: string;
  is_correct: boolean;
  answer_presentation?: unknown;
  changed_answer?: boolean | null;
  changed_from_correct?: boolean | null;
};

function presentationKey(value: unknown): string {
  if (value == null) return 'legacy';
  if (typeof value !== 'object') return 'invalid';
  const p = value as Record<string, unknown>;
  return JSON.stringify([p.version, p.provenance, p.sourceKey, p.order]);
}

/** A retry can only acknowledge exactly the complete original evidence, not a subset,
 * an altered answer, a changed presentation or an inconsistent historical session. */
export function isExactRecordedReplay(
  requested: readonly ReplayAttempt[], recorded: readonly ReplayAttempt[],
  summary: { total: number; score: number },
): boolean {
  if (requested.length !== summary.total || recorded.length !== summary.total ||
      requested.filter(a => a.is_correct).length !== summary.score ||
      recorded.filter(a => a.is_correct).length !== summary.score) return false;
  const byKey = new Map(recorded.map(a => [attemptDedupKey(a.question_id,a.answered_at),a]));
  if (byKey.size !== recorded.length) return false;
  const seen = new Set<string>();
  for (const a of requested) {
    const key = attemptDedupKey(a.question_id,a.answered_at);
    const b = byKey.get(key);
    if (!b || seen.has(key) || a.selected_option !== b.selected_option ||
        a.correct_option !== b.correct_option || a.is_correct !== b.is_correct ||
        presentationKey(a.answer_presentation) !== presentationKey(b.answer_presentation) ||
        (b.changed_answer != null && a.changed_answer !== b.changed_answer) ||
        (b.changed_from_correct != null && a.changed_from_correct !== b.changed_from_correct)) return false;
    seen.add(key);
  }
  return seen.size === byKey.size;
}
