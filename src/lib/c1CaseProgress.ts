// Pure aggregation of scored test answers. Never infer completion from
// different sessions, a solution read, or an unanswered view.
export type ScoredActivity = { sessionId: string; questionId: string; answeredAt: string; isCorrect: boolean };
export type CaseProgressInput = { id: string; title: string; caseNumber: number; questionIds: string[] };
export type CaseProgress = { id: string; title: string; caseNumber: number; questionCount: number; answeredQuestions: number; completeAttempts: number; latestCompleteScore: number | null; lastAnsweredAt: number | null; reason: string };
const DAY = 24 * 60 * 60 * 1000;
export function summarizeC1Cases(cases: CaseProgressInput[], activity: ScoredActivity[], now = Date.now()): CaseProgress[] {
  const ranked = cases.filter(c => c.questionIds.length > 0).map(c => {
    const ids = new Set(c.questionIds);
    const bySession = new Map<string, Map<string, ScoredActivity>>();
    const seen = new Set<string>();
    let lastAnsweredAt: number | null = null;
    for (const a of activity) {
      const ts = Date.parse(a.answeredAt);
      if (!ids.has(a.questionId) || !a.sessionId || !Number.isFinite(ts) || ts > now) continue;
      seen.add(a.questionId);
      lastAnsweredAt = Math.max(lastAnsweredAt ?? 0, ts);
      const session = bySession.get(a.sessionId) ?? new Map<string, ScoredActivity>();
      const old = session.get(a.questionId);
      if (!old || ts >= Date.parse(old.answeredAt)) session.set(a.questionId, a);
      bySession.set(a.sessionId, session);
    }
    const complete = [...bySession.values()].filter(s => s.size === ids.size).map(s => ({
      at: Math.max(...[...s.values()].map(a => Date.parse(a.answeredAt))),
      score: [...s.values()].filter(a => a.isCorrect).length / ids.size,
    })).sort((a,b) => b.at-a.at);
    const latest = complete[0]?.score ?? null;
    const age = lastAnsweredAt === null ? Infinity : now - lastAnsweredAt;
    const weak = latest !== null && latest < 0.8;
    const priority = weak && age >= DAY ? 0 : !seen.size ? 1 : latest === null && age >= DAY ? 2 : latest !== null && age >= 7*DAY ? 3 : latest === null ? 4 : weak ? 5 : 6;
    const reason = !seen.size ? 'Sin respuestas registradas' : latest === null ? 'Pendiente de resolución completa' : weak ? 'Reforzar errores' : 'Repasar y consolidar';
    return {id:c.id,title:c.title,caseNumber:c.caseNumber,questionCount:ids.size,answeredQuestions:seen.size,completeAttempts:complete.length,latestCompleteScore:latest,lastAnsweredAt,reason,priority};
  });
  return ranked.sort((a,b)=>a.priority-b.priority || (a.latestCompleteScore??0)-(b.latestCompleteScore??0) || (a.lastAnsweredAt??0)-(b.lastAnsweredAt??0) || a.caseNumber-b.caseNumber).map(row => { const result: CaseProgress = {id:row.id,title:row.title,caseNumber:row.caseNumber,questionCount:row.questionCount,answeredQuestions:row.answeredQuestions,completeAttempts:row.completeAttempts,latestCompleteScore:row.latestCompleteScore,lastAnsweredAt:row.lastAnsweredAt,reason:row.reason}; return result; });
}
export function summarizeC1Theory(ids: string[], activity: ScoredActivity[]) {
  const valid = new Set(ids);
  const latest = new Map<string, ScoredActivity>();
  for (const a of activity) {
    if (!valid.has(a.questionId) || !Number.isFinite(Date.parse(a.answeredAt))) continue;
    const old = latest.get(a.questionId);
    if (!old || Date.parse(a.answeredAt) >= Date.parse(old.answeredAt)) latest.set(a.questionId,a);
  }
  return {total:valid.size,answered:latest.size,latestCorrect:[...latest.values()].filter(a=>a.isCorrect).length};
}
