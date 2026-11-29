import type { AppLocale } from './locale';

export type ExamHorizon = 'undated' | 'past' | 'foundation' | 'build' | 'sprint' | 'final-week' | 'last-day';
export type DailyExamStrategy = {
  horizon: ExamHorizon;
  daysRemaining: number | null;
  reviewShare: number;
  title: string;
  description: string;
};

// Compare civil dates, not elapsed 24-hour intervals (DST and time of day are irrelevant).
export function examCalendarDays(date: string | null | undefined, today = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date?.trim() ?? '');
  if (!match || !Number.isFinite(today.getTime())) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 1900 || year > 9999) return null;
  const exam = new Date(Date.UTC(year, month - 1, day));
  if (exam.getUTCFullYear() !== year || exam.getUTCMonth() !== month - 1 || exam.getUTCDate() !== day) return null;
  return Math.round((exam.getTime() - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
}

/** Daily allocation heuristic, not an estimate of the probability of passing. */
export function buildDailyExamStrategy(
  examDate: string | null | undefined,
  coverageRate: number | null | undefined,
  locale: AppLocale = 'es',
  today = new Date(),
): DailyExamStrategy {
  const days = examCalendarDays(examDate, today);
  const coverage = typeof coverageRate === 'number' && Number.isFinite(coverageRate) && coverageRate >= 0 && coverageRate <= 1
    ? coverageRate : null;
  const low = coverage !== null && coverage < 0.5;
  const high = coverage !== null && coverage >= 0.8;
  const t = (es: string, eu: string) => locale === 'eu' ? eu : es;
  if (days === null) return {
    horizon: 'undated', daysRemaining: null, reviewShare: 0.65,
    title: t('Preparación sin fecha fijada', 'Datarik gabeko prestaketa'),
    description: t('Indica la fecha del examen para adaptar las prioridades al tiempo disponible.', 'Adierazi azterketaren data lehentasunak dagoen denborara egokitzeko.'),
  };
  if (days < 0) return {
    horizon: 'past', daysRemaining: days, reviewShare: 0.65,
    title: t('Revisa tu fecha de examen', 'Berrikusi azterketaren data'),
    description: t('La fecha guardada ya ha pasado. Puedes seguir practicando o actualizar tu objetivo.', 'Gordetako data igaro da. Praktikatzen jarrai dezakezu edo helburua eguneratu.'),
  };
  if (days <= 1) return {
    horizon: 'last-day', daysRemaining: days, reviewShare: low ? 0.55 : high ? 0.8 : 0.65,
    title: t('Último repaso', 'Azken errepasoa'),
    description: low
      ? t('Queda poco tiempo: combina lo ya trabajado con las materias prioritarias. No intentes abarcar todo el banco.', 'Denbora gutxi dago: uztartu landutakoa eta lehentasunezko gaiak. Ez saiatu galdera guztiak lantzen.')
      : t('Prioriza recuperar lo aprendido y corregir errores; conserva tiempo para descansar.', 'Lehenetsi ikasitakoa berreskuratzea eta akatsak zuzentzea; utzi denbora atseden hartzeko.'),
  };
  if (days <= 7) return {
    horizon: 'final-week', daysRemaining: days, reviewShare: low ? 0.35 : high ? 0.65 : 0.5,
    title: t('Recta final', 'Azken txanpa'),
    description: low
      ? t('Con poco banco trabajado, damos más espacio a materias prioritarias sin abandonar el repaso.', 'Galdera gutxi landuta, lehentasunezko gaiei leku handiagoa ematen diegu, errepasoa baztertu gabe.')
      : t('Equilibra la recuperación de conocimientos y el refuerzo de materias prioritarias.', 'Orekatu ezagutzak berreskuratzea eta lehentasunezko gaiak sendotzea.'),
  };
  if (days <= 21) return {
    horizon: 'sprint', daysRemaining: days, reviewShare: low ? 0.45 : high ? 0.65 : 0.55,
    title: t('Preparación intensiva', 'Prestaketa trinkoa'),
    description: t('Concentra el esfuerzo en las materias con margen de mejora y conserva el repaso necesario.', 'Bideratu ahalegina hobetzeko aukera duten gaietara, beharrezko errepasoa mantenduz.'),
  };
  if (days <= 60) return {
    horizon: 'build', daysRemaining: days, reviewShare: low ? 0.5 : 0.65,
    title: t('Construir y consolidar', 'Eraiki eta sendotu'),
    description: t('Avanza por el temario mientras afianzas lo ya estudiado.', 'Egin aurrera gai-zerrendan, ikasitakoa sendotzen duzun bitartean.'),
  };
  return {
    horizon: 'foundation', daysRemaining: days, reviewShare: low ? 0.5 : 0.65,
    title: t('Preparación de fondo', 'Epe luzeko prestaketa'),
    description: t('Construye una base amplia a ritmo sostenible, con repasos distribuidos.', 'Eraiki oinarri zabala erritmo jasangarrian, errepasoak tartekatuz.'),
  };
}
