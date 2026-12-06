import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brain, BookOpen, CheckCircle2, Lightbulb, MessageCircle, ChevronDown, Loader2 } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { callGoldAi, checkGoldAiAccess, type Grade, type Lesson, type ReviewQuestion, type TutorAction, type TutorResponse } from '../lib/goldAiTutorApi';
import type { OptionKey } from '../types';

const primary='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50';
const secondary='min-h-11 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50';
const formatDue=(d:string|null)=>d?new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeZone:'Europe/Madrid'}).format(new Date(d)):'';
type Send = (action:TutorAction)=>Promise<TutorResponse|null>;

function useGoldAiAction(userId:string){
  const active=useRef<AbortController|null>(null);
  const mounted=useRef(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;active.current?.abort();active.current=null;};
  },[userId]);
  const send:Send=async action=>{
    if(active.current || !mounted.current) return null;
    const controller=new AbortController();
    active.current=controller;setBusy(true);
    try{
      const result=await callGoldAi(userId,action,controller.signal);
      return mounted.current&&!controller.signal.aborted?result:null;
    }finally{
      if(active.current===controller){active.current=null;if(mounted.current)setBusy(false);}
    }
  };
  return {send,busy};
}

// The original correction and tutor explanation are visually covered while the
// learner attempts a distinct existing question. This is self-study, not proctoring.
function AssessmentDialog({question,send,busy,onClose,onGrade}:{
  question:ReviewQuestion;send:Send;busy:boolean;onClose:()=>void;onGrade:(grade:Grade)=>void;
}){
  const [selected,setSelected]=useState<OptionKey|null>(null);
  const [grade,setGrade]=useState<Grade|null>(null);
  const [message,setMessage]=useState('');
  const ref=useRef<HTMLDivElement>(null);
  useDialogA11y({open:true,onClose:()=>{if(!busy)onClose();},containerRef:ref});
  const submit=async()=>{
    if(!selected||busy||grade)return;
    const result=await send({action:'answer',cycleId:question.cycleId,phase:question.phase,selected});
    if(!result)return;
    if(result.status==='graded'&&result.phase===question.phase){setGrade(result);onGrade(result);}
    else setMessage('No se ha podido confirmar la respuesta. Cierra y consulta las comprobaciones pendientes.');
  };
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-4">
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Comprobación GOLD sin ayuda" tabIndex={-1}
        className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-5 text-slate-900 shadow-xl sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-black">{question.phase==='transfer'?'Comprueba lo aprendido':'Comprueba lo que recuerdas'}</h3>
          <button type="button" className={secondary} disabled={busy} onClick={onClose}>Cerrar</button>
        </div>
        <p className="text-sm text-slate-600">Responde sin consultar la explicación ni el manual.</p>
        <p className="text-xs text-slate-500">{question.previousExposure?'Consta actividad previa con esta pregunta.':'No consta actividad previa con esta pregunta.'} Evaluación separada del test original.</p>
        <p className="font-bold leading-relaxed">{question.text}</p>
        <fieldset disabled={busy||Boolean(grade)} className="space-y-2">
          <legend className="sr-only">Selecciona una respuesta</legend>
          {question.options.map(o=>(
            <label key={o.id} className={'flex gap-3 items-start rounded-xl border p-3 text-sm '+(selected===o.id?'border-indigo-500 bg-indigo-50':'border-slate-200')}>
              <input type="radio" name={'gold-check-'+question.cycleId} value={o.id} checked={selected===o.id}
                onChange={()=>setSelected(o.id)} className="mt-1" />
              <span><b className="uppercase">{o.id}.</b> {o.text}</span>
            </label>
          ))}
        </fieldset>
        {grade?(
          <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm" role="status">
            <p className="font-bold">{grade.correct?'Correcto.':'Todavía conviene reforzar este concepto.'}</p>
            <p>Respuesta correcta: {grade.correctOption.toUpperCase()}</p>
            <p className="whitespace-pre-wrap">{grade.explanation}</p>
            <p className="text-xs text-slate-600">{grade.lawReference}</p>
            {grade.dueAt?<p>Próxima comprobación: {formatDue(grade.dueAt)}.</p>:<p>Comprobación de retención registrada.</p>}
            <button type="button" className={primary} onClick={onClose}>Continuar estudiando</button>
          </div>
        ):<button type="button" className={primary} disabled={busy||!selected||Boolean(message)} onClick={()=>void submit()}>
            {busy?'Comprobando…':'Confirmar respuesta'}
          </button>}
        {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
      </div>
    </div>,document.body);
}

