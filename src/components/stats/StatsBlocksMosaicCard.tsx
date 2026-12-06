import { useCallback, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Grid } from 'lucide-react';
import type { SyllabusType } from '../../types';
import type { DashboardBundle } from '../../lib/quantiaApi';
import { useAppLocale } from '../../lib/locale';
import {
  rankQuestionPerformance,
  type QuestionRankingSort,
} from '../../lib/questionBlockStats';

export interface StatsBlocksMosaicCardProps {
  questionBlocks: NonNullable<DashboardBundle['questionBlocks']>;
  singleScope: boolean;
  lawCurriculum: boolean;
  onPracticeBlock?: (start: number, end: number, scope: SyllabusType) => void;
}

export default function StatsBlocksMosaicCard({
  questionBlocks,
  singleScope,
  lawCurriculum,
  onPracticeBlock,
}: StatsBlocksMosaicCardProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const t = useCallback((es: string, eu: string) => (isBasque ? eu : es), [isBasque]);

  const [blocksExpanded, setBlocksExpanded] = useState(false);
  const [blockScope, setBlockScope] = useState<'common' | 'specific'>('common');
  const [selectedBlockKey, setSelectedBlockKey] = useState<string | null>(null);
  const [questionStatsView, setQuestionStatsView] = useState<'blocks' | 'ranking'>('blocks');
  const [questionRankingSort, setQuestionRankingSort] = useState<QuestionRankingSort>('most_viewed');

  const availableBlockScopes = useMemo(() => {
    const set = new Set<SyllabusType>();
    for (const block of questionBlocks) set.add(block.scope);
    return Array.from(set);
  }, [questionBlocks]);

  const effectiveBlockScope: SyllabusType =
    availableBlockScopes.length === 0
      ? blockScope
      : availableBlockScopes.includes(blockScope)
        ? blockScope
        : availableBlockScopes[0];

  const unified = singleScope || lawCurriculum;
  const visibleQuestionBlocks = useMemo(
    () => unified ? questionBlocks : questionBlocks.filter((block) => block.scope === effectiveBlockScope),
    [effectiveBlockScope, questionBlocks, unified],
  );

  const selectedQuestionBlock = useMemo(
    () =>
      visibleQuestionBlocks.find((block) => `${block.scope}:${block.start}` === selectedBlockKey) ??
      visibleQuestionBlocks[0] ??
      null,
    [selectedBlockKey, visibleQuestionBlocks],
  );

  const rankedQuestions = useMemo(
    () =>
      blocksExpanded && questionStatsView === 'ranking'
        ? rankQuestionPerformance(questionBlocks, unified ? null : effectiveBlockScope, questionRankingSort, {
            strategy: 'wilson',
          })
        : [],
    [blocksExpanded, effectiveBlockScope, questionBlocks, questionRankingSort, questionStatsView, unified],
  );

  const blocksWorkedCount = useMemo(
    () => questionBlocks.filter((b) => b.attempts > 0).length,
    [questionBlocks],
  );

  return (
    <div className="rounded-[2.25rem] border border-slate-100 bg-white shadow-sm overflow-hidden">
      <button
        type="button"
        aria-expanded={blocksExpanded}
        onClick={() => setBlocksExpanded((prev) => !prev)}
        className="w-full p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Grid size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">
              {t('Detalle por pregunta', 'Galderaz galderako xehetasuna')}
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900">
              {t('Mosaico de bloques de 10 y clasificación', '10eko blokeen mosaikoa eta sailkapena')}
            </h3>
            <p className="text-xs font-bold text-slate-500">
              {blocksWorkedCount}/{questionBlocks.length} {t('bloques iniciados', 'bloke hasita')}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-black text-slate-700">
          {blocksExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {blocksExpanded ? t('Ocultar detalle', 'Ezkutatu') : t('Explorar bloques', 'Blokeak ikusi')}
        </span>
      </button>

      {blocksExpanded ? (
        <div className="border-t border-slate-100 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
              {(['blocks', 'ranking'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setQuestionStatsView(view)}
                  aria-pressed={questionStatsView === view}
                  className={`rounded-lg px-3.5 py-2 text-xs font-black transition-all ${
                    questionStatsView === view
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {view === 'blocks' ? t('Mosaico por bloques', 'Blokeen mosaikoa') : t('Clasificación', 'Sailkapena')}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!singleScope && !lawCurriculum && availableBlockScopes.length > 1 ? (
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
                  {(['common', 'specific'] as const).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => {
                        setBlockScope(scope);
                        setSelectedBlockKey(null);
                      }}
                      aria-pressed={effectiveBlockScope === scope}
                      className={`rounded-lg px-3 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        effectiveBlockScope === scope
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {scope === 'common' ? t('Común', 'Orokorra') : t('Específico', 'Espezifikoa')}
                    </button>
                  ))}
                </div>
              ) : null}

              {questionStatsView === 'ranking' ? (
                <select
                  aria-label={t('Ordenar por', 'Ordenatu honen arabera')}
                  value={questionRankingSort}
                  onChange={(event) =>
                    setQuestionRankingSort(event.target.value as QuestionRankingSort)
                  }
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <option value="most_viewed">{t('Más vistas', 'Ikusienak')}</option>
                  <option value="least_viewed">{t('Menos vistas', 'Gutxien ikusiak')}</option>
                  <option value="most_correct">{t('Mayor % acierto', 'Asmatze handiena')}</option>
                  <option value="most_incorrect">{t('Mayor % fallo', 'Hutsegite handiena')}</option>
                </select>
              ) : null}
            </div>
          </div>

          {questionStatsView === 'blocks' ? (
            visibleQuestionBlocks.length === 0 ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-sm font-bold text-slate-600">
                {t('No hay preguntas numeradas para este bloque.', 'Ez dago zenbakitutako galderarik atal honetan.')}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-10 gap-2">
                  {visibleQuestionBlocks.map((block) => {
                    const acc =
                      block.accuracyRate == null ? null : Math.round(block.accuracyRate * 100);
                    const isSel = selectedQuestionBlock?.start === block.start && selectedQuestionBlock?.scope === block.scope;
                    const tone =
                      acc == null
                        ? 'border-slate-200 bg-slate-50 text-slate-400'
                        : acc >= 80
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : acc >= 60
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-rose-200 bg-rose-50 text-rose-800';
                    return (
                      <button
                        key={`${block.scope}:${block.start}`}
                        type="button"
                        onClick={() => setSelectedBlockKey(`${block.scope}:${block.start}`)}
                        className={`rounded-xl border p-2 text-center transition-all ${tone} ${
                          isSel ? 'ring-2 ring-indigo-600' : ''
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-800">
                          {block.start}–{block.end}
                        </div>
                        <div className="text-xs font-black tabular-nums mt-0.5">
                          {acc == null ? '—' : `${acc}%`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedQuestionBlock ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-black text-slate-800">
                        {t('Bloque', 'Blokea')} {selectedQuestionBlock.start}–{selectedQuestionBlock.end} ·{' '}
                        <span className="text-slate-500 font-bold">
                          {selectedQuestionBlock.attemptedQuestionCount}/
                          {selectedQuestionBlock.questionCount} {t('vistas', 'ikusita')} ·{' '}
                          {selectedQuestionBlock.correct} {t('aciertos', 'asmatze')} ·{' '}
                          {selectedQuestionBlock.incorrect} {t('fallos', 'akats')}
                        </span>
                      </div>
                      {onPracticeBlock ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPracticeBlock(
                              selectedQuestionBlock.start,
                              selectedQuestionBlock.end,
                              selectedQuestionBlock.scope,
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-black hover:bg-indigo-700"
                        >
                          {t('Repasar bloque', 'Blokea errepasatu')}
                        </button>
                      ) : null}
                    </div>

                    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                      {selectedQuestionBlock.questions.map((question) => {
                        const acc =
                          question.accuracyRate == null
                            ? null
                            : Math.round(question.accuracyRate * 100);
                        return (
                          <div
                            key={question.id}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="font-black text-indigo-600 shrink-0">
                                #{question.number}
                              </span>
                              <span className="font-bold text-slate-700 line-clamp-2">
                                {question.text}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 tabular-nums">
                              <span className="text-slate-500 font-bold">
                                {question.correct}/{question.attempts}
                              </span>
                              <span
                                className={`font-black min-w-[36px] text-right ${
                                  acc == null
                                    ? 'text-slate-300'
                                    : acc >= 80
                                      ? 'text-emerald-600'
                                      : acc >= 60
                                        ? 'text-amber-600'
                                        : 'text-rose-600'
                                }`}
                              >
                                {acc == null ? '—' : `${acc}%`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            )
          ) : rankedQuestions.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-sm font-bold text-slate-600">
              {t('No hay preguntas numeradas para clasificar.', 'Ez dago zenbakitutako galderarik sailkatzeko.')}
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {rankedQuestions.slice(0, 60).map((question, index) => {
                const acc =
                  question.accuracyRate == null ? null : Math.round(question.accuracyRate * 100);
                return (
                  <div
                    key={question.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="font-black text-slate-400 shrink-0">{index + 1}.</span>
                      <span className="font-black text-indigo-600 shrink-0">#{question.number}</span>
                      <span className="font-bold text-slate-700 line-clamp-2">{question.text}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums font-bold">
                      <span className="text-slate-500">
                        {question.views} {t('vistas', 'ikustaldi')}
                      </span>
                      <span className="text-emerald-600">{question.correct}✓</span>
                      <span className="text-rose-600">{question.incorrect}✕</span>
                      <span
                        className={`font-black min-w-[36px] text-right ${
                          acc == null
                            ? 'text-slate-300'
                            : acc >= 80
                              ? 'text-emerald-600'
                              : acc >= 60
                                ? 'text-amber-600'
                                : 'text-rose-600'
                        }`}
                      >
                        {acc == null ? '—' : `${acc}%`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
