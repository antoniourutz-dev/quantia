import type { Option, OptionKey, Question } from '../types';

export const ANSWER_ORDER_VERSION = 1 as const;
const letters: OptionKey[] = ['a', 'b', 'c', 'd'];
export type PresentedOption = { option: Option; originalIndex: number; label: OptionKey };

// Never infer a new answer key. Treat references to positions, combinations
// and lettered explanations conservatively in Spanish and Basque.
const positional = /(?:\b(?:anterior(?:es)?|posterior(?:es)?|siguiente(?:s)?|primera[s]?|segunda[s]?|tercera[s]?|cuarta[s]?|última[s]?|ambas|ambos|aurreko(?:ak)?|goiko(?:ak)?|beheko(?:ak)?|ondorengo(?:ak)?|biak|lehen(?:a|engo(?:a|ak)?)?|bigarren(?:a|ak)?|hirugarren(?:a|ak)?|laugarren(?:a|ak)?|azken(?:a|ak)?)\b|\b(?:todas?|todos?|ninguna?|ninguno?|guzti(?:ak|ek)?|bat ere ez)\b.{0,45}\b(?:respuestas?|opciones?|alternativas?|correctas?|incorrectas?|verdaderas?|falsas?|erantzun\w*|aukera\w*|zuzen\w*|oker\w*)\b|\b(?:respuestas?|opciones?|alternativas?|letras?|apartados?|erantzun\w*|aukera\w*)\s*(?:\(\s*)?["«“']?[a-d](?![\p{L}\d])|(?:^|[\s(])(?:[a-d]|\d)\s*[\).:]\s*(?:y|o|eta|edo)\s*(?:[a-d]|\d)(?![\p{L}\d])|\b[a-d]\s*(?:\)|\.|,)?\s*(?:y|o|eta|edo|\/|,|\+)\s*\(?[a-d]\b|\b(?:correcta|incorrecta|válida|falsa|verdadera|zuzena|okerra)\s*(?:es|da|:)?\s*(?:la\s+|el\s+)?["«“'(]?[a-d](?![\p{L}\d])|(?:^|\s)[a-d]\s*[\).:]\s*(?:$|\s)|\b(?:respectivamente|hurrenez hurren)\b)/iu;

export function canShuffleAnswers(question: Question): boolean {
  if (question.practiceSource === 'official' || question.correctAnswer == null || question.auditIncident) return false;
  if (question.options.length !== letters.length || !question.options.every((o, i) => o.id === letters[i])) return false;
  return ![question.text, question.explanation, ...question.options.map(o => o.text)].some(text => positional.test(text ?? ''));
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

export function answerOrder(question: Question, seed?: string): OptionKey[] {
  const order = question.options.map(o => o.id);
  if (!seed || !canShuffleAnswers(question)) return order;
  const next = seededUint32('answer-order-v1:' + JSON.stringify([seed, question.id]));
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomIndex(next, i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function presentOptions(question: Question, seed?: string, savedOrder?: readonly OptionKey[]): PresentedOption[] {
  const original = question.options;
  const validSaved = savedOrder && savedOrder.length === original.length &&
    new Set(savedOrder).size === original.length && savedOrder.every(id => original.some(o => o.id === id));
  const order = validSaved ? savedOrder : answerOrder(question, seed);
  const changed = order.some((id, i) => id !== original[i]?.id);
  return order.map((id, index) => {
    const originalIndex = original.findIndex(o => o.id === id);
    const option = original[originalIndex];
    return { option, originalIndex, label: changed ? letters[index] : option.id };
  });
}
