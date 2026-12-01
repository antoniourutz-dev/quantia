import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSimulacroDraftKey,
  clearSimulacroDraft,
  loadSimulacroDraft,
  saveSimulacroDraft,
} from './simulacroDraft';

describe('simulacroDraft', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('persists and restores active simulacro answers, index, flags, and remaining deadline', () => {
    const key = buildSimulacroDraftKey({
      userId: 'user-1',
      curriculum: 'osakidetza_admin',
      questionIds: ['q1', 'q2', 'q3'],
    });
    const deadlineMs = Date.now() + 180_000;

    saveSimulacroDraft(key, {
      deadlineMs,
      currentIndex: 1,
      selectedAnswers: ['a', null, 'c'],
      answerDetails: [
        {
          questionId: 'q1',
          selected: 'a',
          isCorrect: true,
          responseTimeMs: 4200,
          timeToFirstSelectionMs: 4200,
          changedAnswer: false,
          changedFromCorrect: false,
        },
        null,
        null,
      ],
      flaggedQuestionIds: ['q2'],
    });

    const restored = loadSimulacroDraft(key, 3);
    expect(restored).not.toBeNull();
    expect(restored?.currentIndex).toBe(1);
    expect(restored?.selectedAnswers).toEqual(['a', null, 'c']);
    expect(restored?.flaggedQuestionIds).toEqual(['q2']);
    expect(restored?.deadlineMs).toBe(deadlineMs);

    // Mismatched length returns null
    expect(loadSimulacroDraft(key, 4)).toBeNull();

    clearSimulacroDraft(key);
    expect(loadSimulacroDraft(key, 3)).toBeNull();
  });

  it('expires stale drafts older than 6 hours', () => {
    const key = buildSimulacroDraftKey({
      userId: 'user-1',
      curriculum: 'osakidetza_admin',
      questionIds: ['q1'],
    });
    saveSimulacroDraft(key, {
      deadlineMs: Date.now() + 90_000,
      currentIndex: 0,
      selectedAnswers: ['b'],
      answerDetails: [null],
      flaggedQuestionIds: [],
    });

    const sevenHoursLater = Date.now() + 7 * 60 * 60 * 1000;
    expect(loadSimulacroDraft(key, 1, sevenHoursLater)).toBeNull();
  });
});
