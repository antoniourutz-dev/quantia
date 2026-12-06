// Narrow application protocol. The browser never supplies a prompt, key or source.
const uuid = (x: unknown): x is string =>
  typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const bankId = (x: unknown): x is string => typeof x === 'string' && /^[1-9]\d{0,14}$/.test(x);
export type ReviewPhase = 'transfer' | 'retention';
export type TutorAction =
  | { action:'probe'|'teach'; sessionId:string; questionId:string }
  | { action:'begin'; cycleId:string }
  | { action:'due' }
  | { action:'availability' }
  | { action:'answer'; cycleId:string; phase:ReviewPhase; selected:'a'|'b'|'c'|'d' };
export function parseTutorAction(value: unknown): TutorAction | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const r=value as Record<string,unknown>, n=Object.keys(r).length;
  if ((r.action==='probe'||r.action==='teach') && n===3 && uuid(r.sessionId) && bankId(r.questionId))
    return {action:r.action,sessionId:r.sessionId,questionId:r.questionId};
  if ((r.action==='due'||r.action==='availability') && n===1) return {action:r.action};
  if (r.action==='begin' && n===2 && uuid(r.cycleId)) return {action:'begin',cycleId:r.cycleId};
  if (r.action==='answer' && n===4 && uuid(r.cycleId) && (r.phase==='transfer'||r.phase==='retention') &&
    (r.selected==='a'||r.selected==='b'||r.selected==='c'||r.selected==='d'))
    return {action:'answer',cycleId:r.cycleId,phase:r.phase,selected:r.selected};
  return null;
}
