import { useEffect, useRef, useState } from 'react';
import EditorialExplanation from './EditorialExplanation';
import PracticalCaseContext from './PracticalCaseContext';
import { startCaseQuestions, type PracticalCase } from '../lib/practicalCases';
import type { Question } from '../types';
import { type CaseProgress } from '../lib/c1CaseProgress';
import { groupC1PracticalCases, practicalCardStatus } from '../lib/c1PracticalCategories';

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
  const [category,setCategory]=useState('all');
  const groups=isGvC1?groupC1PracticalCases(cases):[];
  const activeCategory=groups.some(g=>g.id===category)?category:'all';
  const visibleGroups=activeCategory==='all'?groups:groups.filter(g=>g.id===activeCategory);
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
  const visibleIds=new Set(visibleGroups.flatMap(g=>g.cases.map(c=>c.id)));
  const recommended = progress?.find(p=>visibleIds.has(p.id));
  const progressById=new Map(progress?.map(p=>[p.id,p]));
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
    {isGvC1 ? <>
      {groups.length>1&&<label className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-700">Materia
        <select aria-label="Filtrar por materia" value={activeCategory} onChange={e=>setCategory(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium sm:flex-none"><option value="all">Todas las materias ({cases.length})</option>{groups.map(g=><option key={g.id} value={g.id}>{g.label} ({g.cases.length})</option>)}</select>
      </label>}
      {recommended&&<div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
        <div className="min-w-0 flex-1"><p className="text-xs font-bold text-indigo-700">Recomendado</p><p className="text-sm font-semibold text-slate-800">{recommended.title}</p></div>
        <button type="button" disabled={busy||syncing} onClick={()=>{const next=cases.find(c=>c.id===recommended.id);if(next)void start([next]);}} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Practicar recomendado</button>
      </div>}
      {userId&&<details className="mt-3 text-xs text-slate-600"><summary className="cursor-pointer font-semibold">{progress?progress.filter(p=>p.completeAttempts>0).length+'/'+cases.length+' casos completados':'Mi progreso'}</summary>
        <div className="mt-2 space-y-1">{progressError?<p role="alert">No se ha podido consultar el historial. <button type="button" onClick={()=>setProgressRetry(n=>n+1)} className="font-bold underline">Reintentar</button></p>:!progress?<p role="status">Cargando progreso…</p>:<>
          <p>{progress.filter(p=>p.latestCompleteScore!==null&&p.latestCompleteScore>=0.8).length} casos con al menos 80% en su última resolución completa (objetivo de entrenamiento).</p>
          {progress.length<cases.length&&<p>Hay casos sin vínculos completos; no se incluyen en las recomendaciones.</p>}
          <p>La lectura no registra puntuación.</p>
        </>}</div>
      </details>}
      <div className="mt-5 space-y-6">
        {visibleGroups.map(g=><section key={g.id} aria-label={g.label} className="space-y-2">
          <h3 className="flex items-baseline gap-2 text-base font-black text-slate-900">{g.label}<span className="text-xs font-medium text-slate-500">{g.cases.length} {g.cases.length===1?'caso':'casos'}</span></h3>
          <div className="grid gap-3 sm:grid-cols-2">{g.cases.map(c=>{
            const status=practicalCardStatus(progressById.get(c.id));
            const count=c.practical_case_questions?.[0]?.count;
            return <article key={c.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
              <div>
                <h4 className="font-bold leading-snug text-slate-900">{c.title}</h4>
                <p className="mt-1 text-xs text-slate-600">Caso {c.case_number}{count!==undefined?' · '+count+' '+(count===1?'pregunta':'preguntas'):''}{status?' · '+status:''}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-label={'Estudiar caso '+c.case_number+' '+c.title} disabled={busy||syncing} onClick={()=>void start([c],'study')} className="min-h-11 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-bold text-indigo-700 disabled:opacity-50">Estudiar</button>
                <button type="button" aria-label={'Practicar caso '+c.case_number+' '+c.title} disabled={busy||syncing} onClick={()=>void start([c])} className="min-h-11 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Practicar</button>
              </div>
            </article>;
          })}</div>
        </section>)}
      </div>
      <button type="button" disabled={busy||syncing} onClick={()=>void start(cases)} className="mt-5 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-50">{busy?'Cargando preguntas…':'Practicar todos los casos'}</button>
    </>:<>
    <button type="button" disabled={busy||syncing} onClick={()=>void start(cases)} className="my-5 w-full rounded-2xl bg-indigo-600 p-4 font-bold text-white disabled:opacity-50">{busy?'Cargando preguntas…': 'Todos los casos · '+cases.length+' casos consecutivos'}</button>
    <div className="grid gap-3 sm:grid-cols-2">
      {cases.map(c => <button key={c.id} type="button" aria-label={`Caso ${c.case_number} ${c.title}`} disabled={busy || syncing} onClick={() => void start([c])} className="rounded-2xl border border-slate-200 p-4 text-left hover:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        <span className="text-xs font-bold uppercase text-indigo-600">Caso {c.case_number}</span>
        <span className="mt-1 block font-bold text-slate-900">{c.title}</span>
        {c.practical_case_questions?.[0] && <span className="mt-1 block text-sm text-slate-600">{c.practical_case_questions[0].count} preguntas</span>}
        <span className="mt-2 block text-xs text-slate-500">Fuente original · págs. {c.source_pages.join(', ')}</span>
      </button>)}
    </div>
    </>}
  </section>;
}
