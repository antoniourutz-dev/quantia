import type { PenaltyRuleId } from './netScore';
import type { AnswerPresentationSnapshot, OptionKey, Question, SyllabusType, TestAnswer } from '../types';
import { hasRecordedSource, readAnswerPresentation } from './answerPresentation';

export const questionDurationMs = 90_000;
const retentionMs = 6 * 60 * 60 * 1000;

type Choice = Pick<TestAnswer, 'answeredAt' | 'responseTimeMs' | 'timeToFirstSelectionMs' | 'changedAnswer' | 'changedFromCorrect'> & { selectedOption: OptionKey; questionId?: string; correctOption?: OptionKey | null; isCorrect?: boolean };
export interface SimulacroAttempt {
  id: string;
  /** Missing or null on legacy attempts: preserve the original order. */
  answerOrderSeed?: string | null;
  answerPresentation?: AnswerPresentationSnapshot | null;
  startedAt: number;
  deadline: number;
  scope: SyllabusType | null;
  penaltyRule: PenaltyRuleId;
  ids: string[];
  choices: (Choice | null)[];
  index: number;
  flags: string[];
}

export const attemptKey = (user: string, curriculum: string) =>
  'kuantia.simulacro.v2:' + encodeURIComponent(user) + ':' + encodeURIComponent(curriculum);

function validChoice(value: Choice | null) {
  const duration = (n: unknown) => n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0);
  return value === null || (value && ['a','b','c','d'].includes(value.selectedOption) &&
    Number.isFinite(Date.parse(value.answeredAt)) && duration(value.responseTimeMs) &&
    duration(value.timeToFirstSelectionMs) && typeof value.changedAnswer === 'boolean' &&
    (value.questionId === undefined || typeof value.questionId === 'string') &&
    (value.correctOption === undefined || value.correctOption === null || ['a','b','c','d'].includes(value.correctOption)) &&
    (value.isCorrect === undefined || typeof value.isCorrect === 'boolean'));
}

export function readAttempt(key: string, now = Date.now()): SimulacroAttempt | null {
  try {
    const a = JSON.parse(localStorage.getItem(key) ?? 'null') as SimulacroAttempt | null;
    if (!a || !Array.isArray(a.ids) || !a.ids.length || a.ids.length > 120 ||
        !a.ids.every(id => typeof id === 'string' && id.length > 0) || new Set(a.ids).size !== a.ids.length ||
        typeof a.id !== 'string' || !a.id || ![null,'common','specific'].includes(a.scope) ||
        !['none','quarter','third'].includes(a.penaltyRule) ||
        (a.answerOrderSeed != null && (typeof a.answerOrderSeed !== 'string' || !a.answerOrderSeed || a.answerOrderSeed.length > 200)) ||
        !Number.isFinite(a.startedAt) || a.startedAt > now || now - a.startedAt > retentionMs ||
        a.deadline !== a.startedAt + a.ids.length * questionDurationMs ||
        !Number.isInteger(a.index) || a.index < 0 || a.index >= a.ids.length ||
        !Array.isArray(a.choices) || a.choices.length !== a.ids.length || !a.choices.every(validChoice) ||
        !Array.isArray(a.flags) || !a.flags.every(id => a.ids.includes(id))) return null;
    // An invalid presentation must not discard the student's saved answers.
    return a.answerPresentation !== undefined ? {...a, answerPresentation: readAnswerPresentation(a.answerPresentation)} : a;
  } catch { return null; }
}

export function writeAttempt(key: string, attempt: SimulacroAttempt, expected: string | null) {
  if ((readAttempt(key)?.id ?? null) !== expected) return false;
  localStorage.setItem(key, JSON.stringify({...attempt, choices: attempt.choices.map(stripStoredGrade)}));
  return true;
}

export function forgetAttempt(key: string, id: string) {
  if (readAttempt(key)?.id === id) localStorage.removeItem(key);
}

// Keep only the selected canonical identity and timing evidence in an active
// exam draft. Correctness is restored only after the recorded source matches.
function stripStoredGrade(choice: Choice | null): Choice | null {
  if (!choice) return null;
  const {selectedOption, questionId, answeredAt, responseTimeMs, timeToFirstSelectionMs, changedAnswer, changedFromCorrect} = choice;
  return {selectedOption, questionId, answeredAt, responseTimeMs, timeToFirstSelectionMs, changedAnswer, changedFromCorrect};
}

export function packChoice(detail: TestAnswer | null): Choice | null {
  return detail?.selectedOption ? stripStoredGrade({...detail, selectedOption: detail.selectedOption}) : null;
}

/** Preserve old grade fields only in memory until a legacy draft is checked.
 * writeAttempt never serializes them into a new active attempt. */
export function packLegacyChoice(detail: TestAnswer | null): Choice | null {
  const choice = packChoice(detail);
  return choice && detail ? {...choice, correctOption: detail.correctOption, isCorrect: detail.isCorrect} : null;
}

/** Never resume a scored draft against different source content. Legacy choices
 * lacking a key can only be graded if an existing recorded fingerprint matches. */
export function canResumeAttempt(attempt: SimulacroAttempt, questions: Question[]): boolean {
  if (attempt.ids.length !== questions.length || !attempt.ids.every((id,i)=>questions[i]?.id===id)) return false;
  const snapshot = attempt.answerPresentation;
  if (snapshot && !questions.every(q=>hasRecordedSource(q,snapshot))) return false;
  return attempt.choices.every((choice,i)=>{
    if (!choice) return true;
    const q=questions[i];
    if (!snapshot || snapshot.provenance !== 'recorded' || !hasRecordedSource(q,snapshot)) return false;
    if (choice.questionId !== undefined && choice.questionId !== q.id) return false;
    if (!q.options.some(o=>o.id===choice.selectedOption)) return false;
    if (choice.correctOption !== undefined && choice.correctOption !== q.correctAnswer) return false;
    if (choice.isCorrect !== undefined && choice.isCorrect !== (choice.selectedOption===q.correctAnswer)) return false;
    return true;
  });
}

export function restoreAnswers(attempt: SimulacroAttempt, questions: Question[]): (TestAnswer | null)[] {
  if (!canResumeAttempt(attempt,questions)) throw new Error('Unverified saved attempt: original answers preserved');
  return attempt.choices.map((choice, i) => choice && ({
    ...choice, questionId: questions[i].id,
    correctOption: choice.correctOption === undefined ? questions[i].correctAnswer : choice.correctOption,
    isCorrect: choice.isCorrect === undefined ? choice.selectedOption === questions[i].correctAnswer : choice.isCorrect,
  }));
}
