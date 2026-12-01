import { describe, expect, it } from 'vitest';
import { isKnowledgePilotCurriculum, selectKnowledgeReview, spaceKnowledgeFamilies, summarizeKnowledgeSession } from './knowledgePractice';

const q = (id: string, knowledgeFamilyKey?: string | null) => ({ id, knowledgeFamilyKey });
describe('KM-07 pilot: knowledge family practice', () => {
  it('is restricted to C1 and accepts its canonical alias', () => {
    expect(isKnowledgePilotCurriculum('gv_adm_c1_2026')).toBe(true);
    expect(isKnowledgePilotCurriculum('GV-ADM-C1-2026')).toBe(true);
    expect(isKnowledgePilotCurriculum('leyes_generales')).toBe(false);
  });
  it('preserves first priority, selected IDs and separates variants', () => {
    const pool = [q('1','A'), q('2','A'), q('3','B'), q('4','C')];
    const spaced = spaceKnowledgeFamilies(pool);
    expect(spaced.map(x=>x.id)).toEqual(['1','3','2','4']);
    expect(pool.map(x=>x.id)).toEqual(['1','2','3','4']);
  });
  it('covers distinct families before repeated variants in review', () => {
    const pool = [q('1','A'),q('2','A'),q('3','B'),q('4','C'),q('5','D')];
    expect(selectKnowledgeReview(pool,3).map(x=>x.id)).toEqual(['1','3','4']);
  });
  it('fills remaining places and removes exact ID duplicates', () => {
    const pool = [q('1','A'),q('1','A'),q('2','A'),q('3','B')];
    expect(selectKnowledgeReview(pool,5).map(x=>x.id)).toEqual(['1','3','2']);
  });
  it('keeps unclassified questions independent and handles empty pools', () => {
    expect(selectKnowledgeReview([q('1'),q('2'),q('3','A')],2).map(x=>x.id)).toEqual(['1','2']);
    expect(spaceKnowledgeFamilies([])).toEqual([]);
    expect(selectKnowledgeReview([q('1')],0)).toEqual([]);
  });
  it('never counts unanswered, unknown IDs, or repeated answers as evidence', () => {
    const questions = [q('1','A'),q('2','A'),q('3','B'),q('4'),q('5','C')];
    const answers = [
      {questionId:'1',selectedOption:'a',isCorrect:false},
      {questionId:'1',selectedOption:'b',isCorrect:true},
      {questionId:'2',selectedOption:'a',isCorrect:false},
      {questionId:'3',selectedOption:'a',isCorrect:true},
      {questionId:'4',selectedOption:'b',isCorrect:true},
      {questionId:'5',selectedOption:null,isCorrect:false},
      {questionId:'99',selectedOption:'a',isCorrect:true},
    ];
    expect(summarizeKnowledgeSession(questions,answers)).toEqual({familiesWorked:2,familiesWithoutError:1,familiesToReinforce:1,classifiedAnswered:3,unclassifiedAnswered:1});
  });
  it('preserves selected pools and review size across 100 deterministic samples', () => {
    for(let n=1;n<=100;n++){
      const pool=Array.from({length:n},(_,i)=>q(String(i),i%7===0?null:String((i*i+n)%9)));
      const spaced=spaceKnowledgeFamilies(pool);
      expect(spaced.length).toBe(n);
      expect(new Set(spaced.map(x=>x.id))).toEqual(new Set(pool.map(x=>x.id)));
      const review=selectKnowledgeReview(pool,Math.min(n,20));
      expect(review.length).toBe(Math.min(n,20));
      expect(new Set(review.map(x=>x.id)).size).toBe(review.length);
      expect(review[0].id).toBe(pool[0].id);
    }
  });
});
