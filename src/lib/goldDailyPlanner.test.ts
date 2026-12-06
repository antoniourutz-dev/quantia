import {describe, expect, it} from 'vitest';
import {buildGoldDailyPlan, type GoldDailyPlan, type GoldPlannerLane, type GoldPlannerQuestion} from './goldDailyPlanner';
import {goldStudyDay} from './goldStudyDay';
import type {ScoredActivity} from './c1CaseProgress';

const now = Date.parse('2026-12-05T12:00:00Z');
const day = 86_400_000;
const q = (id: string, topicNumber = 1, family = `GF-T${String(topicNumber).padStart(2, '0')}-${id}`,
  extra: Partial<GoldPlannerQuestion> = {}): GoldPlannerQuestion => ({
  id, family, topicNumber, direct: true, reserved: false, inCase: false, assessment: false,
  historicalSignal: 'unknown', manualAnchor: `T${String(topicNumber).padStart(2, '0')}-E01-R001`, ...extra,
});
const e = (questionId: string, at: number, isCorrect = true, sessionId = `s-${questionId}-${at}`): ScoredActivity => ({
  questionId, sessionId, answeredAt: new Date(at).toISOString(), isCorrect,
});
const bank = (prefix: string, count: number) => Array.from({length: count}, (_, i) => q(`${prefix}-${i}`, i % 34 + 1));
const ids = (plan: GoldDailyPlan) => plan.blocks.flatMap(b => b.questionIds);
const lane = (plan: GoldDailyPlan, kind: GoldPlannerLane) => plan.lanes.find(l => l.kind === kind)!;
const assertBudget = (plan: GoldDailyPlan) => {
  expect(plan.plannedMinutes).toBe(plan.blocks.reduce((sum, b) => sum + b.reservedMinutes, 0));
  expect(plan.plannedMinutes).toBeLessThanOrEqual(plan.remainingMinutes);
  expect(plan.plannedMinutes + plan.unallocatedMinutes).toBe(plan.remainingMinutes);
  expect(plan.lanes.reduce((sum, l) => sum + l.plannedMinutes, 0)).toBe(plan.plannedMinutes);
  expect(new Set(ids(plan)).size).toBe(ids(plan).length);
};

