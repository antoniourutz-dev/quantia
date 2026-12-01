import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Loader2} from 'lucide-react';
import type {Question} from '../types';
import type {DailyDuration} from '../lib/dailyDuration';
import type {CoachTodayPlan} from '../lib/c1PersonalCoach';
import {startCaseQuestions} from '../lib/practicalCases';
import C1InvalidityPilot from './C1InvalidityPilot';
import {invalidityFocuses} from '../lib/c1InvalidityPilot';
export default function C1PersonalCoach({userId,minutes,onMinutes,disabled,examNear,onStart,onStudy}:{userId:string;minutes:DailyDuration;onMinutes:(n:DailyDuration)=>void;disabled:boolean;examNear:boolean;onStart:(questions:Question[],title:string)=>void;onStudy:(topic:number,anchor:string)=>void}){
 const [plan,setPlan]=useState<CoachTodayPlan|null>(null);
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const [retry,setRetry]=useState(0);
 const [manualId,setManualId]=useState<string|null>(null);
 const pilotEnabled=import.meta.env.VITE_C1_INVALIDITY_PILOT==='true';
 const recommendedFocus=plan?.pilotFocus??null;
 const activeFocus=invalidityFocuses.find(f=>f.questionId===manualId)??recommendedFocus??invalidityFocuses[0];
 const entry=manualId===null&&recommendedFocus?'recommended':'manual';
 const alive=useRef(false);
 const lock=useRef(false);
 useEffect(()=>{
   alive.current=true;
   return()=>{alive.current=false;};
 },[]);
 useEffect(()=>{
   let active=true;setPlan(null);setError(false);
   void import('../lib/c1TrainingProgressApi').then(api=>api.loadC1PersonalCoach(userId,minutes,examNear)).then(p=>{if(active)setPlan(p);},()=>{if(active)setError(true);});
   return()=>{active=false;};
 },[userId,minutes,examNear,retry]);
 const launch=async()=>{
   if(!plan||disabled||lock.current||!['study','practice'].includes(plan.kind))return;
   lock.current=true;setBusy(true);setError(false);
   try{
     const api=await import('../lib/c1TrainingProgressApi');
     const current=await api.loadC1PersonalCoach(userId,minutes,examNear);
     if(!alive.current)return;
     setPlan(current);
     if(current.kind==='study'&&current.study){onStudy(current.study.topicNumber,current.study.anchor);return;}
     if(current.kind!=='practice')return;
     const practical=current.case?await startCaseQuestions('gv_adm_c1_2026',[current.case]):[];
     if(!alive.current)return;
     if(current.case&&(practical.length!==current.caseQuestionCount||practical.some(q=>q.correctAnswer===null||current.theory.some(t=>t.id===q.id))))throw Error('Caso incompleto');
     const questions=[...current.theory,...practical];
     if(questions.length)onStart(questions,'Coach · '+current.title);
   }catch{if(alive.current)setError(true);}finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const actionable=plan?.kind==='study'||plan?.kind==='practice';
 return <section aria-label="Tu sesión de hoy" className="rounded-2xl border border-indigo-400/20 bg-[#0a0a1a] p-5 text-white shadow-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3">
     <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-200"><BookOpen size={17}/>Tu sesión de hoy</h2>
     <label className="flex items-center gap-2 text-xs text-slate-300">Tiempo por sesión <select aria-label="Tiempo por sesión" value={minutes} onChange={e=>onMinutes(Number(e.target.value) as DailyDuration)} disabled={busy||disabled} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white">{[10,20,30,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
   </div>
   {error?<div className="mt-4"><p role="alert" className="text-sm">No hemos podido preparar la sesión.</p><button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)} className="mt-2 rounded-lg bg-white px-4 py-2 font-bold text-slate-900">Reintentar</button></div>:!plan?<p role="status" className="mt-4 flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Preparando tu sesión…</p>:<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
     <div className="min-w-0"><h3 className="text-lg font-black">{plan.title}</h3><p className="mt-1 text-sm text-slate-300">{plan.description}{plan.kind==='practice'?' · ~'+plan.estimatedMinutes+' min':''}</p>{plan.practicalUnavailable&&<p className="mt-1 text-xs text-amber-200">Práctica no disponible temporalmente.</p>}</div>
     {actionable&&<button type="button" disabled={disabled||busy} onClick={()=>void launch()} aria-busy={busy} className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 font-black text-white disabled:opacity-60">{busy?'Preparando…':plan.todayCount>0?'Continuar entrenando':'Empezar'}{busy?<Loader2 size={17} className="animate-spin"/>:<ArrowRight size={17}/>}</button>}
   </div>}
   {pilotEnabled&&activeFocus&&<div className="mt-5 border-t border-indigo-400/20 pt-4">
     <h3 className="font-bold text-indigo-200">Prueba directa · Tema 30: nulidad y anulabilidad</h3>
     <p className="mt-1 text-sm text-slate-300">Cinco refuerzos experimentales. Elige uno sin necesidad de hacer un test previo.</p>
     <label className="mt-3 block text-sm font-medium" htmlFor="c1-pilot-focus">Conocimiento que quieres practicar</label>
     <select id="c1-pilot-focus" value={manualId??''} onChange={e=>setManualId(e.target.value||null)} disabled={disabled||busy} className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-900 p-2 text-sm text-white">
       <option value="">{recommendedFocus?'Sugerencia del entrenador: '+recommendedFocus.title:'Primer ejercicio: '+invalidityFocuses[0].title}</option>
       {invalidityFocuses.map((f,i)=><option key={f.questionId} value={f.questionId}>{i+1}. {f.title}</option>)}
     </select>
     <C1InvalidityPilot key={userId+':'+activeFocus.questionId+':'+entry} focus={activeFocus} entry={entry} disabled={disabled||busy}/>
   </div>}
 </section>;
}
