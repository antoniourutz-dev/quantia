import { useEffect, useRef, useState } from 'react';
import EditorialExplanation from './EditorialExplanation';
import PracticalCaseContext from './PracticalCaseContext';
import { startCaseQuestions, type PracticalCase } from '../lib/practicalCases';
import type { Question } from '../types';
import { type CaseProgress } from '../lib/c1CaseProgress';

export default function PracticalCaseSelector({ cases, curriculum, onStart, syncing = false, userId = null }: {
  cases: PracticalCase[]; curriculum: string; syncing?: boolean; userId?: string | null;
  onStart: (questions: Question[], title: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [study, setStudy] = useState<{ case: PracticalCase; questions: Question[] } | null>(null);
  const isGvC1 = curriculum === 'gv_adm_c1_2026';
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const [progress, setProgress] = useState<CaseProgress[] | null>(null);
  const [progressError, setProgressError] = useState(false);
  const [progressRetry, setProgressRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setProgress(null); setProgressError(false);
    if (!isGvC1 || !userId || !cases.length) return;
    void import('../lib/c1TrainingProgressApi').then(api => api.loadC1CaseProgress(curriculum, userId, cases)).then(rows => { if (current) setProgress(rows); }).catch(() => { if (current) setProgressError(true); });
    return () => { current = false; };
  }, [cases, curriculum, isGvC1, userId, progressRetry]);
  const recommended = progress?.[0];
  const totalQuestions = cases.reduce((total, c) => total + (c.practical_case_questions?.[0]?.count ?? 0), 0);
  const start = async (selected: PracticalCase[], mode: 'practice' | 'study' = 'practice') => {
    if (busy || syncing) return;
    setBusy(true); setError(null);
    try {
      const questions = await startCaseQuestions(curriculum, selected);
      if (!active.current) return;
      if (mode === 'study' && selected.length === 1) {
        if (questions.length === 0) throw new Error('No hay preguntas disponibles para este caso.');
        setStudy({ case: selected[0], questions });
      } else {
        onStart(questions, selected.length === 1 ? `Caso ${selected[0].case_number} · ${selected[0].title}` : 'Todos los casos prácticos');
      }
    } catch (err) {
      if (active.current) setError(err instanceof Error ? err.message : 'No se han podido cargar los casos. Vuelve a intentarlo.');
    } finally { if (active.current) setBusy(false); }
  };
  if (study && isGvC1) return <section aria-label="Estudio del caso práctico" className="space-y-5 rounded-3xl border border-slate-100 bg-white p-5 sm:p-8">
    <button type="button" className="text-sm font-bold text-indigo-700" onClick={() => setStudy(null)}>Volver a la biblioteca</button>
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">Modo estudio · sin puntuación</p>
      <h2 className="mt-1 text-xl font-black text-slate-900">Caso {study.case.case_number} · {study.case.title}</h2>
      <p className="mt-2 text-sm text-slate-600">Consulta la resolución sin registrar puntuación.</p>
    </div>
    <PracticalCaseContext questionId={study.questions[0].id} />
    <div className="space-y-4">
      {study.questions.map((question, index) => <article key={question.id} className="space-y-3 rounded-2xl border border-slate-200 p-4 sm:p-5">
        <h3 className="font-bold text-slate-900">{index + 1}. {question.text}</h3>
        <ul className="space-y-2">
          {question.options.map(option => <li key={option.id} className={`rounded-xl border p-3 text-sm ${option.id === question.correctAnswer ? 'border-emerald-200 bg-emerald-50 text-emerald-900 font-semibold' : 'border-slate-100 text-slate-700'}`}>
            {option.id.toUpperCase()}. {option.text}{option.id === question.correctAnswer ? ' · Correcta' : ''}
          </li>)}
        </ul>
        {question.correctAnswer == null && <p className="text-sm font-semibold text-amber-800">No hay respuesta asignada.</p>}
        <EditorialExplanation text={question.explanation} />
      </article>)}
    </div>
    <button type="button" disabled={syncing} className="w-full rounded-2xl bg-indigo-600 p-4 font-bold text-white disabled:opacity-50" onClick={() => onStart(study.questions, `Caso ${study.case.case_number} · ${study.case.title}`)}>Practicar este caso</button>
  </section>;
  return <section aria-label="Selección de casos prácticos" className="rounded-3xl border border-slate-100 bg-white p-5 sm:p-8">
    <h2 className="text-xl font-black text-slate-900">Casos prácticos</h2>
    {totalQuestions > 0 && <p className="mt-1 text-sm font-bold text-indigo-700">{cases.length} casos · {totalQuestions} preguntas</p>}
    {!isGvC1&&<p className="mt-2 text-sm text-slate-600">Elige un caso o resuélvelos todos en el orden del documento original.</p>}
    {error && <p role="alert" className="my-4 text-rose-700">{error}</p>}
    {isGvC1 && userId && <div className="mt-4 space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      <h3 className="font-black text-slate-900">Tu progreso práctico</h3>
      {progressError ? <p role="alert" className="text-sm text-amber-800">No se ha podido consultar el historial. <button type="button" className="font-bold underline" onClick={() => setProgressRetry(n => n+1)}>Reintentar progreso</button></p> : !progress ? <p role="status" className="text-sm text-slate-600">Cargando progreso…</p> : <>
        <p className="text-sm text-slate-700">{progress.filter(p => p.completeAttempts > 0).length} de {progress.length} casos con resolución completa · {progress.filter(p => p.latestCompleteScore !== null && p.latestCompleteScore >= 0.8).length} con al menos 80 % de aciertos en la última resolución completa.</p>
        {progress.length < cases.length && <p className="text-xs text-amber-800">Hay casos sin vínculos completos; no se incluyen en estas recomendaciones.</p>}
        {recommended && <div className="space-y-2"><p className="text-sm font-semibold text-indigo-900">Caso recomendado: {recommended.title} · {recommended.reason}</p><button type="button" disabled={busy || syncing} onClick={() => { const next = cases.find(c => c.id === recommended.id); if (next) void start([next]); }} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Practicar caso recomendado</button></div>}
        <details className="text-xs text-slate-500"><summary className="cursor-pointer">Cómo se mide</summary>Se cuentan respuestas de test, no lecturas. El 80% es un objetivo de entrenamiento.</details>
      </>}
    </div>}
    <button type="button" disabled={busy || syncing} onClick={() => void start(cases)} className={isGvC1?'my-4 w-full rounded-xl border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-50':'my-5 w-full rounded-2xl bg-indigo-600 p-4 font-bold text-white disabled:opacity-50'}>{busy ? 'Cargando preguntas…' : `Todos los casos · ${cases.length} casos consecutivos`}</button>
    <div className="grid gap-3 sm:grid-cols-2">
      {cases.map(c => isGvC1 ? <article key={c.id} className="space-y-3 rounded-2xl border border-slate-200 p-4">
        <div>
          <span className="text-xs font-bold uppercase text-indigo-600">Caso {c.case_number}</span>
          <h3 className="mt-1 font-bold text-slate-900">{c.title}</h3>
          {c.practical_case_questions?.[0] && <p className="mt-1 text-sm text-slate-600">{c.practical_case_questions[0].count} preguntas</p>}
          {progress?.find(p => p.id === c.id) && (() => { const p = progress.find(p => p.id === c.id)!; return <p className="mt-2 text-sm font-semibold text-slate-700">{p.answeredQuestions}/{p.questionCount} preguntas respondidas · {p.latestCompleteScore === null ? 'Sin resolución completa registrada' : Math.round(p.latestCompleteScore * 100) + '% en el último caso completo'}</p>; })()}
          <p className="mt-2 text-xs text-slate-500">{c.source_title}{c.source_pages.length ? ` · págs. ${c.source_pages.join(', ')}` : ''}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-label={`Estudiar caso ${c.case_number} ${c.title}`} disabled={busy || syncing} onClick={() => void start([c], 'study')} className="rounded-xl border border-indigo-200 px-3 py-2.5 text-sm font-bold text-indigo-700 disabled:opacity-50">Estudiar</button>
          <button type="button" aria-label={`Practicar caso ${c.case_number} ${c.title}`} disabled={busy || syncing} onClick={() => void start([c])} className="rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">Practicar</button>
        </div>
      </article> : <button key={c.id} type="button" aria-label={`Caso ${c.case_number} ${c.title}`} disabled={busy || syncing} onClick={() => void start([c])} className="rounded-2xl border border-slate-200 p-4 text-left hover:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        <span className="text-xs font-bold uppercase text-indigo-600">Caso {c.case_number}</span>
        <span className="mt-1 block font-bold text-slate-900">{c.title}</span>
        {c.practical_case_questions?.[0] && <span className="mt-1 block text-sm text-slate-600">{c.practical_case_questions[0].count} preguntas</span>}
        <span className="mt-2 block text-xs text-slate-500">Fuente original · págs. {c.source_pages.join(', ')}</span>
      </button>)}
    </div>
  </section>;
}
