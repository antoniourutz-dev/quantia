import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,BookOpen,Route,ClipboardCheck,Loader2,Target} from 'lucide-react';
import GoldTeachingSupport from './GoldTeachingSupport';
import {GoldAiDuePanel} from './GoldAiTutorPanel';
import {goldAiUiEnabled} from '../lib/goldAiTutorApi';
import GoldDailyPlanSummary from './GoldDailyPlanSummary';
import GoldKnowledgeMapPanel from './GoldKnowledgeMapPanel';
import GoldReviewPanel from './GoldReviewPanel';
import {isGoldExamDay,type GoldReviewOverview} from '../lib/goldReview';
import type {GoldKnowledgeMap,GoldMapFilter} from '../lib/goldKnowledgeMap';
import type {GoldDailyPlan} from '../lib/goldDailyPlanner';
import {readGoldPlannerGoal,saveGoldPlannerGoal} from '../lib/goldPlannerGoal';
import {goldConfirmedFocusOutcome} from '../lib/goldTeaching';
import type {GoldLearningContinuity,GoldSurface} from '../lib/goldLearningContinuity';
import type {DailyDuration} from '../lib/dailyDuration';
import type {Question} from '../types';
import type {GoldCoachPlan,GoldPlanItem,GoldTopicChoice,GoldSectionChoice} from '../lib/goldCoachPlan';
import {readGoldStudySelection,saveGoldStudySelection,goldStudyOptions,matchesGoldScopedPlan,type GoldStudySelection} from '../lib/goldStudyScope';
import {getGoldJourney,loadGuidedGoldCoach,beginGoldJourney,verifyGoldManual,verifyGoldRouteManual,reviewGoldJourney,launchGoldJourney,advanceGoldJourney,journeyManual,sameGoldManual,type GoldJourney,type GoldLaunchCallback,type GoldReaderContext} from '../lib/goldJourneyApi';

type Props={
 userId:string;minutes:DailyDuration;onMinutes?:(n:DailyDuration)=>void;disabled:boolean;
 onStart?:(questions:Question[],title:string)=>void;onGoldStart?:GoldLaunchCallback;
 onStudy:(topic:number,anchor:string,versionId?:string)=>void;onReturn?:()=>void;continuous?:boolean;
 surface?:'coach'|'manual'|'results';manual?:GoldReaderContext;
 expectedJourneyId?:string;expectedSessionId?:string;syncFailed?:boolean;emptySubmission?:boolean;
 continuity?:GoldLearningContinuity;prepareSurface?:(surface:GoldSurface)=>Promise<void>;modeControl?:ReactNode;
};
type Model={journey:GoldJourney|null;plan:GoldCoachPlan<GoldPlanItem>|null;dailyPlan?:GoldDailyPlan;topicChoices?:GoldTopicChoice[];sectionChoices?:GoldSectionChoice[];knowledgeMap?:GoldKnowledgeMap;reviewOverview?:GoldReviewOverview};
type Action='begin'|'study'|'review'|'defer'|'launch'|'advance'|'refresh'|'read';
const primary='q-button q-button--primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm';
const secondary='q-button q-button--secondary inline-flex items-center justify-center px-3 py-2 text-xs';

/** Keep the action's name and dimensions stable while the server prepares its destination. */
function GoldActionButton({label,accessibleLabel,pending,disabled,className,onClick}:{label:string;accessibleLabel?:string;pending:boolean;disabled:boolean;className:string;onClick:()=>void}){
 return <button type="button" aria-label={accessibleLabel??label} aria-busy={pending||undefined} data-pending={pending||undefined} disabled={disabled} onClick={onClick} className={'gold-action relative min-w-[10rem] max-w-full '+className}>
  <span aria-hidden="true" className={'inline-flex items-center justify-center gap-2 '+(pending?'invisible':'')}>{label}<ArrowRight size={16}/></span>
  {pending&&<span aria-hidden="true" className="absolute inset-0 inline-flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin motion-reduce:animate-none"/>Preparando…</span>}
 </button>;
}

function GoldResultPending({saving}:{saving:boolean}){
 return <>
  <p role="status" className="text-xs text-slate-600">{saving?'Guardando respuestas…':'Preparando tu itinerario…'}</p>
  <div aria-hidden="true" className="rounded-xl border border-slate-200 bg-slate-50 p-4">
   <div className="mb-5 h-3 w-32 rounded bg-slate-100"/>
   <div className="mb-3 h-6 w-4/5 rounded bg-slate-100"/>
   <div className="mb-2 h-3 w-full rounded bg-slate-100"/>
   <div className="mb-5 h-3 w-3/4 rounded bg-slate-100"/>
   <div className="h-12 w-4/5 rounded-xl bg-indigo-400/20"/>
  </div>
  <div aria-hidden="true" className="min-h-11 rounded-xl border border-slate-200"/>
 </>;
}

