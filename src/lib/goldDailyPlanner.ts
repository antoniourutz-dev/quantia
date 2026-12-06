import type {ScoredActivity} from './c1CaseProgress';
import {buildGoldKnowledgeProfile} from './goldKnowledgeProfile';
import {buildGoldStudyPriority, type PriorityCandidate, type PriorityQuestion} from './goldStudyPriority';
import {goldStudyDay} from './goldStudyDay';
import {GOLD_TOPIC_NUMBERS, isGoldTopicNumber} from './goldCurriculum';
import type {GoldLearningRoute} from './goldCoachPlan';

export type GoldPlannerLane = 'review' | 'repair' | 'advance';
export type GoldPlannerQuestion = PriorityQuestion & {topicNumber: number};
export type GoldPlannerTeaching = {family: string; questionId: string; questionIds: string[]};
export type GoldDailyBlock = {
  id: string; kind: GoldPlannerLane; mode: 'practice' | 'study';
  estimatedMinutes: number; reservedMinutes: number; questionIds: string[];
  topicNumbers: number[]; reason: string;
};
export type GoldDailyPlan = {
  dayKey: string; timeZone: string; budgetMinutes: number; estimatedCompletedMinutes: number;
  remainingMinutes: number; plannedMinutes: number; unallocatedMinutes: number; answeredToday: number;
  state: 'ready' | 'complete' | 'waiting' | 'empty';
  lanes: Array<{kind: GoldPlannerLane; label: string; allocatedMinutes: number; completedMinutes: number; plannedMinutes: number; questionCount: number; reason: string}>;
  blocks: GoldDailyBlock[];
  topics: Array<{topicNumber: number; availableFamilies: number; seenFamilies: number; answeredToday: number; lastPracticedAt: number | null; plannedQuestions: number}>;
  nextBlockId: string | null; deferredFamilies: number; dueRemaining: number; nextReviewAt: number | null;
  advanceReservedMinutes: number; repairCapMinutes: number; signature: string;
  /** Optional rolling workload window, never a new daily goal. */
  additionalMode?: boolean;
  learningRoute?:GoldLearningRoute;
};

// Pilot planning estimates, not measured study time or calibrated learning rates.
export const GOLD_PLANNER_MINUTES: Record<GoldPlannerLane, number> = {review: 1, repair: 2, advance: 2};
const laneOrder: GoldPlannerLane[] = ['review', 'repair', 'advance'];
const label = {review: 'Repasar', repair: 'Corregir dificultades', advance: 'Avanzar'};
const reason = {
  review: 'Recuperar conocimientos cuya revisión ya corresponde, empezando por los más atrasados.',
  repair: 'Trabajar dificultades observadas con comprobación y apoyo del apartado correspondiente.',
  advance: 'Evaluar conocimientos nuevos y dar paso a los temas menos trabajados.',
};
const laneOf = (state: string): GoldPlannerLane => state === 'unseen' ? 'advance' : state === 'reinforce' ? 'repair' : 'review';
const record = (): Record<GoldPlannerLane, number> => ({review: 0, repair: 0, advance: 0});

