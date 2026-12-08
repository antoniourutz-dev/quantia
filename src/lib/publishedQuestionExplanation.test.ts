import { describe, expect, it } from 'vitest';
import { mapQuestion } from './quantiaMappers';
import {
  canLoadEnrichedExplanation,
  explanationRequestKey,
  readPublishedQuestionExplanation,
  ENRICHED_CURRICULUM,
} from './publishedQuestionExplanation';

const revision = '1234567890abcdef1234567890abcdef';
function fixture() {
  const canonical = {
    id: 123,
    pregunta: '¿Qué operación procede?',
    opcion_a: 'Autorizar',
    opcion_b: 'Disponer',
    opcion_c: 'Contraer obligación',
    opcion_d: 'Pagar',
    respuesta_correcta: 'C',
    explicacion: 'La opción C es correcta.',
    explicacion_editorial: null,
    curriculum_key: ENRICHED_CURRICULUM,
    audit_status: 'approved',
    question_origin: 'own',
    private_owner_user_id: null,
  };
  const editorial = {
    explanation_neutral: 'Procede contraer la obligación.',
    conceptual_clarification: 'No implica pago material.',
    practical_example: 'Se conforma una factura.',
    diagram: { type: 'sequence', steps: ['Factura', 'Obligación'] },
    calculation: '100 + 50 = 150 €',
    source_reference: 'DL 1/2011 art. 111',
    source_urls: ['https://www.boe.es/buscar/act.php?id=BOE-A-2011-11706',
      'https://www.euskadi.eus/norma', 'javascript:alert(1)', 'https://boe.es.example.test/a',
      'https://user:password@www.boe.es/a'],
    source_url: null,
  };
  const content = {
    ...editorial,
    status: 'approved',
    canonical_revision_md5: revision,
    approval: {
      approved_by: 'editor-1',
      approved_at: '2026-12-08T12:00:00Z',
      canonical_revision_md5: revision,
      canonical_snapshot: [canonical.pregunta, canonical.opcion_a, canonical.opcion_b,
        canonical.opcion_c, canonical.opcion_d, canonical.respuesta_correcta,
        canonical.explicacion, canonical.explicacion_editorial],
      editorial_snapshot: structuredClone(editorial),
    },
  };
  return { row: { ...canonical, qa_explanation: content }, question: mapQuestion(canonical)! };
}
describe('published question explanation', () => {
  it('accepts a fully approved matching snapshot and filters unsafe links', () => {
    const { row, question } = fixture();
    const result = readPublishedQuestionExplanation(row, question, ENRICHED_CURRICULUM);
    expect(result).toMatchObject({
      explanation: 'Procede contraer la obligación.',
      clarification: 'No implica pago material.',
      example: 'Se conforma una factura.',
      steps: ['Factura', 'Obligación'],
      calculation: '100 + 50 = 150 €',
    });
    expect(result?.sourceUrls).toHaveLength(2);
    expect(question.explanation).toBe('La opción C es correcta.');
  });

  it.each(['draft_pending_editorial', 'rejected', 'withdrawn', ''])('rejects status %s', status => {
    const { row, question } = fixture();
    expect(readPublishedQuestionExplanation({ ...row, qa_explanation: {
      ...row.qa_explanation, status,
    } }, question, ENRICHED_CURRICULUM)).toBeNull();
  });

  it('rejects absent or malformed approval, data and revision', () => {
    const { row, question } = fixture();
    for (const value of [null, [], {}, { ...row.qa_explanation, approval: null },
      { ...row.qa_explanation, canonical_revision_md5: 'incorrect' },
      { ...row.qa_explanation, approval: { ...row.qa_explanation.approval, approved_at: 'invalid' } },
      { ...row.qa_explanation, approval: { ...row.qa_explanation.approval, editorial_snapshot: null } }]) {
      expect(readPublishedQuestionExplanation({ ...row, qa_explanation: value }, question, ENRICHED_CURRICULUM)).toBeNull();
    }
  });

  it('rejects later edits to the canonical record and the approved editorial content', () => {
    const { row, question } = fixture();
    for (const changed of [{ ...row, opcion_c: 'Otro texto' },
      { ...row, respuesta_correcta: 'B' },
      { ...row, explicacion_editorial: 'Revisión posterior' },
      { ...row, qa_explanation: { ...row.qa_explanation, explanation_neutral: 'Editada tras aprobar' } },
      { ...row, qa_explanation: { ...row.qa_explanation, diagram: { type: 'sequence', steps: ['Cambio', 'Posterior'] } } }]) {
      expect(readPublishedQuestionExplanation(changed, question, ENRICHED_CURRICULUM)).toBeNull();
    }
    expect(readPublishedQuestionExplanation(row, { ...question, text: 'Sesión anterior' }, ENRICHED_CURRICULUM)).toBeNull();
    expect(readPublishedQuestionExplanation(row, { ...question, correctAnswer: 'a' }, ENRICHED_CURRICULUM)).toBeNull();
  });

  it('rejects official, flagged, unscored, private and out-of-scope questions', () => {
    const { row, question } = fixture();
    for (const changed of [{ ...question, practiceSource: 'official' as const },
      { ...question, auditIncident: true }, { ...question, correctAnswer: null }, { ...question, id: 'local-123' },
      { ...question, id: '0' }]) {
      expect(canLoadEnrichedExplanation(changed, ENRICHED_CURRICULUM)).toBe(false);
      expect(readPublishedQuestionExplanation(row, changed, ENRICHED_CURRICULUM)).toBeNull();
    }
    expect(readPublishedQuestionExplanation(row, question, 'another_curriculum')).toBeNull();
    expect(readPublishedQuestionExplanation({ ...row, private_owner_user_id: 'owner' }, question, ENRICHED_CURRICULUM)).toBeNull();
    expect(readPublishedQuestionExplanation({ ...row, question_origin: 'official' }, question, ENRICHED_CURRICULUM)).toBeNull();
  });

  it('changes the request identity when the source changes, not when the object is copied', () => {
    const { question } = fixture();
    const key = explanationRequestKey(question, ENRICHED_CURRICULUM);
    expect(explanationRequestKey({ ...question }, ENRICHED_CURRICULUM)).toBe(key);
    expect(explanationRequestKey({ ...question, explanation: 'Otra' }, ENRICHED_CURRICULUM)).not.toBe(key);
    expect(explanationRequestKey(question, null)).not.toBe(key);
  });
});
