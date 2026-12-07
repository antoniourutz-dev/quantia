import { useCallback, useEffect, useMemo, useRef, useState, useId, type ReactNode } from 'react';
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
  modeControl,
}: {
  userId: string;
  minutes: DailyDuration;
  onMinutes: (n: DailyDuration) => void;
  disabled: boolean;
  examNear: boolean;
  onStart: (questions: Question[], title: string) => void;
  onStudy: (topic: number, anchor: string) => void;
  modeControl?: ReactNode;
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
    <section aria-label="Tu sesión de hoy" className="q-panel q-card-pad q-daily-plan">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="q-title flex items-center gap-2 text-indigo-700">
          <BookOpen size={17} />
          Tu sesión de hoy
        </h2>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Tiempo por sesión{' '}
          <select
            aria-label="Tiempo por sesión"
            value={minutes}
            onChange={(e) => onMinutes(Number(e.target.value) as DailyDuration)}
            disabled={busy || disabled}
            className="q-control px-3 py-2 text-sm"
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
            className="q-button q-button--secondary mt-2 px-4 py-2 text-sm"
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
            <h3 data-home-lcp-title="true" className="q-daily-title">{plan.title}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {plan.description}
              {plan.kind === 'practice' ? ' · ~' + plan.estimatedMinutes + ' min' : ''}
            </p>
            {plan.practicalUnavailable && (
              <p className="mt-1 text-xs text-amber-800">Práctica no disponible temporalmente.</p>
            )}
          </div>
          {actionable && (
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => void launch()}
              aria-busy={busy}
              className="q-button q-button--primary flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-sm"
            >
              {busy ? 'Preparando…' : plan.todayCount > 0 ? 'Continuar entrenando' : 'Empezar'}
              {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
            </button>
          )}
        </div>
      )}
      {modeControl}
    </section>
  );
}

type CoachProps = Parameters<typeof OrdinaryC1PersonalCoach>[0]&{onGoldStart?:GoldLaunchCallback;children?:ReactNode;onGoldStudy?:(topic:number,anchor:string,versionId?:string)=>void;onGoldOpen?:()=>void;integratedGold?:boolean;goldAllowed?:boolean;continuousGold?:boolean;continuity?:GoldLearningContinuity;prepareSurface?:(surface:GoldSurface)=>Promise<void>};

// Both trainers share the daily-session presentation; the guided engine still
// requires fresh individual authorization and explicit opt-in.
export default function C1PersonalCoach(props:CoachProps){
 const {userId,disabled,children,continuity}=props;
 const [showConventional,setShowConventional]=useState(false);
 const conventionalId=useId();
 const restoreModeFocus=useRef(false);
 const modeInputRef=useCallback((node:HTMLInputElement|null)=>{
   if(node&&restoreModeFocus.current){restoreModeFocus.current=false;node.focus({preventScroll:true});}
 },[]);
 const [access,setAccess]=useState<{userId:string;allowed:boolean}|null>(null);
 const [choice,setChoice]=useState(()=>({userId,value:readGoldChoice(userId)}));
 const allowed=props.integratedGold?props.goldAllowed===true:access?.userId===userId&&access.allowed;
 const experimental=allowed&&(choice.userId===userId?choice.value:readGoldChoice(userId));
 useEffect(()=>{
   if(props.integratedGold)return;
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
 },[userId,continuity,props.integratedGold]);
 const toggleMode=(value:boolean)=>{
   if(disabled||!allowed)return;
   setChoice({userId,value});
   setShowConventional(false);
   saveGoldChoice(userId,value);
   if(!value)continuity?.clear();
 };
 if(props.integratedGold){
   const shortcut=allowed&&props.onGoldOpen?<div className="q-coach-mode"><div className="min-w-0"><p className="text-xs font-semibold text-slate-700">GOLD-LEARNING</p><p className="q-resource-meta">Tu itinerario de aprendizaje guiado.</p></div><button type="button" className="q-button q-button--secondary px-3 py-2 text-xs" disabled={disabled} onClick={props.onGoldOpen}>Continuar aprendizaje</button></div>:undefined;
   return <><OrdinaryC1PersonalCoach key={userId} {...props} modeControl={shortcut}/>{children}</>;
 }
 if(access?.userId!==userId&&(choice.userId===userId?choice.value:readGoldChoice(userId))){
   return <section className="q-panel q-card-pad q-daily-plan text-slate-900" role="status"><h2 className="q-title flex items-center gap-2"><BookOpen size={17} aria-hidden="true"/>Tu sesión de hoy</h2><p className="mt-4 text-sm text-slate-600">Comprobando acceso a tu itinerario…</p></section>;
 }
 const modeControl=allowed?<div className="q-coach-mode">
   <div className="min-w-0">
     <p className="text-xs font-semibold text-slate-700">Aprendizaje guiado · GOLD-LEARNING</p>
     {experimental?<p className="q-resource-meta">Modo piloto · Temas 1–{GOLD_TOPIC_COUNT} · Material disponible.</p>:<p className="q-resource-meta">Experimental · Adapta la siguiente sesión a tu aprendizaje.</p>}
   </div>
   {experimental&&props.onGoldOpen&&<button type="button" className="q-button q-button--secondary px-3 py-2 text-xs" disabled={disabled} onClick={props.onGoldOpen}>Abrir espacio GOLD</button>}
   <label className="q-coach-switch">
      <span>Usar profesor GOLD</span>
      <input ref={modeInputRef} className="sr-only q-coach-switch-input" type="checkbox" checked={experimental} disabled={disabled} onChange={e=>{restoreModeFocus.current=document.activeElement===e.currentTarget;toggleMode(e.currentTarget.checked);}} aria-label="Activar GOLD-LEARNING experimental"/>
      <span className="q-coach-switch-track" aria-hidden="true"><span className="q-coach-switch-thumb"/></span>
    </label>
 </div>:undefined;
 return <>
   {experimental?<GoldPilotCoach key={userId} {...props} continuous={props.continuousGold} modeControl={modeControl} onStudy={props.onGoldStudy??props.onStudy}/>:<OrdinaryC1PersonalCoach key={userId} {...props} modeControl={modeControl}/>}
   {children&&(experimental?<section className="q-panel q-card-pad">
     <button type="button" aria-expanded={showConventional} aria-controls={conventionalId} onClick={()=>setShowConventional(v=>!v)} className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-slate-700">
       <span>Otros modos de práctica <span className="mt-1 block text-xs font-normal text-slate-500">Tests por libre, sin cambiar tu itinerario GOLD.</span></span>
       <ArrowRight size={17} className={showConventional?'rotate-90':''} aria-hidden="true"/>
     </button>
     <div id={conventionalId} hidden={!showConventional} className="mt-3">{showConventional?children:null}</div>
   </section>:children)}
 </>;
}
