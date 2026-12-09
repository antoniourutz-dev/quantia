import type { Option, OptionKey, Question } from '../types';

export const ANSWER_ORDER_VERSION = 2 as const;
export type AnswerOrderVersion = 1 | 2 | 3;
const letters: OptionKey[] = ['a', 'b', 'c', 'd'];
export type PresentedOption = { option: Option; originalIndex: number; label: OptionKey };

// Never infer a new answer key. Treat references to positions, combinations
// and lettered explanations conservatively in Spanish and Basque.
// Generic stems like "¿Cuál de las siguientes afirmaciones...?" do not
// depend on option order. Require a concrete positional or letter reference.
const explicitReference = /(?:\b(?:respuestas?|opci(?:ón|on|ones)|alternativas?|letras?|erantzun\w*|aukera\w*)\s*:?\s*(?:\(\s*)?["«“']?[a-d](?![\p{L}\d])|\b[a-d]\s*[).]?\s*(?:y|o|eta|edo|\/|,|\+)\s*\(?[a-d](?![\p{L}\d])|\b(?:correcta|incorrecta|válida|falsa|verdadera|zuzena|okerra)\s*(?:es|da)?\s*:?\s*(?:la\s+|el\s+)?["«“'(]?[a-d](?![\p{L}\d])|(?:^|[\s(])[a-d]\s*[).:](?:$|\s)|\b(?:primera[s]?|segunda[s]?|tercera[s]?|cuarta[s]?|última[s]?|anterior(?:es)?|posterior(?:es)?)\s+(?:respuesta|opción|alternativa|afirmación)\w*|\b(?:respuesta|opción|alternativa|afirmación)\w*\s+(?:primera[s]?|segunda[s]?|tercera[s]?|cuarta[s]?|última[s]?|anterior(?:es)?|posterior(?:es)?)\b|\b(?:la|el)\s+[a-d]\s*(?:es|son)\s+(?:correcta|incorrecta|válida|falsa|verdadera)\b|\b(?:respuestas?|opci(?:ón|on|ones)|alternativas?)\s+\d\s*(?:y|o|,|\/)\s*\d\b|\b(?:respectivamente|hurrenez hurren)\b)/iu;
const optionDependent = /(?:\b(?:anterior(?:es)?|posterior(?:es)?|ambas|ambos|aurreko(?:ak)?|goiko(?:ak)?|beheko(?:ak)?|ondorengo(?:ak)?|biak)\b|\b(?:todas?|todos?|ninguna?|ninguno?|guzti(?:ak|ek)?|bat ere ez)\s+(?:las\s+|los\s+|de\s+las\s+|de\s+los\s+|son\s+|es\s+)?(?:respuestas?|opci(?:ón|on|ones)|alternativas?|correctas?|incorrectas?|verdaderas?|falsas?|erantzun\w*|aukera\w*|zuzen\w*|oker\w*)\b|\b(?:las|los)\s+(?:dos|tres|cuatro)\s+(?:primeras?|primeros?|últimas?|últimos?)\b|\b(?:lehen(?:a|engo(?:a|ak)?)?|bigarren(?:a|ak)?|hirugarren(?:a|ak)?|laugarren(?:a|ak)?|azken(?:a|ak)?)\s+(?:erantzun\w*|aukera\w*)\b)/iu;
const standaloneDependent = /^(?:todas?|todos?|ninguna?|ninguno?|guztiak|bat ere ez|biak)[.!]?\s*$/iu;

// QA-ALEATORIEDAD-002: fail closed on standalone capital letters. In
// particular "C es correcta", "A identifica..." and "Clave registrada B"
// were missed by the original grammar. Technical symbols can also match;
// retaining canonical order is intentional when their role is ambiguous.
const bareCapitalReference = /(?<![\p{L}\p{N}])[A-D](?![\p{L}\p{N}])/u;
const bareLowercasePredicate = /(?:^|[.!?;:\n]\s*|[(*«“"'[]\s*)[a-d]\s+(?:es|son|identifica|pertenece|exige|niega|omite|admite|confunde|reproduce|resulta|tampoco|se\s+refiere|da|dira|ditu|du|dago)\b/iu;
const parenthesizedReference = /\(\s*[a-d]\s*\)|(?:^|\s)[a-d]\s*[-–—]\s/iu;
const positionalNumbers = /\b(?:opci[oó]n|respuesta|alternativa|afirmaci[oó]n|erantzuna?|aukera)\s*[:(]?\s*[1-4](?![\p{L}\p{N}])/iu;
const collectiveReference = /\b(?:las\s+(?:dos|tres|cuatro)|los\s+(?:dos|tres|cuatro))\s+(?:restantes|anteriores|siguientes|son\s+correctas?|son\s+incorrectas?)\b|\b(?:aurreko|goiko|beheko|ondorengo)\s+(?:guztiak|erantzunak|aukerak)\b/iu;

const hasOrderDependency = (text: string | null | undefined): boolean => {
  // Strip common Markdown emphasis only for detection; never rewrite content.
  const normalized = (text ?? '').normalize('NFKC').replace(/[*_`]/g, '');
  return explicitReference.test(normalized) || optionDependent.test(normalized) ||
    standaloneDependent.test(normalized.trim()) || bareCapitalReference.test(normalized) ||
    bareLowercasePredicate.test(normalized) || parenthesizedReference.test(normalized) ||
    positionalNumbers.test(normalized) || collectiveReference.test(normalized);
};

function canPresentNonCanonical(question: Question): boolean {
  return question.practiceSource !== 'official' && !question.officialMetadata &&
    question.correctAnswer != null && !question.auditIncident &&
    question.options.length === letters.length &&
    question.options.every((option, index) => option.id === letters[index]);
}

// Exact legacy eligibility rules from production version 1. Only used when
// reconstructing pre-versioned sessions, not for fresh sessions.
function canShuffleAnswersV1(question: Question): boolean {
  if (!canPresentNonCanonical(question)) return false;
  if (explicitReference.test(question.text) || explicitReference.test(question.explanation ?? '')) return false;
  return ![question.explanation, ...question.options.map(o => o.text)].some(text =>
    explicitReference.test(text ?? '') || optionDependent.test(text ?? '') || standaloneDependent.test((text ?? '').trim()));
}

export function canShuffleAnswers(question: Question): boolean {
  return canPresentNonCanonical(question) &&
    ![question.text, question.explanation, ...question.options.map(o => o.text)].some(hasOrderDependency);
}

export function canShuffleWithApprovedExplanation(question: Question, neutral: string): boolean {
  return canPresentNonCanonical(question) && Boolean(neutral.trim()) &&
    ![question.text, neutral, ...question.options.map(o => o.text)].some(hasOrderDependency);
}

function canShuffleForVersion(question: Question, version: AnswerOrderVersion): boolean {
  return version === 1 ? canShuffleAnswersV1(question) : canShuffleAnswers(question);
}

function seededUint32(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function randomIndex(next: () => number, size: number): number {
  const limit = 0x100000000 - (0x100000000 % size);
  let value: number;
  do { value = next(); } while (value >= limit);
  return value % size;
}

export function answerOrder(question: Question, seed?: string, version: AnswerOrderVersion = ANSWER_ORDER_VERSION): OptionKey[] {
  const order = question.options.map(o => o.id);
  if (!seed || !canShuffleForVersion(question, version)) return order;
  const next = seededUint32('answer-order-v1:' + JSON.stringify([seed, question.id]));
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomIndex(next, i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const canonicalPresentation = (question: Question): PresentedOption[] =>
  question.options.map((option, originalIndex) => ({ option, originalIndex, label: option.id }));

function validOrder(question: Question, value: unknown): value is readonly OptionKey[] {
  return Array.isArray(value) && value.length === question.options.length &&
    new Set(value).size === question.options.length &&
    value.every(id => question.options.some(option => option.id === id));
}

/** Only use a saved order after the caller validates its question fingerprint.
 *  Existing protected questions always use canonical order. */
export function presentRecordedOptions(question: Question, savedOrder: unknown): PresentedOption[] {
  if (!canPresentNonCanonical(question) || !validOrder(question, savedOrder)) return canonicalPresentation(question);
  return renderOrder(question, savedOrder);
}

export function presentOptions(question: Question, seed?: string, savedOrder?: readonly OptionKey[], version: AnswerOrderVersion = ANSWER_ORDER_VERSION): PresentedOption[] {
  if (!canShuffleForVersion(question, version)) return canonicalPresentation(question);
  return renderOrder(question, validOrder(question, savedOrder) ? savedOrder : answerOrder(question, seed, version));
}

function renderOrder(question: Question, order: readonly OptionKey[]): PresentedOption[] {
  const original = question.options;
  const changed = order.some((id, i) => id !== original[i]?.id);
  return order.map((id, index) => {
    const originalIndex = original.findIndex(o => o.id === id);
    const option = original[originalIndex];
    return { option, originalIndex, label: changed ? letters[index] : option.id };
  });
}
