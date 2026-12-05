import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Brain,CalendarClock,CheckCircle2,Circle,ClipboardCheck,Loader2,Target} from 'lucide-react';
import {goldJourneySteps} from '../lib/goldJourneyPresentation';
import GoldTeachingSupport from './GoldTeachingSupport';
import GoldDailyPlanSummary from './GoldDailyPlanSummary';
import type {GoldDailyPlan} from '../lib/goldDailyPlanner';
import {readGoldPlannerGoal,saveGoldPlannerGoal} from '../lib/goldPlannerGoal';
import {goldConfirmedFocusOutcome} from '../lib/goldTeaching';
import type {GoldLearningContinuity,GoldSurface} from '../lib/goldLearningContinuity';
import type {DailyDuration} from '../lib/dailyDuration';
import type {Question} from '../types';
import type {GoldCoachPlan} from '../lib/goldCoachPlan';
import {getGoldJourney,loadGuidedGoldCoach,beginGoldJourney,verifyGoldManual,reviewGoldJourney,launchGoldJourney,advanceGoldJourney,journeyManual,sameGoldManual,type GoldJourney,type GoldLaunchCallback,type GoldReaderContext} from '../lib/goldJourneyApi';

type Props={
 userId:string;minutes:DailyDuration;onMinutes?:(n:DailyDuration)=>void;disabled:boolean;
 onStart?:(questions:Question[],title:string)=>void;onGoldStart?:GoldLaunchCallback;
 onStudy:(topic:number,anchor:string)=>void;onReturn?:()=>void;
 surface?:'coach'|'manual'|'results';manual?:GoldReaderContext;
 expectedJourneyId?:string;expectedSessionId?:string;syncFailed?:boolean;emptySubmission?:boolean;
 continuity?:GoldLearningContinuity;prepareSurface?:(surface:GoldSurface)=>Promise<void>;
};
type Model={journey:GoldJourney|null;plan:GoldCoachPlan|null;dailyPlan?:GoldDailyPlan};
const primary='inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50';
const secondary='inline-flex min-h-10 items-center justify-center rounded-xl border border-current/20 px-3 py-2 text-xs font-semibold text-inherit disabled:opacity-50';

