import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Loader2} from 'lucide-react';
import type {Question} from '../types';
import type {DailyDuration} from '../lib/dailyDuration';
import type {CoachTodayPlan} from '../lib/c1PersonalCoach';
import type {GoldCoachPlan} from '../lib/goldCoachPlan';
import {startCaseQuestions} from '../lib/practicalCases';
const isGoldPlan=(plan:CoachTodayPlan|GoldCoachPlan):plan is GoldCoachPlan=>'gold' in plan;
const readGoldChoice=(userId:string)=>{try{return sessionStorage.getItem('kuantia.gold-learning.pilot:'+userId)==='1';}catch{return false;}};
export default function C1PersonalCoach({userId,minutes,onMinutes,disabled,examNear,onStart,onStudy}:{userId:string;minutes:DailyDuration;onMinutes:(n:DailyDuration)=>void;disabled:boolean;examNear:boolean;onStart:(questions:Question[],title:string)=>void;onStudy:(topic:number,anchor:string)=>void}){
 const [access,setAccess]=useState<{userId:string;allowed:boolean}|null>(null);
 const [choice,setChoice]=useState(()=>({userId,value:readGoldChoice(userId)}));
 const allowed=access?.userId===userId&&access.allowed;
 const experimental=allowed&&(choice.userId===userId?choice.value:readGoldChoice(userId));
 const contextKey=JSON.stringify([userId,minutes,examNear,experimental]);
 const contextRef=useRef(contextKey);contextRef.current=contextKey;
 const [loadedPlan,setPlan]=useState<CoachTodayPlan|GoldCoachPlan|null>(null);
 const [planContext,setPlanContext]=useState<string|null>(null);
 const plan=planContext===contextKey?loadedPlan:null;
 const gold=plan&&isGoldPlan(plan)?plan.gold:null;
 const loadPlan=():Promise<CoachTodayPlan|GoldCoachPlan>=>experimental
   ? import('../lib/goldCoachApi').then(api=>api.loadGoldPersonalCoach(userId,minutes))
   : import('../lib/c1TrainingProgressApi').then(api=>api.loadC1PersonalCoach(userId,minutes,examNear));
 const toggleMode=(value:boolean)=>{
   if(lock.current||disabled||!allowed)return;
   setPlan(null);setPlanContext(null);setError(false);setChoice({userId,value});
   try{sessionStorage.setItem('kuantia.gold-learning.pilot:'+userId,value?'1':'0');}catch{/* optional tab preference */}
 };
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const [retry,setRetry]=useState(0);
 const alive=useRef(false);
 const lock=useRef(false);
 useEffect(()=>{
   alive.current=true;
   return()=>{alive.current=false;};
 },[]);
 useEffect(()=>{
   let active=true,request=0;
   const refresh=async()=>{
     const seq=++request;
     let permitted=false;
     try{permitted=await import('../lib/goldCoachApi').then(api=>api.checkGoldPilotAccess(userId));}catch{/* fail closed */}
     if(active&&seq===request)setAccess({userId,allowed:permitted});
   };
   void refresh();
   window.addEventListener('focus',refresh);
   return()=>{active=false;window.removeEventListener('focus',refresh);};
 },[userId]);
 useEffect(()=>{
   let active=true;setPlan(null);setPlanContext(null);setError(false);
   const request=experimental
     ? import('../lib/goldCoachApi').then(api=>api.loadGoldPersonalCoach(userId,minutes))
     : import('../lib/c1TrainingProgressApi').then(api=>api.loadC1PersonalCoach(userId,minutes,examNear));
   void request.then(p=>{if(active){setPlan(p);setPlanContext(contextKey);}},()=>{if(active)setError(true);});
   return()=>{active=false;};
 },[userId,minutes,examNear,retry,experimental,contextKey]);
 const launch=async()=>{
   if(!plan||disabled||lock.current||!['study','practice'].includes(plan.kind))return;
   lock.current=true;setBusy(true);setError(false);
   try{
     const current=await loadPlan();
     if(!alive.current||contextRef.current!==contextKey)return;
     setPlan(current);setPlanContext(contextKey);
     if(current.kind==='study'&&current.study){onStudy(current.study.topicNumber,current.study.anchor);return;}
     if(current.kind!=='practice')return;
     const practical=current.case?await startCaseQuestions('gv_adm_c1_2026',[current.case]):[];
     if(!alive.current||contextRef.current!==contextKey)return;
     if(current.case&&(practical.length!==current.caseQuestionCount||practical.some(q=>q.correctAnswer===null||current.theory.some(t=>t.id===q.id))))throw Error('Caso incompleto');
     const questions=[...current.theory,...practical];
     if(questions.length)onStart(questions,(experimental?'GOLD-LEARNING · ':'Coach · ')+current.title);
   }catch{if(alive.current&&contextRef.current===contextKey)setError(true);}finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const openGoldManual=async()=>{
   if(!gold?.manual||!experimental||disabled||lock.current)return;
   const previous=gold.manual;
   lock.current=true;setBusy(true);setError(false);
   try{
     const current=await import('../lib/goldCoachApi').then(api=>api.loadGoldPersonalCoach(userId,minutes));
     if(!alive.current||contextRef.current!==contextKey)return;
     setPlan(current);setPlanContext(contextKey);
     const manual=current.gold.manual;
     if(manual&&manual.versionId===previous.versionId&&manual.anchor===previous.anchor&&manual.topicNumber===previous.topicNumber)
       onStudy(previous.topicNumber,previous.anchor);
   }catch{if(alive.current&&contextRef.current===contextKey)setError(true);}finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const actionable=plan?.kind==='study'||plan?.kind==='practice';
 return <section aria-label="Tu sesión de hoy" className="rounded-2xl border border-indigo-400/20 bg-[#0a0a1a] p-5 text-white shadow-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3">
     <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-200"><BookOpen size={17}/>Tu sesión de hoy</h2>
     <label className="flex items-center gap-2 text-xs text-slate-300">Tiempo por sesión <select aria-label="Tiempo por sesión" value={minutes} onChange={e=>onMinutes(Number(e.target.value) as DailyDuration)} disabled={busy||disabled} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
   </div>
   {allowed&&<div className="mt-4 rounded-xl border border-white/10 p-3">
     <label className="flex items-center justify-between gap-3 text-sm font-semibold"><span>GOLD-LEARNING <span className="ml-1 text-xs font-normal text-indigo-200">Experimental</span></span><input type="checkbox" checked={experimental} disabled={busy||disabled} onChange={e=>toggleMode(e.target.checked)} aria-label="Activar GOLD-LEARNING experimental" className="h-5 w-5 accent-indigo-500"/></label>
     {experimental&&<p className="mt-2 text-xs text-slate-300">Temas 1–11 · Solo teoría validada para el piloto. Puedes regresar al entrenador habitual en cualquier momento.</p>}
   </div>}
   {error?<div className="mt-4"><p role="alert" className="text-sm">No hemos podido preparar la sesión.</p><button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)} className="mt-2 rounded-lg bg-white px-4 py-2 font-bold text-slate-900">Reintentar</button></div>:!plan?<p role="status" className="mt-4 flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Preparando tu sesión…</p>:<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
     <div className="min-w-0"><h3 className="text-lg font-black">{plan.title}</h3><p className="mt-1 text-sm text-slate-300">{plan.description}{plan.kind==='practice'?' · ~'+plan.estimatedMinutes+' min':''}</p>{experimental&&gold&&<div className="mt-3 space-y-2"><p className="text-xs text-slate-300">{gold.families} familias disponibles según tu selección de preguntas. No es una medida de dominio.</p>{gold.manual&&<button type="button" disabled={busy||disabled} onClick={()=>void openGoldManual()} className="inline-flex items-center gap-2 rounded-lg border border-indigo-300/40 px-3 py-2 text-sm font-semibold text-indigo-200 disabled:opacity-60"><BookOpen size={16}/>Repasar en el manual · Tema {gold.manual.topicNumber}</button>}</div>}{plan.practicalUnavailable&&<p className="mt-1 text-xs text-amber-200">Práctica no disponible temporalmente.</p>}</div>
     {actionable&&<button type="button" disabled={disabled||busy} onClick={()=>void launch()} aria-busy={busy} className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 font-black text-white disabled:opacity-60">{busy?'Preparando…':plan.todayCount>0?'Continuar entrenando':'Empezar'}{busy?<Loader2 size={17} className="animate-spin"/>:<ArrowRight size={17}/>}</button>}
   </div>}
 </section>;
}
