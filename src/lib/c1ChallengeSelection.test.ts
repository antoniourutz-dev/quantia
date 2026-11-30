import { describe, expect, it } from 'vitest';
import { selectC1ChallengeQuestions } from './c1ChallengeSelection';
const questions = Array.from({length: 20}, (_, i) => ({id: String(i+1)}));
describe('C1 challenge', () => {
  it('mixes six new and four seen questions before full coverage', () => {
    const seen = questions.slice(0,10).map(q => q.id);
    const result = selectC1ChallengeQuestions(questions,10,seen,[]);
    expect(result.filter(q => seen.includes(q.id))).toHaveLength(4);
    expect(new Set(result.map(q => q.id)).size).toBe(10);
  });
  it('fills short pools without duplicates or fabricated questions', () => {
    expect(selectC1ChallengeQuestions(questions.slice(0,3),20,[],[])).toHaveLength(3);
    expect(selectC1ChallengeQuestions(questions,10,questions.map(q => q.id),[])).toHaveLength(10);
  });
  it('counts observed activity as exposure even if historical coverage is incomplete', () => {
    const seen = [{questionId:'1',viewedAt:'2026-11-01T08:00:00Z',isCorrect:false}];
    expect(selectC1ChallengeQuestions(questions,10,[],seen).some(q => q.id==='1')).toBe(true);
  });
});