export default function GoldPilotCoach({userId,minutes:initialMinutes,onMinutes,disabled,onGoldStart,onStudy,onReturn,surface='coach',manual,expectedJourneyId,expectedSessionId,syncFailed=false,emptySubmission=false,continuity,prepareSurface}:Props){
 const [goal,setGoal]=useState<{userId:string;minutes:DailyDuration}|null>(null);
 const minutes=goal?.userId===userId?goal.minutes:readGoldPlannerGoal(userId,initialMinutes);
 const [goalStored,setGoalStored]=useState(true);
 useEffect(()=>{if(surface==='coach')setGoalStored(saveGoldPlannerGoal(userId,minutes));},[userId,minutes,surface]);
 const contextKey=JSON.stringify([userId,minutes,surface,manual?.topicNumber,manual?.versionId,manual?.anchor,expectedJourneyId,expectedSessionId]);
 const contextRef=useRef(contextKey);contextRef.current=contextKey;
 const continuityRef=useRef(continuity);continuityRef.current=continuity;
 const [loaded,setLoaded]=useState<{key:string;scope:GoldLearningContinuity|undefined;model:Model}|null>(()=>{
   const saved=continuity?.snapshot();return saved?{key:contextKey,scope:continuity,model:{journey:saved,plan:null}}:null;
 });
 const [validatedKey,setValidatedKey]=useState<string|null>(null);
 const [refreshing,setRefreshing]=useState(true);
 const model=loaded?.key===contextKey&&loaded.scope===continuity?loaded.model:null;
 const journey=model?.journey??null,plan=model?.plan??null;
 const [error,setError]=useState(false),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const [locateFailed,setLocateFailed]=useState(false);
 const alive=useRef(false),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   let active=true;setRefreshing(true);setValidatedKey(null);setError(false);
   const generation=continuity?.generation();
   if(surface==='results'&&disabled)return ()=>{active=false;};
   const task=surface==='coach'?loadGuidedGoldCoach(userId,minutes):
     getGoldJourney(userId).then(s=>({journey:s.journey,plan:null}));
   void task.then(m=>{
     if(!active)return;
     if(continuity&&continuity.generation()!==generation){setLoaded(null);setError(true);setRefreshing(false);return;}
     const j=continuity?continuity.remember(m.journey,generation):m.journey;
     setLoaded({key:contextKey,scope:continuity,model:{journey:j,plan:m.plan,dailyPlan:'dailyPlan' in m?m.dailyPlan:m.plan?.gold.planner}});setValidatedKey(contextKey);setRefreshing(false);
   },()=>{
     if(!active)return;
     continuity?.clear();setLoaded(null);setError(true);setRefreshing(false);
   });
   return()=>{active=false;};
 },[userId,minutes,contextKey,retry,surface,disabled,continuity]);
 const renderGeneration=continuity?.generation();
 const live=()=>alive.current&&contextRef.current===contextKey&&continuityRef.current===continuity&&continuity?.generation()===renderGeneration;
 const update=(j:GoldJourney|null,p:GoldCoachPlan|null=null)=>{
   if(live())setLoaded({key:contextKey,scope:continuity,model:{journey:continuity?continuity.remember(j):j,plan:p,dailyPlan:p?.gold.planner??model?.dailyPlan}});
 };
 // Keep the next code module warm while the current activity is still visible.
 useEffect(()=>{
   if(!prepareSurface||refreshing||validatedKey!==contextKey||!model)return;
   const next:GoldSurface|undefined=surface==='manual'?'practice':
     surface==='coach'?(journey?.phase==='reading'||plan?.kind==='study'?'manual':
       journey?.phase==='ready'||journey?.phase==='practicing'||plan?.kind==='practice'?'practice':undefined):
     journey?.phase==='feedback'?'coach':undefined;
   if(next)void prepareSurface(next).catch(()=>{/* retry on explicit action */});
 },[prepareSurface,refreshing,validatedKey,contextKey,model,surface,journey?.phase,plan?.kind]);
 const goStudy=async(j:GoldJourney)=>{
   const m=await verifyGoldManual(userId,j);
   await prepareSurface?.('manual');
   if(live())onStudy(m.topicNumber,m.anchor);
 };
 const launch=async(j:GoldJourney)=>{
   const result=await launchGoldJourney(userId,j);
   if(!live())return;
   update(result.journey);
   if(result.launch){
     await prepareSurface?.('practice');
     if(!live())return;
     if(onGoldStart)onGoldStart(result.launch);
     else throw Error('Práctica guiada no disponible.');
   }
 };
 const act=async(action:'begin'|'study'|'review'|'defer'|'launch'|'advance'|'refresh')=>{
   if(disabled||lock.current||(action!=='refresh'&&(!model||refreshing||validatedKey!==contextKey)))return;
   lock.current=true;setBusy(true);setError(false);
   try{
     if(action==='refresh'){
       if(surface==='results'||journey?.phase==='practicing')await import('../lib/quantia/sessionStatsApi').then(m=>m.retryPendingPracticeSessionsInCloud(userId));
       if(live()){setRefreshing(true);setValidatedKey(null);setRetry(n=>n+1);}
       return;
     }
     if(action==='begin'&&plan){
       // Re-evaluate the recommendation before accepting it; no hidden change of objective.
       const fresh=await loadGuidedGoldCoach(userId,minutes);
       if(!live())return;
       if(fresh.journey){update(fresh.journey);return;}
       if(!fresh.plan||fresh.plan.kind!==plan.kind||fresh.plan.gold.intervention?.key!==plan.gold.intervention?.key||fresh.plan.gold.planner?.signature!==plan.gold.planner?.signature){
         update(null,fresh.plan);return;
       }
       const j=await beginGoldJourney(userId,fresh.plan);
       if(!live())return;
       update(j);
       if(j.phase==='reading')await goStudy(j);
       else if(j.phase==='ready')await launch(j);
       return;
     }
     if(!journey)return;
     // Every transition is checked again by the RPC, including revocation and active journey ID.
     if(action==='study'){await goStudy(journey);return;}
     if(action==='review'||action==='defer'){
       if(action==='review'){
         if(surface!=='manual'||!sameGoldManual(journeyManual(journey),manual??null))throw Error('Abre el apartado recomendado.');
         if(manual?.hasRenderedTarget&&!manual.hasRenderedTarget())throw Error('No se encuentra el apartado en el lector.');
         await verifyGoldManual(userId,journey);
       }
       const next=await reviewGoldJourney(userId,journey.id,action==='review');
       if(!live())return;
       update(next);await launch(next);return;
     }
     if(action==='launch'){await launch(journey);return;}
     if(action==='advance'){
       const state=await advanceGoldJourney(userId,journey.id);
       if(!live())return;
       update(state.journey);
       if(state.journey?.phase==='reading'){await goStudy(state.journey);return;}
       if(surface==='results'&&onReturn){await prepareSurface?.('coach');if(live())onReturn();return;}
       setRefreshing(true);setValidatedKey(null);setRetry(n=>n+1);
     }
   }catch{if(live())setError(true);}
   finally{lock.current=false;if(live())setBusy(false);}
 };
 const matchingManual=!!journey&&sameGoldManual(journeyManual(journey),manual??null);
 const matchingResult=!!journey&&journey.id===expectedJourneyId&&journey.session_id===expectedSessionId;
 if(surface==='manual'&&error&&!model)return <section aria-label="Continuación GOLD-LEARNING" className="shrink-0 border-t p-2 text-xs" role="alert">No se ha podido verificar el itinerario. <button type="button" disabled={disabled||busy||refreshing} className="font-bold underline" onClick={()=>void act('refresh')}>Reintentar</button></section>;
 if(surface==='manual'&&(!model||!matchingManual||!journey||!['reading','ready','practicing'].includes(journey.phase)))return null;
 const blocked=disabled||busy||!model||refreshing||validatedKey!==contextKey;
 const btn=(text:string,action:Parameters<typeof act>[0],secondaryButton=false)=><button type="button" disabled={action==='refresh'?(disabled||busy||refreshing):blocked} className={secondaryButton?secondary:primary+(surface==='coach'?' w-full sm:w-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300':'')} onClick={()=>void act(action)}>{text}{!secondaryButton&&<ArrowRight size={16} aria-hidden="true"/>}</button>;
 // In the manual, reserve only a compact bottom strip. No full itinerary,
 // no oversized heading, no question content competing with reading.
 if(surface==='manual'&&journey&&matchingManual){
   const reading=journey.phase==='reading';
   const label=journey.objective_label??'Apartado recomendado del tema '+journey.topic_number;
   return <section aria-label="Continuación GOLD-LEARNING" data-testid="gold-reader-bar" className="study-reader-chrome z-20 shrink-0 border-t border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] text-[color:var(--sr-text)] shadow-[0_-5px_20px_-14px_rgba(15,23,42,0.4)]">
     <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1.5 sm:px-5 sm:py-2" style={{paddingBottom:'max(0.375rem, env(safe-area-inset-bottom))'}}>
       <div className="min-w-0 flex-1 basis-full sm:basis-0">
         <div className="flex items-center gap-1.5 text-xs font-bold"><Brain size={15} aria-hidden="true"/><span>GOLD · {reading?'Paso 2 · Estudio dirigido':'Paso 3 · Práctica'}</span><span className="sr-only"> de 5</span>
           <span aria-hidden="true" className="ml-1 flex gap-0.5">{[1,2,3,4,5].map(n=><span key={n} className={'h-1 w-3 rounded-full '+(n<=(reading?2:3)?'bg-indigo-500':'bg-slate-400/40')}/>)}</span>
         </div>
         <p title={label} className="mt-0.5 truncate text-xs text-[color:var(--sr-muted)]">{label}</p>
       </div>
       <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
         {manual?.onLocate&&<button type="button" className="inline-flex min-h-9 items-center gap-1 px-1 text-xs font-semibold text-[color:var(--sr-accent)] hover:underline" disabled={blocked} onClick={()=>setLocateFailed(!manual.onLocate?.())}><Target size={14} aria-hidden="true"/>Ir al apartado</button>}
         {reading?<button type="button" disabled={blocked} aria-label="He revisado el apartado · Comprobar aprendizaje" onClick={()=>void act('review')} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{busy||refreshing?'Preparando…':'Comprobar aprendizaje'}<ArrowRight size={14} aria-hidden="true"/></button>:<button type="button" disabled={blocked} onClick={()=>void act('launch')} className="min-h-10 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Continuar práctica</button>}
         {reading&&<button type="button" disabled={blocked} onClick={()=>void act('defer')} className="min-h-9 px-1 text-xs text-[color:var(--sr-muted)] hover:underline">Aplazar lectura y practicar</button>}
       </div>
       {reading&&journey.round>=2&&<p className="w-full text-xs font-medium">Esta vez, intenta recuperar la regla de memoria antes de releerla.</p>}
       {reading&&<GoldTeachingSupport key={userId+':'+journey.id+':reading'} userId={userId} journeyId={journey.id} phase="reading" round={journey.round} disabled={blocked} compact/>}
       {(error||locateFailed)&&<div className="flex w-full items-center gap-2 text-xs" role="alert"><span>{locateFailed?'No se ha localizado el apartado recomendado.':'No se ha podido continuar. Tu itinerario sigue guardado.'}</span>{error&&<button type="button" disabled={blocked} onClick={()=>void act('refresh')} className="font-bold underline">Reintentar</button>}</div>}
     </div>
   </section>;
 }
 const feedback=journey?.phase==='feedback'&& (surface!=='results'||matchingResult);
 const allCorrect=!!journey&&journey.correct_count===journey.question_ids.length;
 const focusIds=journey?.focus_question_ids??null;
 const focusSet=new Set((focusIds??[]).map(String));
 const focusOutcome=goldConfirmedFocusOutcome(focusIds,journey?.evidence);
 const focusCorrect=journey?.evidence?.filter(e=>focusSet.has(String(e.question_id))&&e.correct===true).length;
 const complementaryCorrect=journey?.evidence?.filter(e=>!focusSet.has(String(e.question_id))&&e.correct===true).length;
 const feedbackText=allCorrect?'Has respondido correctamente todas las preguntas de este bloque. Es una evidencia favorable, no una certificación de dominio.': 'Todavía quedan dificultades o preguntas sin responder. El resultado orientará el próximo refuerzo.';
 const steps=goldJourneySteps(journey,plan,surface);
 const target=journey?journeyManual(journey):plan?.kind==='study'?plan.gold.manual:null;
 const targetLabel=journey?.objective_label??plan?.gold.objectiveLabel;
 const dark=surface==='coach'||surface==='results';
 const muted=dark?'text-slate-300':'text-slate-600';
 const heading=journey?.phase==='reading'?'Tu conocimiento pendiente':journey?.phase==='ready'||journey?.phase==='practicing'?'Continúa con tu práctica':feedback?'Tu resultado':plan?.kind==='practice'?'Práctica adaptada a tu historial':'Tu itinerario';
 const dailyPlan=model?.dailyPlan??plan?.gold.planner;
 const nextBlock=dailyPlan?.blocks.find(block=>block.id===dailyPlan.nextBlockId);
 const showSteps=steps.length>0&&(surface!=='results'||matchingResult);
 const feedbackDetails=feedback&&journey?<>
          <h3 className="font-bold">Paso 4 · Comprobación del aprendizaje</h3>
          <p className="text-2xl font-black tabular-nums">{journey.correct_count??0}/{journey.question_ids.length} aciertos confirmados</p>
          <p className={'text-xs '+muted}>{journey.answered_count??0} respuestas guardadas de {journey.question_ids.length} asignadas.</p>
          <p className="text-sm">{feedbackText}</p>
          {journey.kind==='focus'&&!allCorrect&&focusOutcome==='correct'&&<p className="text-sm">Has acertado las preguntas asignadas del conocimiento objetivo. El refuerzo pendiente se debe a otros conocimientos del apartado o a respuestas pendientes; todavía no acredita dominio.</p>}
          {journey.kind==='focus'&&journey.evidence?.some(e=>e.correct===false)&&<GoldTeachingSupport key={userId+':'+journey.id+':feedback'} userId={userId} journeyId={journey.id} phase="feedback" round={journey.round} disabled={blocked}/>}
          {journey.kind==='focus'&&journey.revisit_after&&(allCorrect||journey.round>=2)&&<p className={'text-xs '+muted}>Revisión prevista: {new Date(journey.revisit_after).toLocaleDateString('es-ES')}.</p>}
          {journey.kind==='focus'&&focusIds&&focusIds.length<journey.question_ids.length&&<div className="space-y-1 rounded-lg border border-current/10 p-2 text-xs">
            <p><strong>Conocimiento objetivo:</strong> {focusCorrect===undefined?focusIds.length+' preguntas':focusCorrect+'/'+focusIds.length+' aciertos'}</p>
            <p><strong>Otros conocimientos del apartado:</strong> {complementaryCorrect===undefined?(journey.question_ids.length-focusIds.length)+' preguntas':complementaryCorrect+'/'+(journey.question_ids.length-focusIds.length)+' aciertos'}</p>
          </div>}
          {journey.kind==='focus'&&(focusIds?.length??journey.question_ids.length)===1&&<p className={'text-xs '+muted}>Solo hay una pregunta del conocimiento objetivo. Las complementarias refuerzan el apartado, pero no demuestran por sí solas la comprensión independiente del objetivo.</p>}
</>:null;
 const itinerary=<>
     {showSteps&&<>
       <div className="space-y-2">
        <p className={'flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest '+(dark?'text-indigo-200':'text-indigo-700')}><Target size={15} aria-hidden="true"/> {target?'Objetivo de aprendizaje · Tema '+target.topicNumber:'Objetivo de aprendizaje'}</p>
        <h3 className="text-xl font-black tracking-tight sm:text-2xl">{targetLabel??plan?.title??(target?'Reforzar el apartado recomendado del tema '+target.topicNumber:heading)}</h3>
        {target&&journey?.kind==='focus'&&<p className={'text-xs '+muted}>Refuerzo {journey.round}/2</p>}
        {plan?.kind==='study'&&plan.gold.intervention&&<p className={'max-w-3xl text-sm leading-relaxed '+muted}>{plan.gold.intervention.basis==='family_errors'?'He detectado errores recientes en '+plan.gold.intervention.failures+' variantes independientes del mismo conocimiento.':'He detectado una dificultad recurrente: la misma pregunta se ha respondido incorrectamente en '+plan.gold.intervention.failures+' sesiones consecutivas.'} Revisaremos el conocimiento y después comprobaremos tu comprensión.</p>}
        {plan?.kind==='study'&&plan.gold.intervention?.diagnosis&&<p className={'text-sm '+muted}><strong>{plan.gold.intervention.diagnosis.label}.</strong> {plan.gold.intervention.diagnosis.instruction}</p>}
        {!dark&&plan?.kind==='practice'&&<p className={'text-sm '+muted}>{plan.description} · {plan.theory.length} preguntas propuestas</p>}
       </div>
       <div className={dark?'rounded-2xl border border-white/10 bg-white/[0.04] p-4':'rounded-xl border border-indigo-200 bg-white p-3'}>
         <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider">Tu itinerario personalizado</p><p className={'text-xs '+muted}>{journey?'Guardado en tu cuenta':'Propuesta · se guardará al empezar'}</p></div>
         <ol aria-label="Fases de tu itinerario" className={dark?'grid gap-2 sm:grid-cols-5':'space-y-1.5'}>
          {steps.map((step,i)=>{
           const current=step.status==='current',done=step.status==='done',scheduled=step.status==='scheduled';
           const Icon=done?CheckCircle2:scheduled?CalendarClock:current?Target:Circle;
           return <li key={step.label} aria-current={current?'step':undefined} className={'flex items-start gap-2 rounded-xl p-2.5 '+(dark?'sm:flex-col ':'')+(current?(dark?'border border-indigo-400/50 bg-indigo-400/15':'border border-indigo-300 bg-indigo-50'):(dark?'border border-white/5':'border border-transparent'))}>
            <Icon size={18} aria-hidden="true" className={'mt-0.5 shrink-0 '+(done?(dark?'text-emerald-300':'text-emerald-700'):current||scheduled?(dark?'text-indigo-200':'text-indigo-700'):muted)}/>
            <div className="min-w-0"><p className="text-xs font-semibold">{i+1}. {step.label}</p><p className={'mt-1 text-[11px] leading-snug '+muted}>{step.detail}</p></div>
           </li>;
          })}
         </ol>
         <p className={'mt-3 text-[11px] '+muted}>Estas fases indican el recorrido de la sesión, no un porcentaje de dominio del temario.</p>
       </div>
     </>}
</>;
 return <section aria-label={dark?'Tu sesión de hoy':'Continuación GOLD-LEARNING'} className={dark?'overflow-hidden rounded-3xl border border-indigo-400/20 bg-[#101123] text-white shadow-sm':'rounded-2xl border border-indigo-200 bg-indigo-50/80 text-slate-900'}>
   <div className={dark?'border-b border-white/10 bg-white/[0.03] px-4 py-3 sm:px-5':'border-b border-indigo-200 px-4 py-3'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
     <div className="flex min-w-0 items-center gap-3">
       <span className={dark?'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-400/15 text-indigo-200':'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700'}><Brain size={23} aria-hidden="true"/></span>
       <div><h2 className={dark?'text-sm font-bold tracking-tight':'text-base font-black tracking-tight sm:text-lg'}>GOLD-LEARNING</h2><p className={'text-xs '+muted}>{dark?'Tu profesor personal':'Tu profesor personal · Aprendizaje guiado'}</p></div>
     </div>

    </div>
   </div>
   <div className={dark?'space-y-3 p-4 sm:p-5':'space-y-3 p-4'}>
   {busy&&<p role="status" className={'text-xs '+muted}>Preparando el siguiente paso…</p>}
   {error&&<div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3"><p role="alert" className="mb-2 text-sm">No hemos podido continuar el itinerario. Tu progreso guardado se conserva.</p>{btn('Reintentar','refresh',true)}</div>}
   {surface==='results'&&disabled?<p role="status" className="text-sm">Guardando las respuestas antes de decidir el siguiente paso…</p>:
    !model&&!error?<p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Preparando tu itinerario…</p>:
    surface==='results'&&!matchingResult?<div className="space-y-2"><p className="text-sm">Vuelve a tu itinerario para recuperar la recomendación actual.</p><button type="button" className={primary} onClick={onReturn}>Volver a mi aprendizaje</button></div>:
    model&&!error?<>
     {surface==='results'&&feedback&&<p role="status" className="text-xs text-slate-300">Respuestas confirmadas</p>}
     {dark&&dailyPlan&&<p role="status" className="text-xs text-slate-300">{dailyPlan.estimatedCompletedMinutes>=dailyPlan.budgetMinutes?'Objetivo de hoy cumplido':'Hoy seguimos avanzando'}</p>}
     {!dark&&itinerary}
     <div className={dark?'rounded-2xl border border-indigo-400/20 bg-[#1a1b32] p-4 sm:p-5':'space-y-2'}>
       <p className={'mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest '+(dark?'text-indigo-200':'text-indigo-700')}><ClipboardCheck size={15} aria-hidden="true"/>Tu siguiente paso</p>
       {journey?<div className="space-y-3">
        {journey.phase==='reading'&&<>
          <h3 className="font-bold">{surface==='manual'?'Paso 2 · Estudio dirigido':'Repasa antes de practicar'}</h3>
          <p className={'text-sm '+muted}>{dark?'Retoma el apartado guardado para reforzar este conocimiento.':surface==='manual'?'Revisa el apartado señalado. Cuando estés preparado, comprobaremos lo aprendido con preguntas relacionadas.':'Continúa por el apartado guardado. Después te acompañaré directamente a la comprobación.'}</p>
          {dark&&<p className="text-xs text-slate-300">Lectura · Tema {journey.topic_number}</p>}
          <div className="flex flex-wrap gap-2">{surface==='manual'?btn('He revisado el apartado · Comprobar aprendizaje','review'):btn(dark?'Retomar lectura':'Estudiar apartado recomendado','study')}{btn('Aplazar lectura y practicar','defer',true)}</div>
        </>}
        {(journey.phase==='ready'||journey.phase==='practicing')&&<>
          <h3 className="font-bold">{dark?'Retoma tu práctica':journey.phase==='ready'?'Paso 3 · Práctica preparada':'Paso 3 · Práctica pendiente'}</h3>
          <p className={'text-sm '+muted}>{journey.question_ids.length} preguntas asignadas. {surface==='results'&&!emptySubmission?'El servidor aún no ha confirmado las respuestas. Comprueba la sincronización antes de avanzar.':'Tu bloque permanece guardado. Puedes continuar sin buscar otro test.'}</p>
          <div className="flex flex-wrap gap-2">{surface!=='results'||emptySubmission?btn('Continuar práctica','launch'):btn(syncFailed?'Reintentar sincronización':'Comprobar resultados guardados','refresh')}{surface!=='results'&&journey.phase==='practicing'&&btn('Comprobar resultados guardados','refresh',true)}</div>
        </>}
        {feedback&&<>
          {dark?<><h3 className="text-xl font-bold">{surface==='results'?'Seguimos aprendiendo':'Sigamos con tu aprendizaje'}</h3><p className="text-sm text-slate-300">{journey.kind==='focus'&&!allCorrect&&journey.round===1?'Vamos a reforzar lo que todavía necesita práctica.':'Tus respuestas nos ayudan a preparar el siguiente paso.'}</p></>:feedbackDetails}
          {btn(journey.kind==='focus'&&!allCorrect&&journey.round===1?(focusOutcome==='correct'?'Reforzar el apartado':'Reforzar este conocimiento'):surface==='results'?'Continuar aprendiendo':'Siguiente objetivo','advance')}
        </>}
        {['invalidated','closed'].includes(journey.phase)&&<><p className="text-sm">El material o el itinerario ha cambiado. Prepararemos el siguiente paso sin utilizar preguntas excluidas.</p>{surface==='coach'?btn('Actualizar itinerario','refresh'):<button className={primary} type="button" onClick={onReturn}>Volver a mi aprendizaje</button>}</>}
       </div>:plan&&<div className="space-y-3">
        <h3 className="text-xl font-bold sm:text-2xl">{dark&&['study','practice'].includes(plan.kind)?(plan.gold.planner?.additionalMode?'Sigamos aprendiendo':plan.kind==='study'?'Vamos a repasar un concepto':'Tu próxima práctica'):plan.title}</h3>
        <p className={'text-sm '+muted}>{plan.kind==='study'?'Revisaremos el apartado que necesitas reforzar antes de practicar.':plan.kind==='practice'?(nextBlock?.kind==='repair'?'Vamos a reforzar algunos conceptos que necesitan práctica.':nextBlock?.kind==='review'?'Recordaremos conocimientos que ya toca repasar.':'Avanzaremos con conocimientos menos trabajados.'):plan.description}</p>
        {dark&&['study','practice'].includes(plan.kind)&&<p className="text-xs text-slate-300">{plan.kind==='study'?'Lectura y comprobación':plan.theory.length+' preguntas'}{nextBlock?.topicNumbers.length?' · '+(nextBlock.topicNumbers.length===1?'Tema ':'Temas ')+nextBlock.topicNumbers.join(', '):target?' · Tema '+target.topicNumber:''}{nextBlock?' · '+nextBlock.estimatedMinutes+' min aprox.':''}</p>}
        {plan.gold.planner?.additionalMode&&['study','practice'].includes(plan.kind)?<>
          {btn('Continuar aprendiendo','begin')}
         </>:plan.kind==='study'?btn(dark?'Empezar lectura':'Estudiar apartado recomendado','begin'):plan.kind==='practice'?btn(dark?'Empezar':plan.gold.planner?'Comenzar bloque':'Comenzar aprendizaje','begin'):btn('Comprobar disponibilidad','refresh',true)}
        {!dark&&['study','practice'].includes(plan.kind)&&<p className={'text-xs '+muted}>El bloque se guarda al comenzar. El plan de hoy se reajusta con tus respuestas sincronizadas.</p>}
       </div>}
     </div>

     {dark?<details className="rounded-xl border border-white/10">
       <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold text-indigo-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">{surface==='results'?'Ver seguimiento del aprendizaje':'Ver mi progreso'}</summary>
       <div className="space-y-4 border-t border-white/10 p-3 sm:p-4">
         {dailyPlan&&<GoldDailyPlanSummary plan={dailyPlan} active={!!journey}/>}
{itinerary}
         {feedback&&feedbackDetails}
     {dark&&plan?.gold.knowledge&&<div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300" aria-label="Estado de tus conocimientos">
       <span>{plan.gold.knowledge.difficulty} con dificultades</span><span>{plan.gold.knowledge.reviewDue} repasos vencidos según tu historial</span><span>{plan.gold.knowledge.unseen} sin evaluar</span>
       <span title="Evidencias independientes de reconocimiento y aplicación separadas en el tiempo; no certifican dominio">{plan.gold.knowledge.variedSpaced} con evidencia variada y espaciada</span>
     </div>}
     {dark&&plan?.gold.memory&&<div className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300" aria-label="Memoria de aprendizaje">
       <p className="font-semibold text-indigo-200">Memoria de aprendizaje</p>
       <p>{plan.gold.memory.due} familias pendientes de repaso · {plan.gold.memory.scheduled} con revisión futura · {plan.gold.memory.deferred} aplazadas por el itinerario.</p>
       {plan.kind==='practice'&&plan.gold.memory.selectedDue>0&&<p className="mt-1">Este bloque incluye {plan.gold.memory.selectedDue} repasos vencidos.</p>}
       {plan.gold.memory.nextReviewAt!==null&&<p className="mt-1">Próxima revisión calculada: {new Date(plan.gold.memory.nextReviewAt).toLocaleDateString('es-ES')}.</p>}
       <p className="mt-1 opacity-80">Basado en respuestas sincronizadas. No certifica dominio.</p>
     </div>}
     {dark&&journey&&<p className={'flex items-center gap-2 text-xs '+muted}><BookOpen size={15} aria-hidden="true"/> Tu objetivo seguirá guardado aunque cambies de pantalla o vuelvas al entrenador habitual.</p>}

       </div>
     </details>:null}
    </>:null}
   </div>
        {dark&&onMinutes&&<details className="mx-4 mb-3 text-xs sm:mx-5"><summary className="cursor-pointer py-2 text-slate-300 focus-visible:outline focus-visible:outline-2">Objetivo diario</summary><div className="space-y-1 py-2"><label className="flex items-center gap-2 text-xs text-slate-300">Objetivo de hoy <select aria-label="Tiempo del plan diario" value={minutes} onChange={e=>setGoal({userId,minutes:Number(e.target.value) as DailyDuration})} disabled={blocked||!!journey} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label><p className="text-[10px] text-slate-400">{goalStored?'Objetivo guardado en este navegador.':'No se ha podido guardar el objetivo en este navegador.'}</p></div></details>}
 </section>;
}