describe('GOLD-PLANNER daily allocation and progression', () => {
  it('retains the beginning-of-day category when the same session resumes on a later day', () => {
    const plan = buildGoldDailyPlan({questions: [q('review')], minutes: 20, now,
      activity: [e('review', now - 2 * day, true, 'resumed'), e('review', now - 1000, true, 'resumed')]});
    expect(lane(plan, 'review').completedMinutes).toBe(1);
    expect(lane(plan, 'advance').completedMinutes).toBe(0);
  });
  it('reserves meaningful advance time and caps repairs despite a large error backlog', () => {
    const repairs = bank('repair', 40), reviews = bank('review', 20), fresh = bank('new', 30);
    const activity = [...repairs.map(item => e(item.id, now - 3 * day, false)),
      ...reviews.map(item => e(item.id, now - 5 * day))];
    const plan = buildGoldDailyPlan({questions: [...repairs, ...reviews, ...fresh], activity, minutes: 20, now});
    expect(plan.state).toBe('ready');
    expect(lane(plan, 'advance').plannedMinutes).toBeGreaterThanOrEqual(6);
    expect(lane(plan, 'repair').plannedMinutes).toBeGreaterThan(0);
    expect(lane(plan, 'repair').allocatedMinutes).toBeLessThanOrEqual(8);
    expect(lane(plan, 'review').plannedMinutes).toBeGreaterThan(0);
    expect(plan.dueRemaining).toBeGreaterThan(0);
    expect(plan.blocks[0].kind).toBe('review');
    assertBudget(plan);
  });

  it('keeps all three purposes executable within the minimum five-minute budget', () => {
    const questions = [q('review'), q('repair'), q('new')];
    const activity = [e('review', now - 4 * day), e('repair', now - 3 * day, false)];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 5, now});
    expect(plan.plannedMinutes).toBe(5);
    expect(lane(plan, 'review').plannedMinutes).toBe(1);
    expect(lane(plan, 'repair').plannedMinutes).toBe(2);
    expect(lane(plan, 'advance').plannedMinutes).toBe(2);
    assertBudget(plan);
  });

  it.each([5, 20, 60])('keeps a balanced %i-minute day when only the next block is executed before every rebuild', minutes => {
    const repairs = bank('stuck', 40), reviews = bank('due', 40), fresh = bank('unseen', 60);
    const questions = [...repairs, ...reviews, ...fresh], byId = new Map(questions.map(item => [item.id, item]));
    const activity = [
      ...repairs.flatMap(item => Array.from({length: 8}, (_, d) => e(item.id, now - (d + 2) * day, false))),
      ...reviews.map(item => e(item.id, now - 5 * day)),
    ];
    const servedFamilies = new Set<string>(), executed: GoldPlannerLane[] = [];
    let at = now;
    let plan = buildGoldDailyPlan({questions, activity, minutes, now: at});
    while (plan.state === 'ready' && executed.length < minutes) {
      assertBudget(plan);
      expect(plan.estimatedCompletedMinutes + plan.plannedMinutes).toBeLessThanOrEqual(minutes);
      const block = plan.blocks[0];
      expect(plan.nextBlockId).toBe(block.id);
      expect(block.mode).toBe('practice');
      executed.push(block.kind);
      for (const id of block.questionIds) {
        const family = byId.get(id)!.family;
        expect(servedFamilies.has(family)).toBe(false);
        servedFamilies.add(family);
        at += 60_000;
        // Persistent difficulties remain wrong; they must not seize the next
        // recommendation after synchronization and reconstruction.
        activity.push(e(id, at, block.kind !== 'repair', `executed-${executed.length}`));
      }
      plan = buildGoldDailyPlan({questions, activity, minutes, now: at});
    }
    expect(executed.slice(0, 3)).toEqual(['review', 'repair', 'advance']);
    expect(new Set(executed)).toEqual(new Set(['review', 'repair', 'advance']));
    expect(executed.length).toBeLessThanOrEqual(minutes);
    expect(plan).toMatchObject({state: 'complete', estimatedCompletedMinutes: minutes, remainingMinutes: 0});
    expect(plan.blocks).toEqual([]);
    expect(lane(plan, 'advance').completedMinutes).toBeGreaterThanOrEqual(minutes * 0.3);
    expect(lane(plan, 'repair').completedMinutes).toBeLessThanOrEqual(minutes * 0.4);
    expect(lane(plan, 'review').completedMinutes).toBeGreaterThan(0);
    assertBudget(plan);
  });

  it('uses the available time for new learning when there are no due reviews or difficulties', () => {
    const plan = buildGoldDailyPlan({questions: bank('new', 30), activity: [], minutes: 20, now});
    expect(plan.plannedMinutes).toBe(20);
    expect(plan.blocks.every(b => b.kind === 'advance')).toBe(true);
    expect(lane(plan, 'review').plannedMinutes).toBe(0);
    expect(lane(plan, 'repair').plannedMinutes).toBe(0);
    expect(new Set(plan.blocks.flatMap(b => b.topicNumbers)).size).toBe(10);
    assertBudget(plan);
  });

  it('redistributes to overdue review when the available pool has already been explored', () => {
    const questions = bank('review', 30);
    const plan = buildGoldDailyPlan({questions, activity: questions.map(item => e(item.id, now - 4 * day)), minutes: 20, now});
    expect(plan.plannedMinutes).toBe(20);
    expect(plan.blocks.every(b => b.kind === 'review')).toBe(true);
    expect(lane(plan, 'advance').plannedMinutes).toBe(0);
    expect(plan.dueRemaining).toBe(10);
    assertBudget(plan);
  });

  it('allows a repair-only session when there is no other eligible work', () => {
    const questions = bank('repair', 20);
    const plan = buildGoldDailyPlan({questions, activity: questions.map(item => e(item.id, now - 3 * day, false)), minutes: 20, now});
    expect(plan.plannedMinutes).toBe(20);
    expect(plan.blocks.every(b => b.kind === 'repair')).toBe(true);
    expect(plan.repairCapMinutes).toBe(20);
    assertBudget(plan);
  });

  it('starts review with the most overdue family rather than the newest evidence', () => {
    const questions = [q('recent'), q('oldest'), q('middle')];
    const activity = [e('recent', now - 2 * day), e('oldest', now - 9 * day), e('middle', now - 4 * day)];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 5, now});
    expect(ids(plan)).toEqual(['oldest', 'middle', 'recent']);
    assertBudget(plan);
  });

  it('keeps the cost category from the start of the day when an answer changes the diagnosis', () => {
    const questions = [q('new'), q('repair'), q('review'), ...bank('remaining', 10)];
    const activity = [e('repair', now - 3 * day, false), e('review', now - 3 * day),
      e('new', now - 1000), e('repair', now - 1000), e('review', now - 1000, false)];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 20, now});
    expect(plan.estimatedCompletedMinutes).toBe(5);
    expect(plan.remainingMinutes).toBe(15);
    expect(lane(plan, 'advance').completedMinutes).toBe(2);
    expect(lane(plan, 'repair').completedMinutes).toBe(2);
    expect(lane(plan, 'review').completedMinutes).toBe(1);
    expect(ids(plan)).not.toContain('new');
    expect(ids(plan)).not.toContain('repair');
    expect(ids(plan)).not.toContain('review');
    assertBudget(plan);
  });

  it('deduplicates retries but counts separate answered sessions as separate work', () => {
    const answered = e('one', now - 1000, true, 'first');
    const activity = [answered, {...answered}, {...answered, isCorrect: false},
      e('one', now - 500, true, 'second'), e('two', now - 500, true, 'third')];
    const questions = [q('one'), q('two'), q('pending')];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 10, now});
    expect(plan.answeredToday).toBe(3);
    expect(plan.estimatedCompletedMinutes).toBe(6);
    expect(plan.remainingMinutes).toBe(4);
    expect(ids(plan)).toEqual(['pending']);
    expect(buildGoldDailyPlan({questions, activity: [...activity].reverse(), minutes: 10, now}).signature).toBe(plan.signature);
    assertBudget(plan);
  });

  it('finishes the daily budget and preserves completion after reload', () => {
    const questions = bank('new', 20);
    const initial = buildGoldDailyPlan({questions, activity: [], minutes: 10, now});
    const activity = ids(initial).map(id => e(id, now));
    const completed = buildGoldDailyPlan({questions, activity, minutes: 10, now: now + 1000});
    expect(completed).toMatchObject({state: 'complete', estimatedCompletedMinutes: 10, remainingMinutes: 0, plannedMinutes: 0, nextBlockId: null});
    expect(completed.blocks).toEqual([]);
    expect(buildGoldDailyPlan({questions, activity: structuredClone(activity), minutes: 10, now: now + 1000})).toEqual(completed);
    const tomorrow = buildGoldDailyPlan({questions, activity, minutes: 10, now: now + day});
    expect(tomorrow.dayKey).not.toBe(completed.dayKey);
    expect(tomorrow.estimatedCompletedMinutes).toBe(0);
    expect(tomorrow.state).toBe('ready');
    assertBudget(tomorrow);
  });

  it('rotates through all 34 topics over daily sessions while old work becomes due', () => {
    const questions = bank('rotation', 136), activity: ScoredActivity[] = [];
    const visited = new Set<number>();
    for (let d = 0; d < 12; d++) {
      const at = now + d * day;
      const plan = buildGoldDailyPlan({questions, activity, minutes: 20, now: at});
      for (const block of plan.blocks) {
        for (const topic of block.topicNumbers) visited.add(topic);
        for (const id of block.questionIds) activity.push(e(id, at, true, `day-${d}-${block.id}`));
      }
      expect(plan.topics).toHaveLength(34);
      assertBudget(plan);
    }
    expect([...visited].sort((a, b) => a - b)).toEqual(Array.from({length:34},(_,i)=>i+1));
    const progress = buildGoldDailyPlan({questions, activity, minutes: 20, now: now + 12 * day});
    expect(progress.topics.every(t => t.seenFamilies > 0)).toBe(true);
  });

  it('does not reintroduce a family answered earlier in the same Madrid day', () => {
    const family = 'GF-T01-same-day';
    const questions = [q('wrong', 1, family), q('variant', 1, family), q('fresh', 2)];
    const activity = [e('wrong', now - 3 * day, false), e('variant', Date.parse('2026-12-04T23:30:00Z'))];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 20, now});
    expect(plan.dayKey).toBe('2026-12-05');
    expect(plan.answeredToday).toBe(1);
    expect(ids(plan)).toEqual(['fresh']);
    expect(lane(plan, 'repair').completedMinutes).toBe(2);
  });

  it('honors server deferrals and future memory dates without filling with premature questions', () => {
    const questions = [q('due'), q('deferred'), q('future'), q('fresh')];
    const activity = [e('due', now - 4 * day), e('deferred', now - 4 * day, false), e('future', now - 0.8 * day)];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 20, now, deferredFamilies: new Set([questions[1].family])});
    expect(new Set(ids(plan))).toEqual(new Set(['due', 'fresh']));
    expect(plan.deferredFamilies).toBe(1);
    expect(plan.nextReviewAt).toBe(now + 0.2 * day);
    expect(plan.unallocatedMinutes).toBeGreaterThan(0);
    expect(plan.dueRemaining).toBe(0);
    assertBudget(plan);
    const waiting = buildGoldDailyPlan({questions: [questions[2]], activity, minutes: 20, now});
    expect(waiting.state).toBe('waiting');
    expect(waiting.blocks).toEqual([]);
    expect(buildGoldDailyPlan({questions: [], activity, minutes: 20, now}).state).toBe('empty');
  });

  it('reserves the whole teaching section for both possible rounds', () => {
    const family = 'GF-T01-teaching';
    const questions = [q('focus', 1, family), q('variant', 1, family), ...bank('new', 20), ...bank('review', 10)];
    const activity = [e('focus', now - 3 * day, false), e('focus', now - 2 * day, false),
      ...questions.filter(item => item.id.startsWith('review')).map(item => e(item.id, now - 5 * day))];
    const teaching = {family, questionId: 'focus', questionIds: ['focus', 'variant']};
    const plan = buildGoldDailyPlan({questions, activity, minutes: 30, now, teaching});
    const block = plan.blocks.find(b => b.mode === 'study');
    expect(block).toMatchObject({kind: 'repair', estimatedMinutes: 4, reservedMinutes: 8, questionIds: ['focus', 'variant']});
    expect(lane(plan, 'repair').plannedMinutes).toBeLessThanOrEqual(12);
    expect(lane(plan, 'advance').plannedMinutes).toBeGreaterThanOrEqual(10);
    assertBudget(plan);
  });

  it('charges both answered teaching rounds and then closes the daily budget', () => {
    const family = 'GF-T01-two-rounds', questions = [q('focus', 1, family), q('variant', 1, family)];
    const prior = [e('focus', now - 3 * day, false), e('focus', now - 2 * day, false)];
    const teaching = {family, questionId: 'focus', questionIds: ['focus', 'variant']};
    const initial = buildGoldDailyPlan({questions, activity: prior, minutes: 8, now, teaching});
    expect(initial.blocks[0]).toMatchObject({mode: 'study', reservedMinutes: 8});
    const firstRound = questions.map(item => e(item.id, now, false, 'round-1'));
    const halfway = buildGoldDailyPlan({questions, activity: [...prior, ...firstRound], minutes: 8, now});
    expect(halfway).toMatchObject({estimatedCompletedMinutes: 4, remainingMinutes: 4});
    const secondRound = questions.map(item => e(item.id, now + 1000, true, 'round-2'));
    const completed = buildGoldDailyPlan({questions, activity: [...prior, ...firstRound, ...secondRound], minutes: 8, now: now + 1000});
    expect(completed).toMatchObject({state: 'complete', estimatedCompletedMinutes: 8, remainingMinutes: 0, plannedMinutes: 0});
    expect(completed.blocks).toEqual([]);
  });

  it('falls back to bounded practice if a full teaching intervention cannot fit', () => {
    const family = 'GF-T01-teaching', questions = [q('focus', 1, family), q('variant', 1, family), ...bank('new', 10)];
    const activity = [e('focus', now - 3 * day, false), e('focus', now - 2 * day, false)];
    const plan = buildGoldDailyPlan({questions, activity, minutes: 10, now, teaching: {family, questionId: 'focus', questionIds: ['focus', 'variant']}});
    expect(plan.blocks.some(b => b.mode === 'study')).toBe(false);
    expect(lane(plan, 'repair').plannedMinutes).toBe(2);
    expect(lane(plan, 'advance').plannedMinutes).toBeGreaterThanOrEqual(4);
    assertBudget(plan);
  });

  it('does not use a teaching section to bypass a deferred or future-due family', () => {
    const focus = q('focus'), blocked = q('blocked', 2), fresh = q('fresh', 3);
    const activity = [e('focus', now - 3 * day, false), e('blocked', now - 0.8 * day, false)];
    const teaching = {family: focus.family, questionId: focus.id, questionIds: [focus.id, blocked.id]};
    for (const deferredFamilies of [new Set<string>(), new Set([blocked.family])]) {
      const plan = buildGoldDailyPlan({questions: [focus, blocked, fresh], activity, minutes: 30, now, teaching, deferredFamilies});
      expect(plan.blocks.some(b => b.mode === 'study')).toBe(false);
      expect(ids(plan)).not.toContain(blocked.id);
      assertBudget(plan);
    }
  });

  it('excludes unauthorized and malformed material and ignores future activity', () => {
    const valid = q('valid', 34), questions = [valid, q('reserved', 34, undefined, {reserved: true}),
      q('assessment', 34, undefined, {assessment: true}), q('practical', 34, undefined, {inCase: true}),
      q('indirect', 34, undefined, {direct: false}), q('outside', 35), q('zero', 0), q('fractional', 12.5)];
    const plan = buildGoldDailyPlan({questions, activity: [e('valid', now + day), {...e('valid', now), sessionId: ''}], minutes: 20, now});
    expect(ids(plan)).toEqual(['valid']);
    expect(plan.answeredToday).toBe(0);
    expect(plan.topics.find(topic=>topic.topicNumber===34)).toMatchObject({availableFamilies:1,plannedQuestions:1});
    expect(plan.topics.reduce((sum, t) => sum + t.availableFamilies, 0)).toBe(1);
    assertBudget(plan);
  });
});

