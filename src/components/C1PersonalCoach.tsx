import { useEffect, useMemo, useRef, useState, useId, type ReactNode } from 'react';
import { ArrowRight, BookOpen, Loader2 } from 'lucide-react';
import type { Question } from '../types';
import type { DailyDuration } from '../lib/dailyDuration';
import { buildC1TodayPlan, type CoachTodayPlan } from '../lib/c1PersonalCoach';
import type { C1PersonalCoachContext } from '../lib/c1TrainingProgressApi';
import { startCaseQuestions } from '../lib/practicalCases';
import { getSafeSupabaseSession } from '../lib/supabaseClient';
import GoldPilotCoach from './GoldPilotCoach';
import {readGoldChoice,saveGoldChoice,type GoldLaunchCallback} from '../lib/goldJourneyApi';
import type {GoldLearningContinuity,GoldSurface} from '../lib/goldLearningContinuity';
import {GOLD_TOPIC_COUNT} from '../lib/goldCurriculum';

function OrdinaryC1PersonalCoach({
  userId,
  minutes,
  onMinutes,
  disabled,
  examNear,
  onStart,
  onStudy,
}: {
  userId: string;
  minutes: DailyDuration;
  onMinutes: (n: DailyDuration) => void;
  disabled: boolean;
  examNear: boolean;
  onStart: (questions: Question[], title: string) => void;
  onStudy: (topic: number, anchor: string) => void;
}) {
  const [context, setContext] = useState<C1PersonalCoachContext | null>(null);
  const [fallbackPlan, setFallbackPlan] = useState<CoachTodayPlan | null>(null);
  const [usesContextLoader, setUsesContextLoader] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const alive = useRef(false);
  const lock = useRef(false);
  const minutesRef = useRef(minutes);
  minutesRef.current = minutes;
  const examNearRef = useRef(examNear);
  examNearRef.current = examNear;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setContext(null);
    setFallbackPlan(null);
    setError(false);
    void import('../lib/c1TrainingProgressApi')
      .then((api) => {
        let contextLoader: typeof api.loadC1PersonalCoachContext | null = null;
        try {
          if (typeof api.loadC1PersonalCoachContext === 'function') {
            contextLoader = api.loadC1PersonalCoachContext;
          }
        } catch {
          contextLoader = null;
        }
        if (contextLoader) {
          if (active) setUsesContextLoader(true);
          return contextLoader(userId).then((nextContext) => {
            if (active) setContext(nextContext);
          });
        }
        if (active) setUsesContextLoader(false);
        return api.loadC1PersonalCoach(userId, minutesRef.current, examNearRef.current).then((nextPlan) => {
          if (active) setFallbackPlan(nextPlan);
        });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [userId, retry]);

  useEffect(() => {
    if (usesContextLoader !== false) return;
    let active = true;
    setFallbackPlan(null);
    setError(false);
    void import('../lib/c1TrainingProgressApi')
      .then((api) => api.loadC1PersonalCoach(userId, minutes, examNear))
      .then(
        (nextPlan) => {
          if (active) setFallbackPlan(nextPlan);
        },
        () => {
          if (active) setError(true);
        },
      );
    return () => {
      active = false;
    };
  }, [usesContextLoader, userId, minutes, examNear]);

  // Recomputing duration or examNear is pure in-memory (<2ms), zero network round-trips.
  const plan = useMemo(() => {
    if (context) {
      return buildC1TodayPlan({
        questions: context.questions,
        concepts: context.concepts,
        cases: context.cases,
        activity: context.activity,
        minutes,
        examNear,
        practicalUnavailable: context.practicalUnavailable,
      });
    }
    return fallbackPlan;
  }, [context, fallbackPlan, minutes, examNear]);

  const launch = async () => {
    if (!plan || disabled || lock.current || !['study', 'practice'].includes(plan.kind)) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      let current = plan;
      if (context) {
        const session = await getSafeSupabaseSession();
        if (!alive.current) return;
        if (session?.user.id !== userId) throw Error('El usuario activo ha cambiado.');
      } else {
        const api = await import('../lib/c1TrainingProgressApi');
        current = await api.loadC1PersonalCoach(userId, minutes, examNear);
        if (!alive.current) return;
        setFallbackPlan(current);
      }

      if (current.kind === 'study' && current.study) {
        onStudy(current.study.topicNumber, current.study.anchor);
        return;
      }
      if (current.kind !== 'practice') return;

      const needsTheoryHydration = Boolean(context?.questionsAreStubs && current.theory.length > 0);
      const [hydratedTheory, practical] = await Promise.all([
        needsTheoryHydration
          ? import('../lib/c1TrainingProgressApi').then((api) =>
              api.hydrateC1CoachTheoryQuestions(current.theory),
            )
          : Promise.resolve(current.theory),
        current.case ? startCaseQuestions('gv_adm_c1_2026', [current.case]) : Promise.resolve<Question[]>([]),
      ]);
      if (!alive.current) return;
      if (needsTheoryHydration && hydratedTheory.length === 0 && !current.case) {
        throw Error('No se han podido cargar las preguntas de la sesión.');
      }
      if (
        current.case &&
        (practical.length !== current.caseQuestionCount ||
          practical.some((q) => q.correctAnswer === null || hydratedTheory.some((t) => t.id === q.id)))
      ) {
        throw Error('Caso incompleto');
      }
      const questions = [...hydratedTheory, ...practical];
      if (questions.length) onStart(questions, 'Coach · ' + current.title);
    } catch {
      if (alive.current) setError(true);
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const actionable = plan?.kind === 'study' || plan?.kind === 'practice';
  return (
    <section aria-label="Tu sesión de hoy" className="rounded-2xl border border-indigo-400/20 bg-[#0a0a1a] p-5 text-white shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-200">
          <BookOpen size={17} />
          Tu sesión de hoy
        </h2>
        <label className="flex items-center gap-2 text-xs text-slate-300">
          Tiempo por sesión{' '}
          <select
            aria-label="Tiempo por sesión"
            value={minutes}
            onChange={(e) => onMinutes(Number(e.target.value) as DailyDuration)}
            disabled={busy || disabled}
            className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white"
          >
            {[10, 20, 30, 60].map((n) => (
              <option key={n} value={n}>
                {n} min
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <div className="mt-4">
          <p role="alert" className="text-sm">
            No hemos podido preparar la sesión.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void import('../lib/c1TrainingProgressApi')
                .then((api) => {
                  try {
                    if (typeof api.invalidateC1PersonalCoachCache === 'function') {
                      api.invalidateC1PersonalCoachCache();
                    }
                  } catch {
                    // Ignore partial mocks without cache helper
                  }
                })
                .finally(() => {
                  if (alive.current) setRetry((n) => n + 1);
                });
            }}
            className="mt-2 rounded-lg bg-white px-4 py-2 font-bold text-slate-900"
          >
            Reintentar
          </button>
        </div>
      ) : !plan ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm">
          <Loader2 className="animate-spin" size={16} />
          Preparando tu sesión…
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-lg font-black">{plan.title}</h3>
            <p className="mt-1 text-sm text-slate-300">
              {plan.description}
              {plan.kind === 'practice' ? ' · ~' + plan.estimatedMinutes + ' min' : ''}
            </p>
            {plan.practicalUnavailable && (
              <p className="mt-1 text-xs text-amber-200">Práctica no disponible temporalmente.</p>
            )}
          </div>
          {actionable && (
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => void launch()}
              aria-busy={busy}
              className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 font-black text-white disabled:opacity-60"
            >
              {busy ? 'Preparando…' : plan.todayCount > 0 ? 'Continuar entrenando' : 'Empezar'}
              {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

type CoachProps = Parameters<typeof OrdinaryC1PersonalCoach>[0]&{onGoldStart?:GoldLaunchCallback;children?:ReactNode;onGoldStudy?:(topic:number,anchor:string)=>void;continuity?:GoldLearningContinuity;prepareSurface?:(surface:GoldSurface)=>Promise<void>};

// Preserve the production coach unchanged. The experimental mode is separate
// and is not mounted without a fresh, server-approved individual authorization.
export default function C1PersonalCoach(props:CoachProps){
 const {userId,disabled,children,continuity}=props;
 const [showConventional,setShowConventional]=useState(false);
 const conventionalId=useId();
 const [access,setAccess]=useState<{userId:string;allowed:boolean}|null>(null);
 const [choice,setChoice]=useState(()=>({userId,value:readGoldChoice(userId)}));
 const allowed=access?.userId===userId&&access.allowed;
 const experimental=allowed&&(choice.userId===userId?choice.value:readGoldChoice(userId));
 useEffect(()=>{
   let active=true,request=0;
   const refresh=async()=>{
     const seq=++request;
     let permitted=false;
     try{permitted=await import('../lib/goldCoachApi').then(api=>api.checkGoldPilotAccess(userId));}catch{/* fail closed */}
     if(active&&seq===request){if(!permitted)continuity?.clear();setAccess({userId,allowed:permitted});}
   };
   void refresh();
   window.addEventListener('focus',refresh);
   return()=>{active=false;window.removeEventListener('focus',refresh);};
 },[userId,continuity]);
 const toggleMode=(value:boolean)=>{
   if(disabled||!allowed)return;
   setChoice({userId,value});
   setShowConventional(false);
   saveGoldChoice(userId,value);
   if(!value)continuity?.clear();
 };
 if(access?.userId!==userId&&(choice.userId===userId?choice.value:readGoldChoice(userId))){
   return <section className="min-h-[160px] rounded-2xl bg-[#101123] p-5 text-white" role="status"><p className="font-bold">GOLD-LEARNING</p><p className="mt-2 text-sm text-slate-300">Comprobando acceso a tu itinerario…</p></section>;
 }
 return <>
   {allowed&&!experimental&&<div className="mb-3 rounded-2xl border border-indigo-200 bg-white p-3 text-slate-900">
     <label className="flex items-center justify-between gap-3 text-sm font-semibold"><span>GOLD-LEARNING <span className="ml-1 text-xs font-normal text-indigo-700">Experimental</span></span><input type="checkbox" checked={false} disabled={disabled} onChange={e=>toggleMode(e.target.checked)} aria-label="Activar GOLD-LEARNING experimental" className="h-5 w-5 accent-indigo-500"/></label>
   </div>}
   {experimental?<GoldPilotCoach key={userId} {...props} onStudy={props.onGoldStudy??props.onStudy}/>:<OrdinaryC1PersonalCoach key={userId} {...props}/>}
   {experimental&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-700">
     <p className="text-xs">Modo piloto · Temas 1–{GOLD_TOPIC_COUNT} · Material disponible.</p>
     <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={true} disabled={disabled} onChange={e=>toggleMode(e.target.checked)} aria-label="Activar GOLD-LEARNING experimental" className="h-4 w-4 accent-indigo-600"/> Usar profesor GOLD</label>
   </div>}
   {children&&(experimental?<section className="rounded-2xl border border-slate-200 bg-white p-4">
     <button type="button" aria-expanded={showConventional} aria-controls={conventionalId} onClick={()=>setShowConventional(v=>!v)} className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-slate-700">
       <span>Otros modos de práctica <span className="mt-1 block text-xs font-normal text-slate-500">Tests por libre, sin cambiar tu itinerario GOLD.</span></span>
       <ArrowRight size={17} className={showConventional?'rotate-90':''} aria-hidden="true"/>
     </button>
     <div id={conventionalId} hidden={!showConventional} className="mt-3">{showConventional?children:null}</div>
   </section>:children)}
 </>;
}
