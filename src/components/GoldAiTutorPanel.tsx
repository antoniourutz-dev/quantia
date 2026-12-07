import { usePedagogicalReporter } from '../hooks/pedagogicalObservationContext';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brain, BookOpen, CheckCircle2 } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { callGoldAi, checkGoldAiAccess, type Grade, type Lesson, type ReviewQuestion, type TutorAction, type TutorResponse } from '../lib/goldAiTutorApi';
import type { OptionKey } from '../types';

const primary='q-button q-button--primary px-4 py-2.5 text-sm';
const secondary='q-button q-button--secondary px-4 py-2.5 text-sm';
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

export default function GoldAiTutorPanel({userId,sessionId,questionId,showStatus=false,observePedagogy=false}:{
  userId:string;sessionId:string;questionId:string;showStatus?:boolean;observePedagogy?:boolean;
}){
  const [state,setState]=useState<TutorResponse|null>(null);
  const report=usePedagogicalReporter(observePedagogy?userId:null,'gv_adm_c1_2026',sessionId);
  const shownLesson=state?.status==='lesson'&&['learn','practice','practical'].includes(state.stage)?state.cycleId:null;
  const observedLesson=useRef<{report:typeof report;key:string}|null>(null);
  useEffect(()=>{
    if(!report||!shownLesson){observedLesson.current=null;return;}
    const key=questionId+':'+shownLesson;
    if(observedLesson.current?.key===key&&observedLesson.current.report===report)return;
    observedLesson.current={key,report};
    report({kind:'tutor_assistance',surface:'tutor',questionId});
  },[report,shownLesson,questionId]);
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
  // No UI for missing/unauthorized content. If a clicked request fails, the
  // existing audited explanation above remains intact.
  if(!state)return showStatus?<p role="status" className="text-sm text-slate-600">Comprobando disponibilidad del ejemplo práctico…</p>:null;
  if(state.status!=='available'&&state.status!=='lesson')return requested||showStatus
    ? <div role="status" className="mt-3 space-y-2 text-sm text-slate-600">
      <p>{requested?'No se ha podido mostrar el ejemplo. No se realizará otro intento de pago automáticamente.':'No se ha confirmado ayuda de IA para esta pregunta. Puede faltar una fuente compatible o la sincronización del intento.'} Conserva la explicación auditada.</p>
      <button type="button" className={secondary} disabled={busy} onClick={()=>{setState(null);setProbeRevision(n=>n+1);}}>Comprobar disponibilidad (sin consumo de IA)</button>
    </div>
    : null;
  return (
    <section aria-label="Preparador GOLD AI" className="mt-3 border-t border-slate-200 pt-3 space-y-3">
      <h3 className="q-title flex items-center gap-2"><Brain size={17} className="text-indigo-600" aria-hidden="true"/> Ayuda del tutor</h3>
      {state.status==='available'?(
        <>
          <p className="text-sm text-slate-600">Entiende este error mediante un ejemplo práctico y una reflexión.</p>
          <button type="button" className={primary} disabled={busy} onClick={()=>void teach()}>
            {busy?'Preparando explicación…':'Explícamelo de otra manera'}
          </button>
        </>
      ):state.stage==='learn'||state.stage==='practice'||state.stage==='practical'?(
        <>
          <p className="text-xs text-slate-500">Explicación complementaria generada por IA. La solución auditada sigue siendo la referencia.</p>
          <p className="whitespace-pre-wrap text-sm text-slate-800">{state.lesson.explanation}</p>
          {state.lesson.contrast&&<div className="rounded-xl border border-slate-200 p-3 text-sm text-slate-800">
            <p className="font-bold mb-1">Distingue los conceptos</p>
            <p className="whitespace-pre-wrap">{state.lesson.contrast}</p>
          </div>}
          <div className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-950">
            <b>Recuerda:</b> {state.lesson.remember}
          </div>
          <div className="space-y-1 text-sm">
            <b>Explícatelo con tus palabras</b>
            <p>{state.lesson.selfCheck}</p>
            <p className="text-xs text-slate-500">Reflexiona antes de continuar; no se guarda ni puntúa tu reflexión.</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 space-y-1 text-xs text-slate-600">
            <p className="flex items-center gap-2 font-bold"><BookOpen size={15}/>{state.lesson.source.label}</p>
            <p>{state.lesson.source.lawReference}</p><p className="whitespace-pre-wrap">{state.lesson.source.quote}</p>
          </div>
          {state.stage==='practical'?<p className="text-xs text-slate-500">Continúa tu práctica habitual. Esta explicación no registra una evaluación ni una comprobación de retención independiente.</p>:
            <button type="button" className={primary} disabled={busy} onClick={()=>void begin(state)}>
              {busy?'Preparando…':state.stage==='practice'?'Continuar comprobación':'Comprobar sin ayuda'}
            </button>}
        </>
      ):(
        <div className="space-y-2 text-sm text-slate-700">
          <p className="flex gap-2 items-center"><CheckCircle2 size={17}/>{state.stage==='finished'?'Ciclo completado.':'Comprobación inicial registrada.'}</p>
          {state.dueAt&&<p>Repaso de retención: {formatDue(state.dueAt)}. Podrás consultarlo en GOLD-LEARNING cuando esté pendiente.</p>}
        </div>
      )}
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
    <div className="q-gold-due rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 space-y-2">
      <p className="q-title">Comprueba tu aprendizaje</p>
      <p className="text-xs text-slate-600">Recupera una comprobación pendiente o un repaso de retención, sin gastar IA.</p>
      <button type="button" className="q-button q-button--secondary px-3 py-2 text-sm"
        disabled={busy} onClick={()=>void open()}>{busy?'Consultando…':'Consultar comprobaciones pendientes'}</button>
      {message&&<p role="status" className="text-xs text-slate-600">{message}</p>}
      {question&&<AssessmentDialog key={question.cycleId+':'+question.phase} question={question}
        send={send} busy={busy} onClose={()=>setQuestion(null)} onGrade={g=>setMessage(g.dueAt?'Repaso de retención programado para '+formatDue(g.dueAt)+'.':'Comprobación registrada.')}/>}
    </div>
  );
}
