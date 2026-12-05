// GOLD daily planning uses one explicit study day across browsers and devices.
export const GOLD_STUDY_TIME_ZONE = 'Europe/Madrid';
const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: GOLD_STUDY_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const parts = (at: number) => Object.fromEntries(formatter.formatToParts(at).map(p => [p.type, p.value]));

export function goldStudyDay(now: number): {dayKey: string; start: number; timeZone: string} {
  if (!Number.isFinite(now)) throw Error('Fecha de estudio no válida.');
  const p = parts(now);
  const midnight = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
  let start = midnight;
  // Resolve the offset at midnight itself, including daylight-saving changes.
  for (let i = 0; i < 3; i++) {
    const z = parts(start);
    const local = Date.UTC(Number(z.year), Number(z.month) - 1, Number(z.day), Number(z.hour), Number(z.minute), Number(z.second));
    start = midnight - (local - start);
  }
  return {dayKey: `${p.year}-${p.month}-${p.day}`, start, timeZone: GOLD_STUDY_TIME_ZONE};
}
