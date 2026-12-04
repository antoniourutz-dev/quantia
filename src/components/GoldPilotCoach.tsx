import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Loader2} from 'lucide-react';
import type {Question} from '../types';
import type {DailyDuration} from '../lib/dailyDuration';
import type {GoldCoachPlan} from '../lib/goldCoachPlan';

// The parent controls visibility. Every load and launch independently
// revalidates the live server authorization, without ordinary-bank fallback.
export default function GoldPilotCoach({userId,minutes,onMinutes,disabled,onStart,onStudy}:{userId:string;minutes:DailyDuration;onMinutes:(n:DailyDuration)=>void;disabled:boolean;onStart:(questions:Question[],title:string)=>void;onStudy:(topic:number,anchor:string)=>void}){
 const contextKey=JSON.stringify([userId,minutes]);
 const contextRef=useRef(contextKey);contextRef.current=contextKey;
 const [loaded,setLoaded]=useState<{key:string;plan:GoldCoachPlan}|null>(null);
 const plan=loaded?.key===contextKey?loaded.plan:null;
 const [error,setError]=useState(false),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const alive=useRef(false),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   let active=true;setLoaded(null);setError(false);
   void import('../lib/goldCoachApi').then(api=>api.loadGoldPersonalCoach(userId,minutes)).then(
     next=>{if(active)setLoaded({key:contextKey,plan:next});},
     ()=>{if(active)setError(true);}
   );
   return()=>{active=false;};
 },[userId,minutes,contextKey,retry]);
 const act=async(manualOnly=false)=>{
   if(!plan||disabled||lock.current||(!manualOnly&&!['study','practice'].includes(plan.kind)))return;
   const previous=plan.gold.manual;
   if(manualOnly&&!previous)return;
   lock.current=true;setBusy(true);setError(false);
   try{
     const current=await import('../lib/goldCoachApi').then(api=>api.loadGoldPersonalCoach(userId,minutes));
     if(!alive.current||contextRef.current!==contextKey)return;
     setLoaded({key:contextKey,plan:current});
     if(manualOnly){
       const manual=current.gold.manual;
       if(previous&&manual&&manual.versionId===previous.versionId&&manual.anchor===previous.anchor&&manual.topicNumber===previous.topicNumber)onStudy(manual.topicNumber,manual.anchor);
       return;
     }
     if(current.kind==='study'&&current.study){onStudy(current.study.topicNumber,current.study.anchor);return;}
     if(current.kind==='practice'&&current.theory.length)onStart(current.theory,'GOLD-LEARNING · '+current.title);
   }catch{if(alive.current&&contextRef.current===contextKey)setError(true);}
   finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const actionable=plan?.kind==='study'||plan?.kind==='practice';
 return <section aria-label="Tu sesión de hoy" className="rounded-2xl border border-indigo-400/20 bg-[#0a0a1a] p-5 text-white shadow-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3">
     <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-200"><BookOpen size={17}/>Tu sesión de hoy</h2>
     <label className="flex items-center gap-2 text-xs text-slate-300">Tiempo por sesión <select aria-label="Tiempo por sesión" value={minutes} onChange={e=>onMinutes(Number(e.target.value) as DailyDuration)} disabled={busy||disabled} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
   </div>
   {error?<div className="mt-4"><p role="alert" className="text-sm">No hemos podido preparar la sesión.</p><button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)} className="mt-2 rounded-lg bg-white px-4 py-2 font-bold text-slate-900">Reintentar</button></div>:!plan?<p role="status" className="mt-4 flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Preparando tu sesión…</p>:<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
     <div className="min-w-0"><h3 className="text-lg font-black">{plan.title}</h3><p className="mt-1 text-sm text-slate-300">{plan.description}{plan.kind==='practice'?' · ~'+plan.estimatedMinutes+' min':''}</p>
       <div className="mt-3 space-y-2"><p className="text-xs text-slate-300">{plan.gold.families} familias disponibles según tu selección de preguntas. No es una medida de dominio.</p>{plan.gold.manual&&<button type="button" disabled={busy||disabled} onClick={()=>void act(true)} className="inline-flex items-center gap-2 rounded-lg border border-indigo-300/40 px-3 py-2 text-sm font-semibold text-indigo-200 disabled:opacity-60"><BookOpen size={16}/>Repasar en el manual · Tema {plan.gold.manual.topicNumber}</button>}</div>
     </div>
     {actionable&&<button type="button" disabled={disabled||busy} onClick={()=>void act()} aria-busy={busy} className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 font-black text-white disabled:opacity-60">{busy?'Preparando…':plan.todayCount>0?'Continuar entrenando':'Empezar'}{busy?<Loader2 size={17} className="animate-spin"/>:<ArrowRight size={17}/>}</button>}
   </div>}
 </section>;
}
