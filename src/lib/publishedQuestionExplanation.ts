import type { Question } from '../types';
import { mapQuestion } from './quantiaMappers';

export const ENRICHED_CURRICULUM = 'gv_adm_c1_2026';

export interface PublishedQuestionExplanation {
  explanation: string;
  clarification: string | null;
  example: string | null;
  steps: string[];
  calculation: string | null;
  sourceReference: string | null;
  sourceUrls: string[];
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const text = (value: unknown, limit = 12000): string | null =>
  typeof value === 'string' && value.trim() && value.length <= limit ? value.trim() : null;

const trustedSource = (value: unknown): string | null => {
  const raw = text(value, 2048);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    return ['boe.es', 'euskadi.eus'].some(domain =>
      host === domain || host.endsWith('.' + domain)) ? url.href : null;
  } catch {
    return null;
  }
};

export const canLoadEnrichedExplanation = (question: Question, curriculum: string | null): boolean =>
  curriculum === ENRICHED_CURRICULUM &&
  /^\d+$/.test(question.id) &&
  Number.isSafeInteger(Number(question.id)) && Number(question.id) > 0 &&
  question.practiceSource !== 'official' && !question.officialMetadata &&
  !question.auditIncident &&
  question.correctAnswer != null &&
  question.options.length === 4 &&
  question.options.every((option, index) => option.id === ['a', 'b', 'c', 'd'][index]);

const canonicalFields = [
  'pregunta', 'opcion_a', 'opcion_b', 'opcion_c', 'opcion_d',
  'respuesta_correcta', 'explicacion', 'explicacion_editorial',
] as const;

const editorialFields = [
  'explanation_neutral', 'conceptual_clarification', 'practical_example',
  'diagram', 'calculation', 'source_reference', 'source_urls', 'source_url',
] as const;

// JSONB object key order is not stable. Compare values, not serialization order.
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  const object = record(value);
  if (object) return '{' + Object.keys(object).sort().map(key =>
    JSON.stringify(key) + ':' + canonicalJson(object[key])).join(',') + '}';
  return JSON.stringify(value ?? null);
}

export const explanationRequestKey = (question: Question, curriculum: string | null): string =>
  JSON.stringify([curriculum, question.id, question.text, question.correctAnswer,
    question.options.map(option => [option.id, option.text]), question.explanation,
    question.practiceSource ?? null, Boolean(question.officialMetadata), Boolean(question.auditIncident)]);

/**
 * Fail closed. A staged draft is never displayed. Approval must bind both the
 * stored revision and the full canonical source snapshot, so a later question
 * edit (or historical session with different text) invalidates the enhancement.
 * The caller uses the existing RLS-scoped questions API, not a privileged key.
 */
export function readPublishedQuestionExplanation(
  rowValue: unknown,
  question: Question,
  curriculum: string | null,
): PublishedQuestionExplanation | null {
  if (!canLoadEnrichedExplanation(question, curriculum)) return null;
  const row = record(rowValue);
  if (!row || row.curriculum_key !== ENRICHED_CURRICULUM || row.audit_status !== 'approved' ||
      row.private_owner_user_id !== null ||
      (row.question_origin !== 'own' && row.question_origin !== 'academy')) return null;
  const content = record(row.qa_explanation);
  if (!content || content.status !== 'approved') return null;
  const approval = record(content.approval);
  const revision = text(content.canonical_revision_md5, 32);
  if (!approval || !revision || !/^[a-f0-9]{32}$/i.test(revision) ||
      approval.canonical_revision_md5 !== revision ||
      !text(approval.approved_by, 256) ||
      !text(approval.approved_at, 64) ||
      !Number.isFinite(Date.parse(String(approval.approved_at)))) return null;
  const snapshot = approval.canonical_snapshot;
  if (!Array.isArray(snapshot) || snapshot.length !== canonicalFields.length ||
      !canonicalFields.every((field, index) =>
        Object.prototype.hasOwnProperty.call(row, field) && snapshot[index] === row[field])) return null;

  const editorialSnapshot = record(approval.editorial_snapshot);
  if (!editorialSnapshot || !editorialFields.every(field =>
        Object.prototype.hasOwnProperty.call(editorialSnapshot, field) &&
        canonicalJson(editorialSnapshot[field]) === canonicalJson(content[field] ?? null))) return null;

  const canonical = mapQuestion(row);
  if (!canonical || canonical.auditIncident || canonical.id !== question.id ||
      canonical.text !== question.text || canonical.correctAnswer !== question.correctAnswer ||
      canonical.explanation !== question.explanation ||
      canonical.options.length !== question.options.length ||
      canonical.options.some((option, index) =>
        option.id !== question.options[index]?.id || option.text !== question.options[index]?.text)) return null;

  const explanation = text(content.explanation_neutral);
  if (!explanation) return null;
  const diagram = record(content.diagram);
  const steps = diagram?.type === 'sequence' && Array.isArray(diagram.steps) &&
      diagram.steps.length >= 2 && diagram.steps.length <= 16 &&
      diagram.steps.every(step => text(step, 500) !== null)
    ? diagram.steps.map(step => String(step).trim())
    : [];
  const rawUrls = Array.isArray(content.source_urls) ? content.source_urls :
    typeof content.source_url === 'string' ? content.source_url.split('|') : [];
  const sourceUrls = [...new Set(rawUrls.slice(0, 10).map(trustedSource)
    .filter((url): url is string => url !== null))];

  return {
    explanation,
    clarification: text(content.conceptual_clarification),
    example: text(content.practical_example),
    steps,
    calculation: text(content.calculation),
    sourceReference: text(content.source_reference, 1000),
    sourceUrls,
  };
}