describe('GOLD daily boundaries in Europe/Madrid', () => {
  it('uses Madrid midnight rather than UTC midnight', () => {
    expect(goldStudyDay(Date.parse('2026-12-04T23:30:00Z'))).toEqual({
      dayKey: '2026-12-05', start: Date.parse('2026-12-04T23:00:00Z'), timeZone: 'Europe/Madrid',
    });
    expect(goldStudyDay(Date.parse('2026-07-04T22:30:00Z'))).toMatchObject({
      dayKey: '2026-07-05', start: Date.parse('2026-07-04T22:00:00Z'),
    });
  });

  it('handles the 23-hour spring day and 25-hour autumn day', () => {
    const spring = goldStudyDay(Date.parse('2026-03-29T12:00:00Z'));
    const afterSpring = goldStudyDay(Date.parse('2026-03-30T12:00:00Z'));
    expect(spring.start).toBe(Date.parse('2026-03-28T23:00:00Z'));
    expect(afterSpring.start - spring.start).toBe(23 * 60 * 60 * 1000);
    const autumn = goldStudyDay(Date.parse('2026-10-25T12:00:00Z'));
    const afterAutumn = goldStudyDay(Date.parse('2026-10-26T12:00:00Z'));
    expect(autumn.start).toBe(Date.parse('2026-10-24T22:00:00Z'));
    expect(afterAutumn.start - autumn.start).toBe(25 * 60 * 60 * 1000);
  });
});

