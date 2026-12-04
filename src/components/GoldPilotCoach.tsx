import {useEffect,useRef,useState} from 'react';
import {BookOpen,Loader2} from 'lucide-react';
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
};
type Model={journey:GoldJourney|null;plan:GoldCoachPlan|null};
const primary='rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50';
const secondary='rounded-xl border border-indigo-300/50 px-4 py-2 text-sm font-semibold text-inherit disabled:opacity-50';

export default function GoldPilotCoach({userId,minutes,onMinutes,disabled,onGoldStart,onStudy,onReturn,surface='coach',manual,expectedJourneyId,expectedSessionId,syncFailed=false,emptySubmission=false}:Props){
 const contextKey=JSON.stringify([userId,minutes,surface,manual?.topicNumber,manual?.versionId,manual?.anchor,expectedJourneyId,expectedSessionId]);
 const contextRef=useRef(contextKey);contextRef.current=contextKey;
 const [loaded,setLoaded]=useState<{key:string;model:Model}|null>(null);
 const model=loaded?.key===contextKey?loaded.model:null;
 const journey=model?.journey??null,plan=model?.plan??null;
 const [error,setError]=useState(false),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const alive=useRef(false),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   let active=true;setLoaded(null);setError(false);
   if(surface==='results'&&disabled)return ()=>{active=false;};
   const task=surface==='coach'?loadGuidedGoldCoach(userId,minutes):
     getGoldJourney(userId).then(s=>({journey:s.journey,plan:null}));
   void task.then(m=>{if(active)setLoaded({key:contextKey,model:m});},()=>{if(active)setError(true);});
   return()=>{active=false;};
 },[userId,minutes,contextKey,retry,surface,disabled]);
 const live=()=>alive.current&&contextRef.current===contextKey;
 const update=(j:GoldJourney|null,p:GoldCoachPlan|null=null)=>{if(live())setLoaded({key:contextKey,model:{journey:j,plan:p}});};
 const goStudy=async(j:GoldJourney)=>{
   const m=await verifyGoldManual(userId,j);
   if(live())onStudy(m.topicNumber,m.anchor);
 };
 const launch=async(j:GoldJourney)=>{
   const result=await launchGoldJourney(userId,j);
   if(!live())return;
   update(result.journey);
   if(result.launch){
     if(onGoldStart)onGoldStart(result.launch);
     else throw Error('Práctica guiada no disponible.');
   }
 };
 const act=async(action:'begin'|'study'|'review'|'defer'|'launch'|'advance'|'refresh')=>{
   if(disabled||lock.current)return;
   lock.current=true;setBusy(true);setError(false);
   try{
     if(action==='refresh'){
       if(surface==='results'||journey?.phase==='practicing')await import('../lib/quantia/sessionStatsApi').then(m=>m.retryPendingPracticeSessionsInCloud(userId));
       if(live())setRetry(n=>n+1);
       return;
     }
     if(action==='begin'&&plan){
       // Re-evaluate the recommendation before accepting it; no hidden change of objective.
       const fresh=await loadGuidedGoldCoach(userId,minutes);
       if(!live())return;
       if(fresh.journey){update(fresh.journey);return;}
       if(!fresh.plan||fresh.plan.kind!==plan.kind||fresh.plan.gold.intervention?.key!==plan.gold.intervention?.key){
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
       if(surface==='results'&&onReturn){onReturn();return;}
       setRetry(n=>n+1);
     }
   }catch{if(live())setError(true);}
   finally{lock.current=false;if(live())setBusy(false);}
 };
 const matchingManual=!!journey&&sameGoldManual(journeyManual(journey),manual??null);
 const matchingResult=!!journey&&journey.id===expectedJourneyId&&journey.session_id===expectedSessionId;
 if(surface==='manual'&&(!model||!matchingManual||!journey||!['reading','ready','practicing'].includes(journey.phase)))return null;
 const blocked=disabled||busy;
 const btn=(text:string,action:Parameters<typeof act>[0],secondaryButton=false)=><button type="button" disabled={blocked} className={secondaryButton?secondary:primary} onClick={()=>void act(action)}>{text}</button>;
 const feedback=journey?.phase==='feedback'&& (surface!=='results'||matchingResult);
 const allCorrect=!!journey&&journey.correct_count===journey.question_ids.length;
 const feedbackText=allCorrect?'Has respondido correctamente todas las preguntas de este bloque. Es una evidencia favorable, no una certificación de dominio.': 'Todavía quedan dificultades o preguntas sin responder. El resultado orientará el próximo refuerzo.';
 return <section aria-label={surface==='coach'?'Tu sesión de hoy':'Continuación GOLD-LEARNING'} className={surface==='coach'?'rounded-2xl border border-indigo-400/20 bg-[#0a0a1a] p-5 text-white':'rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-slate-900'}>
   <div className="flex flex-wrap items-center justify-between gap-2">
     <h2 className="flex items-center gap-2 text-sm font-bold"><BookOpen size={17}/>GOLD-LEARNING · Tu profesor personal</h2>
     {surface==='coach'&&onMinutes&&<label className="flex items-center gap-2 text-xs">Tiempo por sesión <select aria-label="Tiempo por sesión" value={minutes} onChange={e=>onMinutes(Number(e.target.value) as DailyDuration)} disabled={blocked} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>}
   </div>
   {error&&<div className="mt-2"><p role="alert" className="text-sm">No hemos podido continuar el itinerario. Tu progreso guardado se conserva.</p>{btn('Reintentar','refresh',true)}</div>}
   {surface==='results'&&disabled?<p role="status" className="mt-2 text-sm">Guardando las respuestas antes de decidir el siguiente paso…</p>:
    !model&&!error?<p role="status" className="mt-3 flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Preparando tu itinerario…</p>:
    surface==='results'&&!matchingResult?<div className="mt-2 space-y-2"><p className="text-sm">Vuelve a tu itinerario para recuperar la recomendación actual.</p><button type="button" className={primary} onClick={onReturn}>Volver a mi aprendizaje</button></div>:
    journey?<div className="mt-3 space-y-2">
      {journey.kind==='focus'&&<p className="text-xs font-semibold">Objetivo · Tema {journey.topic_number} · Refuerzo {journey.round}/2</p>}
      {journey.phase==='reading'&&<>
        <h3 className="font-bold">{surface==='manual'?'Paso 2 · Estudio dirigido':'Repasa antes de practicar'}</h3>
        <p className="text-sm">{surface==='manual'?'Revisa el apartado señalado. Cuando estés preparado, comprobaremos lo aprendido con preguntas relacionadas.':'El profesor ha guardado un conocimiento que necesita refuerzo. Continúa por el apartado recomendado.'}</p>
        <div className="flex flex-wrap gap-2">{surface==='manual'?btn('He revisado el apartado · Comprobar aprendizaje','review'):btn('Estudiar apartado recomendado','study')}{btn('Aplazar lectura y practicar','defer',true)}</div>
      </>}
      {(journey.phase==='ready'||journey.phase==='practicing')&&<>
        <h3 className="font-bold">{journey.phase==='ready'?'Paso 3 · Práctica preparada':'Paso 3 · Práctica pendiente'}</h3>
        <p className="text-sm">{journey.question_ids.length} preguntas asignadas. {surface==='results'&&!emptySubmission?'El servidor aún no ha confirmado las respuestas. Comprueba la sincronización antes de avanzar.':'Tu bloque permanece guardado. Puedes continuar sin buscar otro test.'}</p>
        <div className="flex flex-wrap gap-2">{surface!=='results'||emptySubmission?btn('Continuar práctica','launch'):btn(syncFailed?'Reintentar sincronización':'Comprobar resultados guardados','refresh')}{surface!=='results'&&journey.phase==='practicing'&&btn('Comprobar resultados guardados','refresh',true)}</div>
      </>}
      {feedback&&<>
        <h3 className="font-bold">Paso 4 · Comprobación del aprendizaje</h3>
        <p className="text-xl font-black tabular-nums">{journey.correct_count??0}/{journey.question_ids.length} aciertos confirmados</p>
        <p className="text-xs">{journey.answered_count??0} respuestas guardadas de {journey.question_ids.length} asignadas.</p>
        <p className="text-sm">{feedbackText}</p>
        {journey.revisit_after&&<p className="text-xs">Revisión prevista: {new Date(journey.revisit_after).toLocaleDateString('es-ES')}.</p>}
        {btn(journey.kind==='focus'&&!allCorrect&&journey.round===1?'Reforzar este conocimiento':'Siguiente objetivo','advance')}
      </>}
      {['invalidated','closed'].includes(journey.phase)&&<><p className="text-sm">El material o el itinerario ha cambiado. Prepararemos el siguiente paso sin utilizar preguntas excluidas.</p>{surface==='coach'?btn('Actualizar itinerario','refresh'): <button className={primary} type="button" onClick={onReturn}>Volver a mi aprendizaje</button>}</>}
    </div>:plan&&<div className="mt-3 space-y-2">
      <h3 className="text-lg font-black">{plan.title}</h3><p className="text-sm">{plan.description}</p>
      {plan.kind==='study'?btn('Estudiar apartado recomendado','begin'):plan.kind==='practice'?btn('Comenzar aprendizaje','begin'):null}
      <p className="text-xs opacity-80">El itinerario se guarda al comenzar. Podrás retomarlo aunque cierres la aplicación.</p>
    </div>}
 </section>;
}
