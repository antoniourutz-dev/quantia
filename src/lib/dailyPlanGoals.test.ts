import { describe, expect, it } from 'vitest';
import { buildDailyPlanGoals } from './dailyPlanGoals';
import type { DailySrsPlan } from './srsEngine';

const plan: DailySrsPlan = {
  targetCount: 10, srsDueCount: 12, srsDueTarget: 6, roiTarget: 4,
  dueQuestionIds: ['1','2','3','4','5','6'],
  topRoiTopic: { label: 'Tema 1', scope: 'common', potentialBase10Gain: 0.5 },
  badgeLabel: '', sessionTitle: '',
};

describe('daily plan goals', () => {
  it('shows the existing review and focus targets without technical jargon', () => {
    const goals = buildDailyPlanGoals(plan);
    expect(goals.map(({kind,count}) => ({kind,count}))).toEqual([
      {kind:'review',count:6},{kind:'focus',count:4},
    ]);
    expect(goals[1].description).toBe('Tema 1');
    expect(goals[0].title).toBe('Recuperar conocimientos');
  });
  it('does not claim a priority topic when only general practice is planned', () => {
    const goals = buildDailyPlanGoals({...plan,topRoiTopic:null});
    expect(goals[1].kind).toBe('mixed');
    expect(goals.reduce((sum,goal)=>sum+goal.count,0)).toBe(10);
  });
  it('supports Basque and omits zero or unavailable objectives', () => {
    expect(buildDailyPlanGoals(null)).toEqual([]);
    const goals = buildDailyPlanGoals({...plan,srsDueTarget:0,dueQuestionIds:[]},'eu');
    expect(goals).toHaveLength(1);
    expect(goals[0].title).toBe('Lehentasunezko gaia sendotu');
  });
  it('does not overstate review slots when IDs are missing', () => {
    const goals = buildDailyPlanGoals({...plan,dueQuestionIds:['1']});
    expect(goals.map(g=>g.count)).toEqual([1,9]);
  });
});
