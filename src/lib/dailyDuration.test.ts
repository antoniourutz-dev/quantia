import { describe, expect, it } from 'vitest';
import { DAILY_DURATION_OPTIONS, estimateDailyQuestionCount } from './dailyDuration';

describe('daily duration estimate', () => {
  it('supports the four agreed time budgets', () => {
    expect(DAILY_DURATION_OPTIONS).toEqual([10, 20, 30, 60]);
  });
  it('scales the existing coach estimate', () => {
    expect(estimateDailyQuestionCount(10, 20, 25)).toBe(8);
    expect(estimateDailyQuestionCount(30, 20, 25)).toBe(24);
    expect(estimateDailyQuestionCount(60, 20, 25)).toBe(48);
  });
  it('uses a conservative fallback for missing or invalid estimates', () => {
    expect(estimateDailyQuestionCount(20)).toBe(20);
    expect(estimateDailyQuestionCount(20, NaN, 25)).toBe(20);
    expect(estimateDailyQuestionCount(20, 20, 0)).toBe(20);
  });
  it('keeps the existing SRS bounds', () => {
    expect(estimateDailyQuestionCount(10, 1, 100)).toBe(5);
    expect(estimateDailyQuestionCount(60, 60, 20)).toBe(50);
  });
});
