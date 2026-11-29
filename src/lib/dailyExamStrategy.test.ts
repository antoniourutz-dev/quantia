import { describe, expect, it } from 'vitest';
import { buildDailyExamStrategy, examCalendarDays } from './dailyExamStrategy';
import { buildDailySrsPlan } from './srsEngine';
import type { TopicRoiItem } from './netScore';

const today = new Date(2026, 10, 29, 23, 45);
const date = (days: number) => {
  const d = new Date(2026, 10, 29 + days, 12);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
const plan = (days: number, coverage: number | null, capacity = 35) => {
  const strategy = buildDailyExamStrategy(date(days), coverage, 'es', today);
  const topic: TopicRoiItem = { id:'common:1', label:'Tema 1', scope:'common', questionCount:100, weightPct:50, coveragePct:30, currentAccuracyPct:40, fragileCount:20, unseenCount:70, potentialBase10Gain:1, effortScore:25, roiScore:2, reason:'unexplored_weight' };
  return buildDailySrsPlan({
    srsSummary:{trackedCount:30,dueNowCount:25,dueSoonCount:0,relearningCount:3,masteredCount:0,dueQuestionIds:Array.from({length:25},(_,i)=>String(i)),nextDueAt:null},
    roiTopics:[topic],targetCount:20,reviewShare:strategy.reviewShare,dailyReviewCapacity:capacity
  });
};
describe('daily exam horizon', () => {
  it.each([[90,'foundation'],[60,'build'],[22,'build'],[21,'sprint'],[8,'sprint'],[7,'final-week'],[2,'final-week'],[1,'last-day'],[0,'last-day'],[-1,'past']])('classifies %s remaining days', (days, horizon) => {
    expect(buildDailyExamStrategy(date(days as number),0.4,'es',today).horizon).toBe(horizon);
  });
  it('handles missing or impossible dates and does not treat past exams as imminent', () => {
    expect(examCalendarDays('2026-02-30',today)).toBeNull();
    expect(examCalendarDays(date(-1),today)).toBe(-1);
    expect(buildDailyExamStrategy(null,null,'es',today).reviewShare).toBe(0.65);
    expect(buildDailyExamStrategy(date(-1),0.2,'es',today).reviewShare).toBe(0.65);
  });
  it('allocates more focus slots for an underprepared student in the final week', () => {
    expect(plan(5,0.2)?.srsDueTarget).toBe(7);
    expect(plan(5,0.2)?.roiTarget).toBe(13);
    expect(plan(5,0.9)?.srsDueTarget).toBe(13);
    expect(plan(5,null)?.srsDueTarget).toBe(10);
  });
  it('favors recall in the last day with high coverage and respects capacity', () => {
    expect(plan(1,0.9)?.srsDueTarget).toBe(16);
    expect(plan(1,0.9,4)?.srsDueTarget).toBe(4);
    expect(plan(1,0.2)?.srsDueTarget).toBe(11);
    expect(plan(1,0.9)?.targetCount).toBe(20);
  });
  it('handles local calendar boundaries and provides Basque strategy copy', () => {
    expect(examCalendarDays(date(1),today)).toBe(1);
    expect(buildDailyExamStrategy(date(7),0.3,'eu',today).title).toBe('Azken txanpa');
  });
});
