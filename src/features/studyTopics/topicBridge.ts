import type { StudyTopicSummary } from './types';

/**
 * Extrae el número de tema de una etiqueta de categoría o temario
 * (p. ej. "Tema 12 · Contratos", "Temas 16 y 21", "12. Régimen jurídico", "Gai 4 · ...").
 * Evita falsos positivos con años o números de leyes (p. ej. "Ley 39/2015").
 */
export const extractTopicNumberFromLabel = (label: string | null | undefined): number | null => {
  const raw = String(label ?? '').trim();
  if (!raw) return null;

  const explicit = raw.match(/\b(?:temas?|gai(?:ak?)?)\s*(?:n[.º°]?\s*)?(\d{1,3})\b/i);
  if (explicit?.[1]) {
    const parsed = Number(explicit[1]);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  const leading = raw.match(/^(\d{1,3})\s*[·.:)-]\s+\S/);
  if (leading?.[1]) {
    const parsed = Number(leading[1]);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  return null;
};

const normalizeMatchText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Encuentra la etiqueta de tema del banco de preguntas que mejor encaja con un
 * `StudyTopicSummary` del lector de Temario.
 */
export const resolveQuestionTopicLabelForStudyTopic = (
  studyTopic: Pick<StudyTopicSummary, 'topicNumber' | 'title'>,
  availableTopicLabels: string[],
): string | null => {
  if (availableTopicLabels.length === 0) return null;

  // 1. Coincidencia exacta por número de tema ("Tema N ...")
  const byNumber = availableTopicLabels.find(
    (label) => extractTopicNumberFromLabel(label) === studyTopic.topicNumber,
  );
  if (byNumber) return byNumber;

  // 2. Coincidencia por título normalizado (contención o palabras clave)
  const normalizedTitle = normalizeMatchText(studyTopic.title);
  if (normalizedTitle.length >= 5) {
    const direct = availableTopicLabels.find((label) => {
      const norm = normalizeMatchText(label);
      return norm.includes(normalizedTitle) || normalizedTitle.includes(norm);
    });
    if (direct) return direct;

    const titleTokens = normalizedTitle.split(' ').filter((token) => token.length >= 4);
    if (titleTokens.length > 0) {
      let bestLabel: string | null = null;
      let bestHits = 0;
      for (const label of availableTopicLabels) {
        const norm = normalizeMatchText(label);
        const hits = titleTokens.filter((token) => norm.includes(token)).length;
        if (hits > bestHits && hits >= Math.min(2, titleTokens.length)) {
          bestHits = hits;
          bestLabel = label;
        }
      }
      if (bestLabel) return bestLabel;
    }
  }

  return null;
};

/** Inverse bridge for result review. Only expose a unique, published manual.
 * Do not interpret group labels or use approximate keyword matching here. */
export const findPublishedManualTopicNumber = (topics: StudyTopicSummary[], label: string | null | undefined): number | null => {
  const raw = String(label ?? '').trim();
  if (!raw || /\b(?:temas|gaiak)\s+\d/i.test(raw) || /\b(?:tema|gai)\s*\d{1,3}\s*(?:y|eta|,|\/|[-–])\s*\d/i.test(raw)) return null;
  const number = extractTopicNumberFromLabel(raw);
  const normalized = normalizeMatchText(raw);
  const eligible = topics.filter(topic => topic.status === 'published' && topic.documents.some(doc => doc.kind === 'manual' && doc.current?.status === 'published'));
  const matches = eligible.filter(topic => number !== null ? topic.topicNumber === number : normalizeMatchText(topic.title) === normalized);
  if (matches.length !== 1 || topics.filter(topic => topic.topicNumber === matches[0].topicNumber).length !== 1) return null;
  return matches[0].topicNumber;
};
