import { useCallback, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type { PracticeSessionSummary } from '../../types';
import { formatSyllabusLabel } from '../../types';
import type { DashboardBundle } from '../../lib/quantiaApi';
import { useAppLocale } from '../../lib/locale';
import {
  buildEvolutionChartData,
  type EvolutionLens,
  type EvolutionWindowDays,
} from '../../lib/statsInsights';

export interface StatsEvolutionCardProps {
  curriculum: string;
  sessions: PracticeSessionSummary[];
  scopedDaily: NonNullable<DashboardBundle['statsTelemetry']>['scopedDaily'] | null;
  singleScope: boolean;
  lawCurriculum: boolean;
  lens: EvolutionLens;
  onChangeLens: (lens: EvolutionLens) => void;
}

export default function StatsEvolutionCard({
  curriculum,
  sessions,
  scopedDaily,
  singleScope,
  lawCurriculum,
  lens,
  onChangeLens,
}: StatsEvolutionCardProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = useCallback((es: string, eu: string) => (isBasque ? eu : es), [isBasque]);

  const [evolutionWindow, setEvolutionWindow] = useState<EvolutionWindowDays>(14);
  const [pinnedEvolutionDate, setPinnedEvolutionDate] = useState<string | null>(null);

  const effectiveEvolutionLens: EvolutionLens =
    (singleScope || lawCurriculum) && (lens === 'common' || lens === 'specific')
      ? 'all'
      : lens;

  const evolutionData = useMemo(
    () =>
      buildEvolutionChartData({
        sessions,
        scopedDaily,
        windowDays: evolutionWindow,
        lens: effectiveEvolutionLens,
        locale,
      }),
    [effectiveEvolutionLens, evolutionWindow, locale, scopedDaily, sessions],
  );

  const evolutionNarrative = useMemo(() => {
    const active = evolutionData.points.filter((point) => point.questions > 0);
    if (active.length === 0) {
      return t(
        'Aún no hay actividad suficiente en este filtro para trazar una evolución.',
        'Oraindik ez dago jarduera nahikorik iragazki honetan bilakaera marrazteko.',
      );
    }
    if (evolutionData.totalQuestions < 40 || evolutionData.activeDays < 3) {
      return t(
        'Ya hay primeros datos, pero con pocos días todavía para sacar conclusiones firmes. Sigue sumando.',
        'Lehen datuak badaude, baina oraindik egun gutxi ondorio sendoak ateratzeko. Jarraitu gehitzen.',
      );
    }
    if (evolutionData.deltaPp != null && evolutionData.deltaPp >= 4) {
      return t(
        `Subida clara de +${evolutionData.deltaPp} puntos respecto al tramo anterior. Estás consolidando el ritmo.`,
        `+${evolutionData.deltaPp} puntuko igoera argia aurreko tartearekin alderatuta. Erritmoa sendotzen ari zara.`,
      );
    }
    if (evolutionData.deltaPp != null && evolutionData.deltaPp <= -4) {
      return t(
        `Bajada de ${Math.abs(evolutionData.deltaPp)} puntos frente al tramo previo. Prueba una sesión corta de repaso por tema antes de mezclar.`,
        `Aurreko tartearekiko ${Math.abs(evolutionData.deltaPp)} puntuko jaitsiera. Saiatu nahastu aurretik gaikako saio labur batekin.`,
      );
    }
    return t(
      'Ritmo estable en este tramo. Alternar temas concretos con tandas mezcladas te ayudará a seguir subiendo.',
      'Erritmo egonkorra tarte honetan. Gai zehatzak eta saio nahastuak txandakatzeak igotzen lagunduko dizu.',
    );
  }, [evolutionData, t]);

  const activeEvolutionPoints = useMemo(
    () => evolutionData.points.filter((point) => point.questions > 0),
    [evolutionData.points],
  );

  const pinnedEvolutionPoint = useMemo(() => {
    if (pinnedEvolutionDate) {
      const exact = evolutionData.points.find((point) => point.iso === pinnedEvolutionDate);
      if (exact) return exact;
    }
    return activeEvolutionPoints[activeEvolutionPoints.length - 1] ?? null;
  }, [activeEvolutionPoints, evolutionData.points, pinnedEvolutionDate]);

  const renderEvolutionTooltip = (props: {
    active?: boolean;
    payload?: Array<{ payload?: unknown }>;
  }) => {
    const { active, payload } = props;
    const raw = payload?.[0]?.payload;
    if (!active || !raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (typeof row.longLabel !== 'string') return null;
    const q = Number(row.questions ?? 0);
    const c = Number(row.correct ?? 0);
    const acc = row.accuracy == null ? null : Number(row.accuracy);
    const ma = row.movingAvg == null ? null : Number(row.movingAvg);
    const modesText = typeof row.modesText === 'string' ? row.modesText : '';

    return (
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm text-xs">
        <div className="font-black text-slate-900">{row.longLabel}</div>
        {q === 0 ? (
          <div className="mt-1 font-bold text-slate-500">
            {t('Sin actividad', 'Jarduerarik gabe')}
          </div>
        ) : (
          <div className="mt-2 space-y-1">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">{t('Acierto', 'Doitasuna')}:</span>
              <strong className="text-slate-900">{acc ?? 0}%</strong>
            </div>
            {ma != null ? (
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">{t('Media móvil 7d', '7 eguneko batez bestekoa')}:</span>
                <strong className="text-sky-600">{ma}%</strong>
              </div>
            ) : null}
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">{t('Preguntas', 'Galderak')}:</span>
              <strong className="text-slate-900">
                {c}/{q}
              </strong>
            </div>
            {modesText ? (
              <div className="pt-1 border-t border-slate-100 font-bold text-indigo-600">
                {modesText}
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="q-panel q-card-pad space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              {t('Evolución de acierto y volumen', 'Doitasunaren eta bolumenaren bilakaera')}
            </h2>
            {evolutionData.deltaPp != null ? (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black ${
                  evolutionData.deltaPp >= 0
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {evolutionData.deltaPp >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {evolutionData.deltaPp >= 0 ? `+${evolutionData.deltaPp}` : evolutionData.deltaPp}{' '}
                {t('pts vs tramo anterior', 'pts aurreko tartearekin')}
              </span>
            ) : null}
          </div>
          <p className="text-xs font-medium text-slate-600">
            {t(
              'Barras = preguntas · Índigo = acierto · Azul discontinuo = media móvil de 7 días · Verde = referencia de entrenamiento (70%)',
              'Barrak = galderak · Indigoa = doitasuna · Urdin etena = 7 eguneko batezbesteko mugikorra · Berdea = entrenamendu-erreferentzia (%70)',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('Filtrar evolución por ámbito', 'Bilakaera esparruka iragazi')}
            className="flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1"
          >
            {(
              [
                { id: 'all', label: t('Global', 'Orokorra') },
                ...(!singleScope && !lawCurriculum
                  ? [
                      {
                        id: 'common' as const,
                        label: formatSyllabusLabel('common', locale, { curriculum, variant: 'compact' }),
                      },
                      {
                        id: 'specific' as const,
                        label: formatSyllabusLabel('specific', locale, { curriculum, variant: 'compact' }),
                      },
                    ]
                  : []),
                { id: 'mixed', label: t('Mezcla / Largo', 'Nahastua / Luzea') },
              ] as Array<{ id: EvolutionLens; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeLens(item.id);
                  setPinnedEvolutionDate(null);
                }}
                aria-pressed={effectiveEvolutionLens === item.id}
                className={`q-choice min-h-[44px] px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  effectiveEvolutionLens === item.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label={t('Ventana temporal', 'Denbora tartea')}
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1"
          >
            {([7, 14, 30] as EvolutionWindowDays[]).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setEvolutionWindow(days);
                  setPinnedEvolutionDate(null);
                }}
                aria-pressed={evolutionWindow === days}
                className={`q-choice min-h-[44px] px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700 ${
                  evolutionWindow === days
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-[220px] sm:h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={evolutionData.points}
            onClick={(state) => {
              const payload = (
                state as { activePayload?: Array<{ payload?: { iso?: string } }> } | null
              )?.activePayload?.[0]?.payload;
              if (payload?.iso) setPinnedEvolutionDate(payload.iso);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
              minTickGap={18}
            />
            <YAxis
              yAxisId="acc"
              domain={[0, 100]}
              unit="%"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
              width={44}
            />
            <YAxis yAxisId="vol" orientation="right" hide domain={[0, 'dataMax * 2']} />
            <ReferenceLine yAxisId="acc" y={70} stroke="#10b981" strokeDasharray="4 4" />
            <Tooltip content={renderEvolutionTooltip} />
            <Bar
              yAxisId="vol"
              dataKey="questions"
              isAnimationActive={false}
              fill="#4f46e5"
              fillOpacity={0.14}
              radius={[6, 6, 0, 0]}
              maxBarSize={evolutionWindow === 30 ? 8 : evolutionWindow === 14 ? 14 : 22}
            />
            <Line
              yAxisId="acc"
              type="monotone"
              dataKey="movingAvg"
              isAnimationActive={false}
              connectNulls
              stroke="#0ea5e9"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
            />
            <Line
              yAxisId="acc"
              type="monotone"
              dataKey="accuracy"
              isAnimationActive={false}
              connectNulls={false}
              stroke="#4f46e5"
              strokeWidth={3}
              dot={{ r: 4, fill: '#ffffff', stroke: '#4f46e5', strokeWidth: 2.5 }}
              activeDot={{ r: 6, fill: '#4f46e5', stroke: '#ffffff', strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Touch & keyboard tap-to-pin day inspector */}
      {pinnedEvolutionPoint ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-black text-slate-900">{pinnedEvolutionPoint.longLabel}</span>
            <span className="font-bold text-slate-700 tabular-nums">
              {t('Acierto', 'Doitasuna')}:{' '}
              <strong className="text-indigo-700">
                {pinnedEvolutionPoint.accuracy == null ? '—' : `${pinnedEvolutionPoint.accuracy}%`}
              </strong>
            </span>
            <span className="font-bold text-slate-700 tabular-nums">
              {t('Preguntas', 'Galderak')}:{' '}
              <strong className="text-slate-900">
                {pinnedEvolutionPoint.correct}/{pinnedEvolutionPoint.questions}
              </strong>
            </span>
            {pinnedEvolutionPoint.modesText ? (
              <span className="font-bold text-indigo-700">{pinnedEvolutionPoint.modesText}</span>
            ) : null}
          </div>
          {activeEvolutionPoints.length > 1 ? (
            <label className="inline-flex items-center gap-2 font-bold text-slate-600">
              <span>{t('Día:', 'Eguna:')}</span>
              <select
                aria-label={t('Inspeccionar día de la gráfica', 'Grafikako eguna ikuskatu')}
                value={pinnedEvolutionPoint.iso}
                onChange={(event) => setPinnedEvolutionDate(event.target.value)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {activeEvolutionPoints.map((pt) => (
                  <option key={pt.iso} value={pt.iso}>
                    {pt.label} ({pt.questions} {t('preg.', 'gal.')})
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-3.5 text-sm font-bold text-slate-700 leading-relaxed">
        {evolutionNarrative}
      </div>
    </div>
  );
}