export default function GoldPilotCoach({userId,minutes:initialMinutes,onMinutes,disabled,onGoldStart,onStudy,onReturn,surface='coach',manual,expectedJourneyId,expectedSessionId,syncFailed=false,emptySubmission=false,continuity,prepareSurface,modeControl,continuous=false}:Props){
 const [scopeChoice,setScopeChoice]=useState<{userId:string;scope:GoldLearningContinuity|undefined;selection:GoldStudySelection}|null>(null);
 const selection=scopeChoice?.userId===userId&&scopeChoice.scope===continuity?scopeChoice.selection:
   continuity?continuity.studySelection(userId):readGoldStudySelection(userId);
 const {topicNumber,epigraph,anchor,reviewOnly,examDay}=selection;
 const [scopeStored,setScopeStored]=useState(true);
 const [mapExpanded,setMapExpanded]=useState(false);
 const [mapFilter,setMapFilter]=useState<GoldMapFilter>('all');
 const [calendarExpanded,setCalendarExpanded]=useState(false);
 const [toolsExpanded,setToolsExpanded]=useState(false);
 const [catalog,setCatalog]=useState<{userId:string;scope:GoldLearningContinuity|undefined;choices:GoldTopicChoice[]}|null>(null);
 const topicChoices=catalog?.userId===userId&&catalog.scope===continuity?catalog.choices:undefined;
 const [detailCatalog,setDetailCatalog]=useState<{userId:string;scope:GoldLearningContinuity|undefined;topicNumber:number;choices:GoldSectionChoice[]}|null>(null);
 const sectionChoices=detailCatalog?.userId===userId&&detailCatalog.scope===continuity&&detailCatalog.topicNumber===topicNumber?detailCatalog.choices:undefined;
 const selectedSection=sectionChoices?.find(s=>s.epigraph===epigraph);
 const scopeOptions=goldStudyOptions(selection);
 const [goal,setGoal]=useState<{userId:string;minutes:DailyDuration}|null>(null);
 const minutes=goal?.userId===userId?goal.minutes:readGoldPlannerGoal(userId,initialMinutes);
 const [goalStored,setGoalStored]=useState(true);
 useEffect(()=>{if(surface==='coach')setGoalStored(saveGoldPlannerGoal(userId,minutes));},[userId,minutes,surface]);
 const contextKey=JSON.stringify([userId,minutes,surface,manual?.topicNumber,manual?.versionId,manual?.anchor,expectedJourneyId,expectedSessionId,topicNumber,epigraph,anchor,reviewOnly,examDay]);
 const contextRef=useRef(contextKey);contextRef.current=contextKey;
 const continuityRef=useRef(continuity);continuityRef.current=continuity;
 const [loaded,setLoaded]=useState<{key:string;scope:GoldLearningContinuity|undefined;model:Model}|null>(()=>{
   const saved=continuity?.snapshot();return saved?{key:contextKey,scope:continuity,model:{journey:saved,plan:null}}:null;
 });
 const [validatedKey,setValidatedKey]=useState<string|null>(null);
 const [refreshing,setRefreshing]=useState(true);
 const model=loaded?.key===contextKey&&loaded.scope===continuity?loaded.model:null;
 const journey=model?.journey??null,plan=model?.plan??null;
 const [error,setError]=useState(false),[busyAction,setBusyAction]=useState<Action|null>(null),[retry,setRetry]=useState(0);
 const busy=busyAction!==null;
 const [locateFailed,setLocateFailed]=useState(false);
 const alive=useRef(false),lock=useRef(false),forceIndexRefresh=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   let active=true;setRefreshing(true);setValidatedKey(null);setError(false);
   const generation=continuity?.generation();
   if(surface==='results'&&disabled)return ()=>{active=false;};
   let resumed=false;
   const publish=(m:Model)=>{
     if(!active)return false;
     if(continuity&&continuity.generation()!==generation){setLoaded(null);setError(true);setRefreshing(false);return false;}
     const j=continuity?continuity.remember(m.journey,generation):m.journey;
     const choices=m.topicChoices??m.plan?.gold.topicChoices;
     if(choices!==undefined)setCatalog({userId,scope:continuity,choices});
     const details=m.sectionChoices??m.plan?.gold.sectionChoices;
     if(details!==undefined&&topicNumber!==null)setDetailCatalog({userId,scope:continuity,topicNumber,choices:details});
     setLoaded({key:contextKey,scope:continuity,model:{journey:j,plan:m.plan,dailyPlan:m.dailyPlan??m.plan?.gold.planner,knowledgeMap:m.knowledgeMap??m.plan?.gold.knowledgeMap,reviewOverview:m.reviewOverview??m.plan?.gold.reviewOverview}});
     setValidatedKey(contextKey);setRefreshing(false);return true;
   };
   const freshIndex=forceIndexRefresh.current;forceIndexRefresh.current=false;
   const task=surface==='coach'?loadGuidedGoldCoach(userId,minutes,{...goldStudyOptions({topicNumber,epigraph,anchor,reviewOnly,examDay}),freshIndex,includeKnowledgeMap:true,onSavedJourney:j=>{
     resumed=publish({journey:j,plan:null});
   }}):getGoldJourney(userId).then(s=>({journey:s.journey,plan:null}));
   void task.then(m=>{
     if(!active)return;
     const dailyPlan='dailyPlan' in m?m.dailyPlan:m.plan?.gold.planner;
     const choices='topicChoices' in m?m.topicChoices:m.plan?.gold.topicChoices;
     const details='sectionChoices' in m?m.sectionChoices:m.plan?.gold.sectionChoices;
     const knowledgeMap='knowledgeMap' in m?m.knowledgeMap:m.plan?.gold.knowledgeMap;
     const reviewOverview='reviewOverview' in m?m.reviewOverview:m.plan?.gold.reviewOverview;
     if(!resumed){publish({journey:m.journey,plan:m.plan,dailyPlan,topicChoices:choices,sectionChoices:details,knowledgeMap,reviewOverview});return;}
     // An overview finishing after a transition must never restore old state.
     if(continuity&&continuity.generation()!==generation)return;
     const returned=m.journey;
     if(choices!==undefined)setCatalog({userId,scope:continuity,choices});
     else setCatalog(null);
     if(details!==undefined&&topicNumber!==null)setDetailCatalog({userId,scope:continuity,topicNumber,choices:details});
     else if(topicNumber!==null)setDetailCatalog(null);
     if((dailyPlan||knowledgeMap||reviewOverview)&&returned)setLoaded(current=>{
       const j=current?.model.journey;
       if(!current||current.key!==contextKey||current.scope!==continuity||!j||
         j.id!==returned.id||j.phase!==returned.phase||j.session_id!==returned.session_id)return current;
       return {...current,model:{...current.model,dailyPlan,knowledgeMap,reviewOverview}};
     });
   },()=>{
     if(!active)return;
     continuity?.clear();setLoaded(null);setCatalog(null);setDetailCatalog(null);setError(true);setRefreshing(false);
   });
   return()=>{active=false;};
 },[userId,minutes,contextKey,retry,surface,disabled,continuity,topicNumber,epigraph,anchor,reviewOnly,examDay]);
 const renderGeneration=continuity?.generation();
 const live=()=>alive.current&&contextRef.current===contextKey&&continuityRef.current===continuity&&continuity?.generation()===renderGeneration;
 const update=(j:GoldJourney|null,p:GoldCoachPlan<GoldPlanItem>|null=null)=>{
   if(live())setLoaded({key:contextKey,scope:continuity,model:{journey:continuity?continuity.remember(j):j,plan:p,dailyPlan:p?.gold.planner??model?.dailyPlan,knowledgeMap:p?.gold.knowledgeMap??model?.knowledgeMap,reviewOverview:p?.gold.reviewOverview??model?.reviewOverview}});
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
   if(live()){continuity?.remember(j);if(continuous)onStudy(m.topicNumber,m.anchor,m.versionId);else onStudy(m.topicNumber,m.anchor);}
 };
 const launch=async(j:GoldJourney)=>{
   const result=await launchGoldJourney(userId,j);
   if(!live())return;
   continuity?.remember(result.journey);
   if(result.launch){
     await prepareSurface?.('practice');
     if(!live())return;
     if(onGoldStart)onGoldStart(result.launch);
     else throw Error('Práctica guiada no disponible.');
   }else update(result.journey);
 };
 // Continue from the confirmed previous block. Only omit a repeated reading
 // when the same published section was actually reviewed and the previous
 // block was entirely correct. A repair still presents its study material.
 const enterNext=async(next:GoldJourney,previous:GoldJourney)=>{
   if(!live())return;
   continuity?.remember(next);
   if(next.phase==='reading'){
     const target=journeyManual(next),prior=journeyManual(previous);
     if(next.round===1&&previous.correct_count===previous.question_ids.length&&target&&sameGoldManual(prior,target)&&
       (previous.reviewed_at||continuity?.wasReviewed(target))){
       if(previous.reviewed_at)continuity?.recordReviewed(target);
       await verifyGoldManual(userId,next);
       if(!live())return;
       // Do not falsely record a second reading of the same source.
       const ready=await reviewGoldJourney(userId,next.id,false);
       if(!live())return;
       continuity?.remember(ready);await launch(ready);
     }else await goStudy(next);
   }else if(next.phase==='ready'||next.phase==='practicing')await launch(next);
   else if(onReturn)onReturn();else update(next);
 };
 const act=async(action:Action)=>{
   if(disabled||lock.current||(action!=='refresh'&&(!model||refreshing||validatedKey!==contextKey)))return;
   lock.current=true;setBusyAction(action);setError(false);
   try{
     if(action==='refresh'){
       if(surface==='results'||journey?.phase==='practicing')await import('../lib/quantia/sessionStatsApi').then(m=>m.retryPendingPracticeSessionsInCloud(userId));
       if(live()){forceIndexRefresh.current=true;setRefreshing(true);setValidatedKey(null);setRetry(n=>n+1);}
       return;
     }
     if((action==='begin'||action==='read')&&plan){
       // Re-evaluate the recommendation before accepting it; no hidden change of objective.
       const fresh=await loadGuidedGoldCoach(userId,minutes,{...scopeOptions,includeDailyPlan:false});
       if(!live())return;
       if(fresh.journey){update(fresh.journey);return;}
       if(!fresh.plan||fresh.plan.kind!==plan.kind||fresh.plan.gold.intervention?.key!==plan.gold.intervention?.key||fresh.plan.gold.planner?.signature!==plan.gold.planner?.signature){
         update(null,fresh.plan);return;
       }
       if(action==='read'&&fresh.plan.gold.manual){
         if(!sameGoldManual(plan.gold.manual,fresh.plan.gold.manual)){update(null,fresh.plan);return;}
         const target=await verifyGoldRouteManual(userId,fresh.plan.gold.manual);
         await prepareSurface?.('manual');if(live()){if(continuous)onStudy(target.topicNumber,target.anchor,target.versionId);else onStudy(target.topicNumber,target.anchor);}return;
       }
       const j=await beginGoldJourney(userId,fresh.plan);
       if(!live())return;
       continuity?.remember(j);
       if(!matchesGoldScopedPlan(j,fresh.plan,topicNumber,epigraph,anchor)){update(j);return;}
       if(j.phase==='reading')await goStudy(j);
       else if(j.phase==='ready')await launch(j);
       else update(j);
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
       if(action==='review'){const target=journeyManual(journey);if(target)continuity?.recordReviewed(target);}
       continuity?.remember(next);await launch(next);return;
     }
     if(action==='launch'){await launch(journey);return;}
     if(action==='advance'){
       const state=await advanceGoldJourney(userId,journey.id);
       if(!live())return;
       continuity?.remember(state.journey);
       if(continuous){
         if(state.journey){await enterNext(state.journey,journey);return;}
         const fresh=await loadGuidedGoldCoach(userId,minutes,{...scopeOptions,includeDailyPlan:false});
         if(!live())return;
         if(fresh.journey){
           if(topicNumber===null&&!reviewOnly)await enterNext(fresh.journey,journey);
           else{continuity?.remember(fresh.journey);if(onReturn)onReturn();else update(fresh.journey);}
           return;
         }
         if(fresh.plan&&fresh.plan.gold.route?.stage!=='waiting'&&
           (fresh.plan.kind==='study'||(fresh.plan.kind==='practice'&&fresh.plan.theory.length))){
           const next=await beginGoldJourney(userId,fresh.plan);
           if(live()){
             if(matchesGoldScopedPlan(next,fresh.plan,topicNumber,epigraph,anchor))await enterNext(next,journey);
             else{continuity?.remember(next);if(onReturn)onReturn();else update(next);}
           }
           return;
         }
         if(onReturn)onReturn();else update(null,fresh.plan);
         return;
       }
       if(state.journey?.phase==='reading'){await goStudy(state.journey);return;}
       if(surface==='results'&&onReturn){await prepareSurface?.('coach');if(live())onReturn();return;}
       update(state.journey);setRefreshing(true);setValidatedKey(null);setRetry(n=>n+1);
     }
   }catch{if(live())setError(true);}
   finally{lock.current=false;if(live())setBusyAction(null);}
 };
 const matchingManual=!!journey&&sameGoldManual(journeyManual(journey),manual??null);
 const matchingResult=!!journey&&journey.id===expectedJourneyId&&journey.session_id===expectedSessionId;
 if(surface==='manual'&&error&&!model)return <section aria-label="Continuación GOLD-LEARNING" className="shrink-0 border-t p-2 text-xs" role="alert">No se ha podido verificar el itinerario. <button type="button" disabled={disabled||busy||refreshing} className="font-bold underline" onClick={()=>void act('refresh')}>Reintentar</button></section>;
 if(surface==='manual'&&(!model||!matchingManual||!journey||!['reading','ready','practicing'].includes(journey.phase)))return null;
 const blocked=disabled||busy||!model||refreshing||validatedKey!==contextKey;
 const commitSelection=(next:GoldStudySelection)=>{
   if(blocked||lock.current||error)return;
   if(next.topicNumber===topicNumber&&next.epigraph===epigraph&&next.anchor===anchor&&next.reviewOnly===reviewOnly&&next.examDay===examDay)return;
   const stored=continuity?continuity.selectStudySelection(userId,next):saveGoldStudySelection(userId,next);
   setScopeStored(stored);setScopeChoice({userId,scope:continuity,selection:next});
 };
 const applyScope=(next:GoldStudySelection)=>commitSelection({...next,...(reviewOnly?{reviewOnly}:{}),...(examDay?{examDay}:{})});
 const selectScope=(value:string)=>{
   if(!topicChoices)return;
   const next=value===''?null:Number(value);
   if(next!==null&&!topicChoices.some(t=>t.topicNumber===next))return;
   // The everyday topic selector means learning the whole chosen topic.
   // Advanced scopes and review mode must not silently carry over.
   commitSelection({topicNumber:next,...(examDay?{examDay}:{})});
 };
 const selectEpigraph=(value:string)=>{
   if(topicNumber===null||!sectionChoices)return;
   if(value&&!sectionChoices.some(s=>s.epigraph===value))return;
   applyScope({topicNumber,...(value?{epigraph:value}:{})});
 };
 const selectKnowledge=(value:string)=>{
   if(topicNumber===null||!epigraph||!sectionChoices)return;
   if(value&&!selectedSection?.knowledge.some(k=>k.anchor===value))return;
   applyScope({topicNumber,epigraph,...(value?{anchor:value}:{})});
 };
 const btn=(text:string,action:Action,secondaryButton=false)=>secondaryButton?<button type="button" disabled={action==='refresh'?(disabled||busy||refreshing):blocked} className={secondary} onClick={()=>void act(action)}>{text}</button>:<GoldActionButton label={text} pending={busyAction===action} disabled={action==='refresh'?(disabled||busy||refreshing):blocked} className={primary+(surface==='coach'?' w-full sm:w-auto':'')} onClick={()=>void act(action)}/>;
 // In the manual, reserve only a compact bottom strip. No full itinerary,
 // no oversized heading, no question content competing with reading.
 if(surface==='manual'&&journey&&matchingManual){
   const reading=journey.phase==='reading';
   const label=journey.objective_label??'Apartado recomendado del tema '+journey.topic_number;
   return <section aria-label="Continuación GOLD-LEARNING" data-testid="gold-reader-bar" className="study-reader-chrome z-20 shrink-0 border-t border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] text-[color:var(--sr-text)] shadow-[0_-5px_20px_-14px_rgba(15,23,42,0.4)]">
     <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1.5 sm:px-5 sm:py-2" style={{paddingBottom:'max(0.375rem, env(safe-area-inset-bottom))'}}>
       <div className="min-w-0 flex-1 basis-full sm:basis-0">
         <div className="flex items-center gap-1.5 text-xs font-bold"><Route size={15} aria-hidden="true"/><span>{reading?'Lectura guiada':'Práctica guiada'}</span><span className="sr-only"> · Paso {reading?1:2} de 3</span>
           <span aria-hidden="true" className="ml-1 flex gap-0.5">{[1,2,3].map(n=><span key={n} className={'h-1 w-3 rounded-full '+(n<=(reading?1:2)?'bg-indigo-500':'bg-slate-400/40')}/>)}</span>
         </div>
         <p title={label} className="mt-0.5 truncate text-xs text-[color:var(--sr-muted)]">{label}</p>
       </div>
       <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
         {manual?.onLocate&&<button type="button" className="inline-flex min-h-9 items-center gap-1 px-1 text-xs font-semibold text-[color:var(--sr-accent)] hover:underline" disabled={blocked} onClick={()=>setLocateFailed(!manual.onLocate?.())}><Target size={14} aria-hidden="true"/>Ir al apartado</button>}
         <GoldActionButton label={reading?'Comprobar aprendizaje':'Continuar práctica'} accessibleLabel={reading?'He revisado el apartado · Comprobar aprendizaje':undefined} pending={busy||refreshing} disabled={blocked} onClick={()=>void act(reading?'review':'launch')} className="min-h-10 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"/>
         {reading&&<button type="button" disabled={blocked} onClick={()=>void act('defer')} className="min-h-9 px-1 text-xs text-[color:var(--sr-muted)] hover:underline">Aplazar lectura y practicar</button>}
       </div>
       {reading&&journey.round>=2&&<p className="w-full text-xs font-medium">Esta vez, intenta recuperar la regla de memoria antes de releerla.</p>}
       {busy&&<p role="status" className="sr-only">Preparando el siguiente paso…</p>}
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
 const target=journey?journeyManual(journey):plan?.kind==='study'?plan.gold.manual:null;
 const mainSurface=surface==='coach'||surface==='results';
 const muted='text-slate-600';
 const dailyPlan=model?.dailyPlan??plan?.gold.planner;
 const nextBlock=dailyPlan?.blocks.find(block=>block.id===dailyPlan.nextBlockId);
 const waitingForResult=surface==='results'&&!error&&(disabled||refreshing||validatedKey!==contextKey||!model);
 const stableResult=surface==='results'&&(waitingForResult||feedback);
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
 return <section aria-label={mainSurface?'Tu sesión de hoy':'Continuación GOLD-LEARNING'} className={'q-panel q-gold-surface overflow-hidden text-slate-900'+(surface==='coach'?' q-gold-coach q-daily-plan':surface==='results'?' q-gold-results':'')}>
   {busy&&<p role="status" className="sr-only">Preparando el siguiente paso…</p>}
   <div className="q-gold-header border-b border-slate-200 px-4 py-3 sm:px-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
     <div className="flex min-w-0 items-center gap-3">
       {surface==='coach'?<h2 className="q-title flex items-center gap-2"><BookOpen size={17} aria-hidden="true"/>Tu sesión de hoy</h2>:<h2 className="q-title flex items-center gap-2"><Route size={17} className="text-indigo-600" aria-hidden="true"/>Seguimiento de tu aprendizaje</h2>}
     </div>

    </div>
   </div>
   <div data-testid={surface==='results'?'gold-result-layout':undefined} className={'q-gold-body '+(stableResult?'gold-result-layout ': 'space-y-3 ')+(surface==='results'?'min-h-[22rem] ':'')+(mainSurface?'p-4 sm:p-5':'p-4')}>
   {error&&<div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3"><p role="alert" className="mb-2 text-sm">No hemos podido continuar el itinerario. Tu progreso guardado se conserva.</p>{btn('Reintentar','refresh',true)}</div>}
   {surface==='coach'&&(!error||topicChoices)&&<div className="space-y-2 border-b border-slate-200 pb-3">
      <label className="block text-sm font-bold text-slate-900">
        ¿Qué quieres estudiar?
        <span className="sr-only"> · Recorrido de estudio</span>
        <select aria-label="¿Qué quieres estudiar? · Recorrido de estudio" className="q-control mt-1.5 block min-h-11 w-full min-w-0 px-3 py-2 text-sm font-semibold" value={topicNumber??''} disabled={blocked||error||!topicChoices} onChange={e=>selectScope(e.target.value)}>
          <option value="">Formación integral · Todos los temas</option>
          {topicChoices&&<optgroup label="Estudiar un tema">{topicChoices.map(t=><option key={t.topicNumber} value={t.topicNumber}>{t.title==='Tema '+t.topicNumber?t.title:'Tema '+t.topicNumber+' · '+t.title}</option>)}</optgroup>}
          {topicNumber!==null&&!topicChoices?.some(t=>t.topicNumber===topicNumber)&&<option value={topicNumber}>Tema {topicNumber}</option>}
        </select>
      </label>
      {!topicChoices?<p className="text-xs text-slate-600">{refreshing||!model?'Cargando temas disponibles…':'Los temas no están disponibles en este momento.'}</p>:journey?<p className="text-xs text-slate-600">{topicNumber!==null?'Tema '+topicNumber+' seleccionado. ':''}El cambio se aplicará cuando termine el bloque activo y su posible refuerzo.</p>:null}
      {(epigraph||reviewOnly)&&<div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{reviewOnly?(journey?'Próximo bloque: repaso':'Modo repaso activo'):anchor?'Conocimiento concreto seleccionado':'Apartado seleccionado'}</p>
        <button type="button" className={secondary} disabled={blocked||error} onClick={()=>commitSelection({topicNumber,...(examDay?{examDay}:{})})}>{topicNumber===null?'Continuar formación integral':'Estudiar tema completo'}</button>
      </div>}
      {!scopeStored&&<p role="status" className="text-xs text-slate-600">No se ha podido guardar esta preferencia en el navegador.</p>}
    </div>}
   {waitingForResult?<GoldResultPending saving={disabled}/>:
    !model&&!error?<div role="status" className={'q-gold-pending flex items-center justify-center gap-2 text-sm '+(surface==='coach'?'min-h-16':'min-h-[18rem]')}><Loader2 className="animate-spin motion-reduce:animate-none" size={16} aria-hidden="true"/>Preparando tu itinerario…</div>:
    surface==='results'&&!matchingResult?<div className="space-y-2"><p className="text-sm">Vuelve a tu itinerario para recuperar la recomendación actual.</p><button type="button" className={primary} onClick={onReturn}>Volver a mi aprendizaje</button></div>:
    model&&!error?<>
     {surface==='results'&&feedback&&<p role="status" className="text-xs text-slate-600">Respuestas confirmadas</p>}
     {mainSurface&&dailyPlan&&<p role="status" className="text-xs text-slate-600">{dailyPlan.estimatedCompletedMinutes>=dailyPlan.budgetMinutes?'Objetivo de hoy cumplido':'Hoy seguimos avanzando'}</p>}
     <div key={journey?.phase??plan?.gold.intervention?.key??'next'} className={'gold-flow-enter '+(mainSurface?'q-gold-next':'space-y-2')}>
       {surface!=='coach'&&<p className="mb-2 flex items-center gap-2 text-xs font-semibold text-indigo-700"><ClipboardCheck size={15} aria-hidden="true"/>Tu siguiente paso</p>}
       {journey?<div className="space-y-3">
        {journey.phase==='reading'&&<>
          <h3 className="font-bold">{surface==='manual'?'Paso 2 · Estudio dirigido':'Repasa antes de practicar'}</h3>
          <p className={'text-sm '+muted}>{mainSurface?'Retoma el apartado guardado para reforzar este conocimiento.':surface==='manual'?'Revisa el apartado señalado. Cuando estés preparado, comprobaremos lo aprendido con preguntas relacionadas.':'Continúa por el apartado guardado. Después te acompañaré directamente a la comprobación.'}</p>
          {mainSurface&&<p className="text-xs text-slate-600">Lectura · Tema {journey.topic_number}</p>}
          <div className="flex flex-wrap gap-2">{surface==='manual'?btn('He revisado el apartado · Comprobar aprendizaje','review'):btn(mainSurface?'Retomar lectura':'Estudiar apartado recomendado','study')}{btn('Aplazar lectura y practicar','defer',true)}</div>
        </>}
        {(journey.phase==='ready'||journey.phase==='practicing')&&<>
          <h3 className="font-bold">{mainSurface?'Retoma tu práctica':journey.phase==='ready'?'Paso 3 · Práctica preparada':'Paso 3 · Práctica pendiente'}</h3>
          <p className={'text-sm '+muted}>{journey.question_ids.length} preguntas asignadas. {surface==='results'&&!emptySubmission?'El servidor aún no ha confirmado las respuestas. Comprueba la sincronización antes de avanzar.':'Tu bloque permanece guardado. Puedes continuar sin buscar otro test.'}</p>
          <div className="flex flex-wrap gap-2">{surface!=='results'||emptySubmission?btn('Continuar práctica','launch'):btn(syncFailed?'Reintentar sincronización':'Comprobar resultados guardados','refresh')}{surface!=='results'&&journey.phase==='practicing'&&btn('Comprobar resultados guardados','refresh',true)}</div>
        </>}
        {feedback&&<>
          {mainSurface?<><h3 className="q-daily-title">{surface==='results'?'Seguimos aprendiendo':'Sigamos con tu aprendizaje'}</h3><p className="text-sm text-slate-600">{journey.kind==='focus'&&!allCorrect&&journey.round===1?'Vamos a reforzar lo que todavía necesita práctica.':'Tus respuestas nos ayudan a preparar el siguiente paso.'}</p>{continuous&&surface==='results'&&<p className="text-xl font-bold tabular-nums text-slate-900">{journey.correct_count??0}/{journey.question_ids.length} aciertos en este bloque</p>}</>:feedbackDetails}
          {btn(journey.kind==='focus'&&!allCorrect&&journey.round===1?(focusOutcome==='correct'?'Reforzar el apartado':'Reforzar este conocimiento'):surface==='results'?'Continuar aprendiendo':'Siguiente objetivo','advance')}
           {surface==='results'&&continuous&&onReturn&&<button type="button" className={secondary} disabled={blocked} onClick={onReturn}>Elegir recorrido de estudio</button>}
        </>}
        {['invalidated','closed'].includes(journey.phase)&&<><p className="text-sm">El material o el itinerario ha cambiado. Prepararemos el siguiente paso sin utilizar preguntas excluidas.</p>{surface==='coach'?btn('Actualizar itinerario','refresh'):<button className={primary} type="button" onClick={onReturn}>Volver a mi aprendizaje</button>}</>}
       </div>:plan&&<div className="q-gold-plan-content space-y-3">
        <h3 title={plan.gold.objectiveLabel??plan.title} className="q-daily-title">{plan.gold.reviewOnly?plan.title:plan.gold.objectiveLabel?plan.gold.objectiveLabel:plan.gold.route?plan.title:mainSurface&&['study','practice'].includes(plan.kind)?(plan.gold.planner?.additionalMode?'Sigamos aprendiendo':plan.kind==='study'?'Vamos a repasar un concepto':'Tu próxima práctica'):plan.title}</h3>
        <p className={'text-sm '+muted}>{plan.gold.reviewOnly||plan.gold.route?plan.description:plan.kind==='study'?'Revisaremos el apartado que necesitas reforzar antes de practicar.':plan.kind==='practice'?(nextBlock?.kind==='repair'?'Vamos a reforzar algunos conceptos que necesitan práctica.':nextBlock?.kind==='review'?'Recordaremos conocimientos que ya toca repasar.':'Avanzaremos con conocimientos menos trabajados.'):plan.description}</p>
        {mainSurface&&['study','practice'].includes(plan.kind)&&<p className="text-xs text-slate-600">{plan.kind==='study'?'Lectura y comprobación':plan.theory.length+' preguntas'}{nextBlock?.topicNumbers.length?' · '+(nextBlock.topicNumbers.length===1?'Tema ':'Temas ')+nextBlock.topicNumbers.join(', '):target?' · Tema '+target.topicNumber:''}{nextBlock?' · '+nextBlock.estimatedMinutes+' min aprox.':''}</p>}
        {plan.gold.route&&<p aria-label="Tu ruta de aprendizaje" className="text-xs text-indigo-700">Leer → Practicar → Comprobar{plan.gold.route.stage==='review'?' · Repaso de un apartado anterior':''}</p>}
        {plan.gold.reviewOnly&&plan.kind==='practice'?btn('Comenzar repaso','begin'):plan.gold.reviewOnly?btn('Actualizar repasos','refresh',true):plan.gold.route?.stage==='complete'&&anchor&&plan.gold.manual?btn('Consultar este conocimiento','read'):plan.gold.route?.stage==='waiting'&&plan.gold.manual?btn('Seguir estudiando este apartado','read'):surface==='coach'&&topicNumber!==null&&!epigraph&&!reviewOnly&&['study','practice'].includes(plan.kind)?btn('Estudiar tema '+topicNumber,'begin'):plan.gold.route?.stage==='learning'?btn('Estudiar este apartado','begin'):plan.gold.planner?.additionalMode&&['study','practice'].includes(plan.kind)?<>
          {btn('Continuar aprendiendo','begin')}
         </>:plan.kind==='study'?btn(mainSurface?'Empezar lectura':'Estudiar apartado recomendado','begin'):plan.kind==='practice'?btn(mainSurface?'Empezar':plan.gold.planner?'Comenzar bloque':'Comenzar aprendizaje','begin'):btn('Comprobar disponibilidad','refresh',true)}
        {!mainSurface&&['study','practice'].includes(plan.kind)&&<p className={'text-xs '+muted}>El bloque se guarda al comenzar. El plan de hoy se reajusta con tus respuestas sincronizadas.</p>}
       </div>}
     </div>

     {mainSurface&&(dailyPlan||(surface==='results'&&feedback))?<details className="q-gold-details rounded-xl border border-slate-200">
       <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">{surface==='results'?'Ver seguimiento del aprendizaje':'Ver mi progreso'}</summary>
       <div className="space-y-4 border-t border-slate-200 p-3 sm:p-4">
         {dailyPlan&&topicNumber!==null&&<p className="text-xs font-medium text-slate-600">Progreso del recorrido seleccionado · Tema {topicNumber}{anchor?' · Conocimiento':epigraph?' · Apartado':''}</p>}
          {dailyPlan&&<GoldDailyPlanSummary plan={dailyPlan} active={!!journey}/>}
         {surface==='results'&&feedback&&feedbackDetails}

       </div>
     </details>:null}
     {surface==='coach'&&(sectionChoices||model.reviewOverview||model.knowledgeMap||topicNumber===null&&!reviewOnly&&!blocked&&!journey&&goldAiUiEnabled('gv_adm_c1_2026'))&&<details className="q-gold-details rounded-xl border border-slate-200" open={toolsExpanded}>
       <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-medium text-slate-600 focus-visible:outline focus-visible:outline-2" onClick={e=>{e.preventDefault();setToolsExpanded(open=>!open);}}>Más opciones de estudio</summary>
       <div className="space-y-3 border-t border-slate-200 p-3 sm:p-4">
      {topicNumber!==null&&sectionChoices&&<>
        <label className="block text-sm font-semibold text-slate-900">
          Apartado
          <select aria-label="Apartado de estudio" className="q-control mt-2 block w-full min-w-0 px-3 py-2 text-sm" value={epigraph??''} disabled={blocked||error} onChange={e=>selectEpigraph(e.target.value)}>
            <option value="">Todos los apartados del tema</option>
            {sectionChoices.map(s=><option key={s.epigraph} value={s.epigraph}>{s.title}</option>)}
            {epigraph&&!selectedSection&&<option value={epigraph}>Apartado no disponible</option>}
          </select>
        </label>
        {epigraph&&<label className="block text-sm font-semibold text-slate-900">
          Conocimiento concreto
          <select aria-label="Conocimiento concreto" className="q-control mt-2 block w-full min-w-0 px-3 py-2 text-sm" value={anchor??''} disabled={blocked||error} onChange={e=>selectKnowledge(e.target.value)}>
            <option value="">Todos los conocimientos del apartado</option>
            {selectedSection?.knowledge.map(k=><option key={k.anchor} value={k.anchor}>{k.title}</option>)}
            {anchor&&!selectedSection?.knowledge.some(k=>k.anchor===anchor)&&<option value={anchor}>Conocimiento no disponible</option>}
          </select>
        </label>}
        {sectionChoices.length===0&&<p className="text-xs text-slate-600">No hay apartados con material GOLD verificable para este tema.</p>}
      </>}

     {surface==='coach'&&model.reviewOverview&&<GoldReviewPanel overview={model.reviewOverview} selection={selection} disabled={blocked||error}
       calendarExpanded={calendarExpanded} onCalendarExpanded={setCalendarExpanded}
       onMode={enabled=>commitSelection({topicNumber,epigraph,anchor,examDay,...(enabled?{reviewOnly:true}:{})})}
       onExamDay={value=>{if(!value||isGoldExamDay(value))commitSelection({topicNumber,epigraph,anchor,reviewOnly,...(value?{examDay:value}:{})});}}/>}
     {surface==='coach'&&model.knowledgeMap&&<GoldKnowledgeMapPanel map={model.knowledgeMap} selection={selection} disabled={blocked||error} onSelect={next=>commitSelection({...next,...(examDay?{examDay}:{})})} expanded={mapExpanded} onExpandedChange={setMapExpanded} activeFilter={mapFilter} onFilterChange={setMapFilter}/>}
     {surface==='coach'&&topicNumber===null&&!reviewOnly&&!blocked&&!journey&&goldAiUiEnabled('gv_adm_c1_2026')&&<GoldAiDuePanel key={userId} userId={userId}/>}
       </div>
     </details>}
    </>:null}
   </div>
        {mainSurface&&onMinutes&&<details className="q-gold-goal mx-4 mb-3 text-xs sm:mx-5"><summary className="cursor-pointer py-2 text-slate-600 focus-visible:outline focus-visible:outline-2">Objetivo diario</summary><div className="space-y-1 py-2"><label className="flex items-center gap-2 text-xs text-slate-600">Objetivo de hoy <select aria-label="Tiempo del plan diario" value={minutes} onChange={e=>setGoal({userId,minutes:Number(e.target.value) as DailyDuration})} disabled={blocked||!!journey} className="q-control px-3 py-2 text-sm">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label><p className="text-[10px] text-slate-500">{goalStored?'Objetivo guardado en este navegador.':'No se ha podido guardar el objetivo en este navegador.'}</p></div></details>}
   {surface==='coach'&&modeControl}
 </section>;
}