export default function GoldAiTutorPanel({userId,sessionId,questionId,showStatus=false}:{
  userId:string;sessionId:string;questionId:string;showStatus?:boolean;
}){
  const [state,setState]=useState<TutorResponse|null>(null);
  const [requested,setRequested]=useState(false);
  const [probeRevision,setProbeRevision]=useState(0);
  const [question,setQuestion]=useState<ReviewQuestion|null>(null);
  const {send,busy}=useGoldAiAction(userId);
  useEffect(()=>{
    const controller=new AbortController();
    void callGoldAi(userId,{action:'probe',sessionId,questionId},controller.signal).then(result=>{
      if(!controller.signal.aborted)setState(result);
    });
    return ()=>controller.abort();
  },[userId,sessionId,questionId,probeRevision]);
  const teach=async()=>{
    setRequested(true);
    const result=await send({action:'teach',sessionId,questionId});
    if(result)setState(result);
  };
  const begin=async(lesson:Lesson)=>{
    const result=await send({action:'begin',cycleId:lesson.cycleId});
    if(!result)return;
    if(result.status==='question')setQuestion(result);
    else if(result.status==='unavailable')setState(result);
  };
  const onGrade=(grade:Grade)=>{
    setState(current=>current?.status==='lesson'?{...current,
      stage:grade.phase==='transfer'?'scheduled':'finished',dueAt:grade.dueAt}:current);
  };
  // The parent has already checked learner permission. Keep the integrated
  // workspace stable when a free probe is pending or unavailable.
  const available=state?.status==='available';
  const lesson=state?.status==='lesson'?state:null;
  if(!available&&!lesson&&!requested&&!showStatus)return null;
  return (
    <section aria-label="Preparador GOLD AI" className="min-w-0 space-y-5 text-slate-800">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white"><Brain size={21} aria-hidden="true"/></span>
        <div className="min-w-0"><h4 className="font-bold text-slate-900">Tu profesor</h4><p className="text-xs font-semibold tracking-wide text-indigo-700">GOLD AI</p></div>
      </div>
      {!state?<p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true"/>Comprobando disponibilidad del ejemplo práctico…</p>:
      !available&&!lesson?<div role="status" className="space-y-3 text-sm leading-relaxed text-slate-600">
        <p>{requested?'No se ha podido mostrar el ejemplo. No se realizará otro intento de pago automáticamente.':'No se ha confirmado ayuda de IA para esta pregunta. Puede faltar una fuente compatible o la sincronización del intento.'} Conserva la explicación auditada.</p>
        <button type="button" className={secondary} disabled={busy} onClick={()=>{setState(null);setProbeRevision(n=>n+1);}}>Comprobar disponibilidad (sin consumo de IA)</button>
      </div>:
      available?(
        <div className="space-y-4">
          <div className="space-y-2"><h5 className="text-lg font-bold tracking-tight text-slate-900">Del temario a la vida real</h5><p className="text-sm leading-relaxed text-slate-600">Entiende qué has confundido con una situación cotidiana y una regla que puedas recordar en el examen.</p></div>
          <button type="button" className={primary+' w-full sm:w-auto'} disabled={busy} onClick={()=>void teach()}>
            {busy?<Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true"/>:<Lightbulb size={18} aria-hidden="true"/>}
            {busy?'Preparando explicación…':'Explícamelo de otra manera'}
          </button>
          <p className="text-xs leading-relaxed text-slate-500">La ayuda es complementaria a la corrección auditada.</p>
        </div>
      ):lesson&&(lesson.stage==='learn'||lesson.stage==='practice'||lesson.stage==='practical')?(
        <>
          <div className="space-y-2">
            <h5 className="text-lg font-bold tracking-tight text-slate-900">Ejemplo práctico</h5>
            <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-800">{lesson.lesson.explanation}</p>
          </div>
          {lesson.lesson.contrast&&<div className="space-y-2 border-t border-slate-200 pt-4">
            <h5 className="text-sm font-semibold text-slate-900">Distingue los conceptos</h5>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{lesson.lesson.contrast}</p>
          </div>}
          <div className="flex items-start gap-3 rounded-xl border-l-4 border-indigo-500 bg-indigo-50 px-3.5 py-4 text-indigo-950">
            <Lightbulb size={20} className="mt-0.5 shrink-0 text-indigo-700" aria-hidden="true"/>
            <div className="min-w-0 space-y-1"><h5 className="text-sm font-semibold">Recuerda</h5><p className="break-words text-sm leading-relaxed">{lesson.lesson.remember}</p></div>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MessageCircle size={17} className="shrink-0 text-indigo-700" aria-hidden="true"/>Ahora razona tú</h5>
            <p className="break-words text-sm leading-relaxed">{lesson.lesson.selfCheck}</p>
            <p className="text-xs leading-relaxed text-slate-500">Reflexiona antes de continuar; no se guarda ni puntúa tu reflexión.</p>
          </div>
          <details className="group rounded-xl border border-slate-200 bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-3 text-sm font-semibold text-slate-700"><BookOpen size={16} className="shrink-0 text-indigo-600" aria-hidden="true"/><span className="min-w-0 flex-1">Fundamento normativo</span><ChevronDown size={16} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
            <div className="space-y-2 border-t border-slate-100 p-3.5 text-xs leading-relaxed text-slate-600 break-words">
              <p className="font-semibold">{lesson.lesson.source.label}</p>
              <p>{lesson.lesson.source.lawReference}</p><p className="whitespace-pre-wrap">{lesson.lesson.source.quote}</p>
            </div>
          </details>
          {lesson.stage!=='practical'&&<button type="button" className={primary+' w-full'} disabled={busy} onClick={()=>void begin(lesson)}>
              {busy?'Preparando…':lesson.stage==='practice'?'Continuar comprobación':'Comprobar sin ayuda'}
            </button>}
          <div className="space-y-1 text-xs leading-relaxed text-slate-500">
            <p>Generado con IA · La corrección auditada sigue siendo la referencia.</p>
            {lesson.stage==='practical'&&<p>Esta explicación no registra una evaluación ni una comprobación de retención independiente.</p>}
          </div>
        </>
      ):lesson?(
        <div className="space-y-2 text-sm leading-relaxed text-slate-700">
          <p className="flex gap-2 items-center"><CheckCircle2 size={17} className="text-emerald-700"/>{lesson.stage==='finished'?'Ciclo completado.':'Comprobación inicial registrada.'}</p>
          {lesson.dueAt&&<p>Repaso de retención: {formatDue(lesson.dueAt)}. Podrás consultarlo en GOLD-LEARNING cuando esté pendiente.</p>}
        </div>
      ):null}
      {question&&<AssessmentDialog key={question.cycleId+':'+question.phase} question={question}
        send={send} busy={busy} onClose={()=>setQuestion(null)} onGrade={onGrade}/>}
    </section>
  );
}

export function GoldAiDuePanel({userId}:{userId:string}){
  const [allowed,setAllowed]=useState(false);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{void checkGoldAiAccess(userId).then(ok=>{if(active)setAllowed(ok);});};
    setAllowed(false);refresh();
    window.addEventListener('focus',refresh);
    return ()=>{active=false;window.removeEventListener('focus',refresh);};
  },[userId]);
  const {send,busy}=useGoldAiAction(userId);
  const [question,setQuestion]=useState<ReviewQuestion|null>(null);
  const [message,setMessage]=useState('');
  const open=async()=>{
    const result=await send({action:'due'});
    if(!result)return;
    if(result.status==='question'){setMessage('');setQuestion(result);}
    else setMessage(result.status==='none'?'No tienes comprobaciones pendientes ahora.':'Comprobaciones no disponibles. Puedes seguir con tu sesión habitual.');
  };
  if(!allowed)return null;
  return (
    <div className="mt-4 rounded-xl border border-white/15 bg-white/5 p-3 text-sm text-white space-y-2">
      <p className="font-bold">GOLD AI · Comprueba tu aprendizaje</p>
      <p className="text-xs text-slate-300">Recupera una comprobación pendiente o un repaso de retención, sin gastar IA.</p>
      <button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-bold text-white disabled:opacity-50"
        disabled={busy} onClick={()=>void open()}>{busy?'Consultando…':'Consultar comprobaciones pendientes'}</button>
      {message&&<p role="status" className="text-xs text-slate-300">{message}</p>}
      {question&&<AssessmentDialog key={question.cycleId+':'+question.phase} question={question}
        send={send} busy={busy} onClose={()=>setQuestion(null)} onGrade={g=>setMessage(g.dueAt?'Repaso de retención programado para '+formatDue(g.dueAt)+'.':'Comprobación registrada.')}/>}
    </div>
  );
}
