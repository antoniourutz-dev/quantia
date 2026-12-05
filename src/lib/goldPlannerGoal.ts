import {DAILY_DURATION_OPTIONS, type DailyDuration} from './dailyDuration';

const key = (userId: string) => 'kuantia.gold-planner.goal.v1:' + userId;
/** Local preference only. Learning evidence and active journeys stay server-owned. */
export function readGoldPlannerGoal(userId: string, fallback: DailyDuration): DailyDuration {
  try {
    const value = Number(localStorage.getItem(key(userId)));
    return DAILY_DURATION_OPTIONS.includes(value as DailyDuration) ? value as DailyDuration : fallback;
  } catch { return fallback; }
}
export function saveGoldPlannerGoal(userId: string, minutes: DailyDuration): boolean {
  if (!userId || !DAILY_DURATION_OPTIONS.includes(minutes)) return false;
  try { localStorage.setItem(key(userId), String(minutes)); return true; }
  catch { return false; }
}
