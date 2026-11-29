import { describe, expect, it } from 'vitest';
import { summarizeDailyPractice } from './dailyPracticeSummary';
import type { Question, TestAnswer } from '../types';

const q = (id: string, scorable = true) => ({id, correctAnswer: scorable ? 'A' : null} as Pick<Question, 'id' | 'correctAnswer'>);
const a = (questionId: string, isCorrect: boolean, selected = true) => ({questionId, isCorrect, selectedOption: selected ? 'A' : null} as Pick<TestAnswer, 'questionId' | 'selectedOption' | 'isCorrect'>);

describe('daily practice evidence', () => {
  it('reports only actual question origins and separates fallback practice', () => {
    expect(summarizeDailyPractice({reviewQuestionIds:['r','missing'],focusQuestionIds:['f']},[q('r'),q('f'),q('p')],[a('r',true),a('f',false),a('p',true)])).toEqual([
      {kind:'review',total:1,answered:1,correct:1},
      {kind:'focus',total:1,answered:1,correct:0},
      {kind:'practice',total:1,answered:1,correct:1},
    ]);
  });
  it('does not count blank or missing answers as successes and ignores unscorable questions', () => {
    expect(summarizeDailyPractice({reviewQuestionIds:['r','s','u'],focusQuestionIds:[]},[q('r'),q('s'),q('u',false)],[a('r',true,false),a('u',true)])).toEqual([{kind:'review',total:2,answered:0,correct:0}]);
  });
  it('deduplicates questions, favors review origins, and omits empty groups', () => {
    expect(summarizeDailyPractice({reviewQuestionIds:['r'],focusQuestionIds:['r']},[q('r'),q('r')],[a('r',true)])).toEqual([{kind:'review',total:1,answered:1,correct:1}]);
  });
  it('does not affect ordinary sessions without origin metadata', () => {
    expect(summarizeDailyPractice(undefined,[q('r')],[a('r',true)])).toEqual([]);
  });
});
