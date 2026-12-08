import type { PenaltyRuleId } from './netScore';
import type { AnswerPresentationSnapshot, OptionKey, Question, SyllabusType, TestAnswer } from '../types';
import { readAnswerPresentation } from './answerPresentation';

export const questionDurationMs = 90_000;
const retentionMs = 6 * 60 * 60 * 1000;

type Choice = Pick<TestAnswer, 'answeredAt' | 'responseTimeMs' | 'timeToFirstSelectionMs' | 'changedAnswer' | 'changedFromCorrect'> & { selectedOption: OptionKey };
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
    duration(value.timeToFirstSelectionMs) && typeof value.changedAnswer === 'boolean');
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
  localStorage.setItem(key, JSON.stringify(attempt));
  return true;
}

export function forgetAttempt(key: string, id: string) {
  if (readAttempt(key)?.id === id) localStorage.removeItem(key);
}

export function packChoice(detail: TestAnswer | null): Choice | null {
  if (!detail?.selectedOption) return null;
  const {selectedOption, answeredAt, responseTimeMs, timeToFirstSelectionMs, changedAnswer, changedFromCorrect} = detail;
  return {selectedOption, answeredAt, responseTimeMs, timeToFirstSelectionMs, changedAnswer, changedFromCorrect};
}

export function restoreAnswers(attempt: SimulacroAttempt, questions: Question[]): (TestAnswer | null)[] {
  return attempt.choices.map((choice, i) => choice && ({
    ...choice, questionId: questions[i].id, correctOption: questions[i].correctAnswer,
    isCorrect: choice.selectedOption === questions[i].correctAnswer,
  }));
}