describe('GOLD voluntary continuation beyond the daily goal',()=>{
  it.each([20,60])('keeps the %i-minute goal after 72 minutes and forty responses, with a new eligible block',minutes=>{
    const reviews=bank('done-review',8),repairs=bank('done-repair',21),advances=bank('done-advance',11),fresh=bank('fresh',36);
    const deferred=q('deferred'),future=q('future'),reserved=q('reserved',1,undefined,{reserved:true});
    const questions=[...reviews,...repairs,...advances,...fresh,deferred,future,reserved];
    const activity=[...reviews.map(x=>e(x.id,now-3*day)),...repairs.map(x=>e(x.id,now-3*day,false)),
      ...[...reviews,...repairs,...advances].map(x=>e(x.id,now-1000)),
      e(deferred.id,now-5*day,false),e(future.id,now-0.8*day)];
    const plan=buildGoldDailyPlan({questions,activity,minutes,now,allowAdditional:true,deferredFamilies:new Set([deferred.family])});
    expect(plan).toMatchObject({state:'ready',budgetMinutes:minutes,estimatedCompletedMinutes:72,answeredToday:40,remainingMinutes:0,additionalMode:true});
    expect(plan.plannedMinutes).toBeGreaterThan(0);
    expect(plan.plannedMinutes).toBeLessThanOrEqual(20);
    expect(ids(plan).every(id=>fresh.some(x=>x.id===id))).toBe(true);
    expect(buildGoldDailyPlan({questions,activity:structuredClone(activity),minutes,now,allowAdditional:true,deferredFamilies:new Set([deferred.family])})).toEqual(plan);
  });
  it('continues repeatedly after sixty minutes without changing the saved goal or repeating a family',()=>{
    const questions=bank('long-day',120),activity=questions.slice(0,36).map(x=>e(x.id,now-1000));
    const seen=new Set(activity.map(x=>x.questionId));let at=now;
    for(let i=0;i<8;i++){
      const plan=buildGoldDailyPlan({questions,activity,minutes:60,now:at,allowAdditional:true});
      expect(plan).toMatchObject({state:'ready',budgetMinutes:60,remainingMinutes:0,additionalMode:true});
      expect(plan.estimatedCompletedMinutes).toBe(seen.size*2);
      const block=plan.blocks[0];expect(block.questionIds.length).toBeGreaterThan(0);expect(block.questionIds.length).toBeLessThanOrEqual(5);
      for(const id of block.questionIds){expect(seen.has(id)).toBe(false);seen.add(id);activity.push(e(id,++at,true,'extra-'+i));}
    }
    expect(seen.size).toBeGreaterThan(60);
  });
  it('does not strand remaining eligible repairs behind a consumed daily quota',()=>{
    const done=bank('today',5),repairs=bank('repair',6),questions=[...done,...repairs];
    const activity=[...repairs.map(x=>e(x.id,now-3*day,false)),...done.map(x=>e(x.id,now-1000)),...repairs.slice(0,4).map(x=>e(x.id,now-1000,false))];
    const plan=buildGoldDailyPlan({questions,activity,minutes:20,now,allowAdditional:true});
    expect(plan).toMatchObject({budgetMinutes:20,estimatedCompletedMinutes:18,remainingMinutes:2,state:'ready',additionalMode:true});
    expect(new Set(ids(plan))).toEqual(new Set(repairs.slice(4).map(x=>x.id)));
  });
  it('never fills an extra block with already served, deferred, premature or reserved items',()=>{
    const served=bank('served',12),future=q('future'),deferred=q('deferred'),reserved=q('reserved',1,undefined,{reserved:true});
    const questions=[...served,future,deferred,reserved];
    const activity=[...served.map(x=>e(x.id,now-1000)),e(future.id,now-0.8*day),e(deferred.id,now-5*day,false)];
    const plan=buildGoldDailyPlan({questions,activity,minutes:20,now,allowAdditional:true,deferredFamilies:new Set([deferred.family])});
    expect(plan).toMatchObject({state:'complete',budgetMinutes:20,estimatedCompletedMinutes:24,remainingMinutes:0,additionalMode:false});
    expect(plan.blocks).toEqual([]);
  });
});