export function buildGoldDailyPlan({questions, activity, minutes, now, deferredFamilies = new Set(), teaching, allowAdditional = false}: {
  questions: readonly GoldPlannerQuestion[]; activity: readonly ScoredActivity[]; minutes: number; now: number;
  deferredFamilies?: ReadonlySet<string>; teaching?: GoldPlannerTeaching | null; allowAdditional?: boolean;
}): GoldDailyPlan {
  if (!Number.isFinite(minutes) || !Number.isFinite(now)) throw Error('Plan diario no válido.');
  const budget = Math.max(5, Math.min(60, Math.round(minutes)));
  const day = goldStudyDay(now);
  const pool = [...new Map(questions.filter(q => q.id && q.family && q.direct && !q.reserved && !q.inCase && !q.assessment &&
    isGoldTopicNumber(q.topicNumber)).map(q => [q.id, q])).values()];
  const byId = new Map(pool.map(q => [q.id, q]));
  // An event retry is not more work. Distinct sessions remain distinct attempts.
  const events = new Map<string, ScoredActivity>();
  const priorEvents: ScoredActivity[] = [];
  for (const e of activity) {
    const at = Date.parse(e.answeredAt);
    if (!byId.has(e.questionId) || !e.sessionId || typeof e.isCorrect !== 'boolean' || !Number.isFinite(at) || at > now) continue;
    if (at < day.start) priorEvents.push(e);
    const key = JSON.stringify([e.sessionId, e.questionId]);
    const old = events.get(key), oldAt = old ? Date.parse(old.answeredAt) : -Infinity;
    if (!old || at > oldAt || (at === oldAt && !e.isCorrect)) events.set(key, e);
  }
  const valid = [...events.values()];
  const today = valid.filter(e => Date.parse(e.answeredAt) >= day.start);
  // Fix each family's accounting category from evidence before today's work.
  // Completing a new question must not turn its own cost into a review cost.
  // Keep the earlier observation if one session was resumed on another day.
  const prior = buildGoldKnowledgeProfile(pool, priorEvents, now);
  const familyLane = new Map(prior.map(f => [f.family, laneOf(f.state)]));
  const completed = record();
  for (const e of today) {
    const kind = familyLane.get(byId.get(e.questionId)!.family)!;
    completed[kind] += GOLD_PLANNER_MINUTES[kind];
  }
  const estimatedCompletedMinutes = laneOrder.reduce((n, k) => n + completed[k], 0);
  const remainingMinutes = Math.max(0, budget - estimatedCompletedMinutes);
  const profile = buildGoldKnowledgeProfile(pool, valid, now);
  const available = pool.filter(q => !deferredFamilies.has(q.family));
  const candidates = buildGoldStudyPriority(available, valid, pool.length, now);
  const candidateFamilies = new Set(candidates.map(c => c.family));
  const todayFamilies = new Set(today.map(e => byId.get(e.questionId)!.family));
  const groups: Record<GoldPlannerLane, PriorityCandidate[]> = {review: [], repair: [], advance: []};
  for (const c of candidates) groups[familyLane.get(c.family)!].push(c);

  const topics = GOLD_TOPIC_NUMBERS.map(topicNumber => {
    const families = new Set(pool.filter(q => q.topicNumber === topicNumber).map(q => q.family));
    const observed = profile.filter(f => families.has(f.family) && f.state !== 'unseen');
    const history = valid.filter(e => byId.get(e.questionId)!.topicNumber === topicNumber);
    return {topicNumber, availableFamilies: families.size, seenFamilies: observed.length,
      answeredToday: today.filter(e => byId.get(e.questionId)!.topicNumber === topicNumber).length,
      lastPracticedAt: history.length ? Math.max(...history.map(e => Date.parse(e.answeredAt))) : null, plannedQuestions: 0};
  });
  // A focused journey may require two rounds. Admit it only when its whole
  // server-sized section fits, and never pull deferred/not-yet-due families in.
  const teachingIds = teaching ? [...new Set(teaching.questionIds)] : [];
  const canTeach = !!teaching && candidateFamilies.has(teaching.family) && familyLane.get(teaching.family) === 'repair' &&
    teachingIds.length > 0 && teachingIds.length <= 5 && teachingIds.includes(teaching.questionId) &&
    teachingIds.every(id => {
      const q = byId.get(id);
      return !!q && candidateFamilies.has(q.family) && familyLane.get(q.family) === 'repair' &&
        !todayFamilies.has(q.family) && !deferredFamilies.has(q.family);
    });
  const teachingReserve = canTeach ? teachingIds.length * GOLD_PLANNER_MINUTES.repair * 2 : 0;
  const capacity = record();
  for (const k of laneOrder) capacity[k] = groups[k].length * GOLD_PLANNER_MINUTES[k];
  const normalOtherWork = capacity.review > 0 || capacity.advance > 0 || completed.review > 0 || completed.advance > 0;
  const normalRepairCap = normalOtherWork ? Math.floor(budget * 0.4) : budget;
  const normalRepairRemaining = Math.max(0, normalRepairCap - completed.repair);
  const normalCanAllocate = laneOrder.some(k => remainingMinutes >= GOLD_PLANNER_MINUTES[k] &&
    (k === 'repair' ? Math.min(capacity[k], normalRepairRemaining) : capacity[k]) >= GOLD_PLANNER_MINUTES[k]);
  // Daily completion is a milestone, not an access limit. If the daily
  // window cannot assign any valid task, use a fresh bounded rolling window.
  // Never inflate the saved goal or zero today's completed work. Each request
  // still plans from synchronized evidence and the same eligible candidates.
  const additionalMode = allowAdditional && !normalCanAllocate && laneOrder.some(k => capacity[k] > 0);
  const planningBudget = additionalMode ? 20 : budget;
  const accounted = additionalMode ? record() : completed;
  const otherWork = capacity.review > 0 || capacity.advance > 0 || accounted.review > 0 || accounted.advance > 0;
  const repairCapMinutes = otherWork ? Math.floor(planningBudget * 0.4) : planningBudget;
  const repairRemaining = Math.max(0, repairCapMinutes - accounted.repair);
  capacity.repair = Math.min(capacity.repair, repairRemaining);
  const allocation = record();
  let free = additionalMode ? planningBudget : remainingMinutes;
  // Round the protected advance quota up to an executable whole question.
  const advanceTarget = Math.ceil(Math.ceil(planningBudget * 0.3) / GOLD_PLANNER_MINUTES.advance) * GOLD_PLANNER_MINUTES.advance;
  const advanceReservedMinutes = Math.min(capacity.advance,
    Math.max(0, advanceTarget - accounted.advance), Math.floor(free / 2) * 2);
  allocation.advance = advanceReservedMinutes; free -= advanceReservedMinutes;
  let includeTeaching = false;
  if (canTeach && teachingReserve <= repairRemaining && teachingReserve <= free) {
    includeTeaching = true;
    const sectionFamilies = new Set(teachingIds.map(id => byId.get(id)!.family));
    capacity.repair = Math.min(repairRemaining, teachingReserve +
      groups.repair.filter(c => !sectionFamilies.has(c.family)).length * GOLD_PLANNER_MINUTES.repair);
    allocation.repair = teachingReserve; free -= teachingReserve;
  }
  const weight = {review: 0.35, repair: 0.35, advance: 0.3};
  while (free > 0) {
    const kind = laneOrder.filter(k => allocation[k] + GOLD_PLANNER_MINUTES[k] <= capacity[k] && GOLD_PLANNER_MINUTES[k] <= free)
      .sort((a, b) => (accounted[a] + allocation[a]) / weight[a] - (accounted[b] + allocation[b]) / weight[b])[0];
    if (!kind) break;
    allocation[kind] += GOLD_PLANNER_MINUTES[kind]; free -= GOLD_PLANNER_MINUTES[kind];
  }

  const selected: Record<GoldPlannerLane, GoldDailyBlock[]> = {review: [], repair: [], advance: []};
  const selectedFamilies = new Set<string>();
  const topicPlanned = new Map<number, number>();
  const add = (kind: GoldPlannerLane, ids: string[], mode: 'practice' | 'study', reserve: number) => {
    if (!ids.length) return;
    const topicNumbers = [...new Set(ids.map(id => byId.get(id)!.topicNumber))].sort((a, b) => a - b);
    for (const id of ids) {
      const q = byId.get(id)!;
      selectedFamilies.add(q.family);
      topicPlanned.set(q.topicNumber, (topicPlanned.get(q.topicNumber) ?? 0) + 1);
    }
    selected[kind].push({id: `${kind}-${selected[kind].length + 1}`, kind, mode,
      estimatedMinutes: ids.length * GOLD_PLANNER_MINUTES[kind], reservedMinutes: reserve,
      questionIds: ids, topicNumbers, reason: reason[kind]});
  };
  if (includeTeaching) {
    add('repair', teachingIds, 'study', teachingReserve);
    allocation.repair -= teachingReserve;
  }
  for (const kind of laneOrder) {
    const selectedIds: string[] = [];
    let quota = allocation[kind];
    while (quota >= GOLD_PLANNER_MINUTES[kind]) {
      const options = groups[kind].filter(c => !selectedFamilies.has(c.family));
      if (kind === 'advance') options.sort((a, b) => {
        const qa = byId.get(a.questionId)!, qb = byId.get(b.questionId)!;
        const ta = topics[qa.topicNumber - 1], tb = topics[qb.topicNumber - 1];
        const pa = topicPlanned.get(qa.topicNumber) ?? 0, pb = topicPlanned.get(qb.topicNumber) ?? 0;
        return pa - pb || Number(ta.answeredToday > 0) - Number(tb.answeredToday > 0) ||
          (ta.lastPracticedAt ?? -Infinity) - (tb.lastPracticedAt ?? -Infinity) ||
          ta.seenFamilies / Math.max(1, ta.availableFamilies) - tb.seenFamilies / Math.max(1, tb.availableFamilies) ||
          qa.topicNumber - qb.topicNumber || a.family.localeCompare(b.family);
      });
      else options.sort((a, b) => (a.reviewDueAt ?? Infinity) - (b.reviewDueAt ?? Infinity) ||
        (b.failureStreak ?? 0) - (a.failureStreak ?? 0) || a.family.localeCompare(b.family));
      const c = options[0];
      if (!c) break;
      selectedIds.push(c.questionId); selectedFamilies.add(c.family);
      const topic = byId.get(c.questionId)!.topicNumber;
      topicPlanned.set(topic, (topicPlanned.get(topic) ?? 0) + 1);
      quota -= GOLD_PLANNER_MINUTES[kind];
    }
    // Chunking makes room for another lane before a large backlog consumes the session.
    for (let i = 0; i < selectedIds.length; i += 5) {
      const ids = selectedIds.slice(i, i + 5);
      // Already accounted above; add only records the final block here.
      for (const id of ids) {const t = byId.get(id)!.topicNumber; topicPlanned.set(t, topicPlanned.get(t)! - 1);}
      add(kind, ids, 'practice', ids.length * GOLD_PLANNER_MINUTES[kind]);
    }
  }
  const blocks: GoldDailyBlock[] = [];
  const lastToday = [...today].sort((a, b) => Date.parse(b.answeredAt) - Date.parse(a.answeredAt) ||
    a.sessionId.localeCompare(b.sessionId) || a.questionId.localeCompare(b.questionId))[0];
  const lastLane = lastToday ? familyLane.get(byId.get(lastToday.questionId)!.family)! : null;
  const offset = lastLane ? (laneOrder.indexOf(lastLane) + 1) % laneOrder.length : 0;
  const sequence = [...laneOrder.slice(offset), ...laneOrder.slice(0, offset)];
  const count = Math.max(...laneOrder.map(k => selected[k].length));
  for (let i = 0; i < count; i++) for (const k of sequence) if (selected[k][i]) blocks.push(selected[k][i]);
  const plannedMinutes = blocks.reduce((n, b) => n + b.reservedMinutes, 0);
  for (const t of topics) t.plannedQuestions = topicPlanned.get(t.topicNumber) ?? 0;
  const chosenDue = new Set(blocks.flatMap(b => b.questionIds).map(id => byId.get(id)!.family));
  const dueRemaining = profile.filter(f => f.reviewDue && !deferredFamilies.has(f.family) && !chosenDue.has(f.family)).length;
  const future = profile.filter(f => !deferredFamilies.has(f.family) && f.suggestedReviewAt !== null && f.suggestedReviewAt > now);
  const state = !pool.length ? 'empty' : blocks.length ? 'ready' : remainingMinutes === 0 ? 'complete' : 'waiting';
  const signature = JSON.stringify([day.dayKey, budget, estimatedCompletedMinutes, additionalMode,
    blocks.map(b => [b.kind, b.mode, b.questionIds, b.reservedMinutes])]);
  return {dayKey: day.dayKey, timeZone: day.timeZone, budgetMinutes: budget, estimatedCompletedMinutes,
    remainingMinutes, plannedMinutes, unallocatedMinutes: Math.max(0, remainingMinutes - plannedMinutes), answeredToday: today.length,
    state, blocks, topics, nextBlockId: blocks[0]?.id ?? null,
    lanes: laneOrder.map(kind => ({kind, label: label[kind], completedMinutes: completed[kind],
      allocatedMinutes: completed[kind] + selected[kind].reduce((n, b) => n + b.reservedMinutes, 0),
      plannedMinutes: selected[kind].reduce((n, b) => n + b.reservedMinutes, 0),
      questionCount: selected[kind].reduce((n, b) => n + b.questionIds.length, 0), reason: reason[kind]})),
    deferredFamilies: deferredFamilies.size, dueRemaining,
    nextReviewAt: future.length ? Math.min(...future.map(f => f.suggestedReviewAt!)) : null,
    advanceReservedMinutes, repairCapMinutes, signature, additionalMode};
}
