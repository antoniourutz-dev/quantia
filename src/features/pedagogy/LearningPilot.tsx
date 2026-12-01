import { useState } from 'react';
import { activityKey,conceptKey } from './learningEngine';
import { emptyLedger,expose,exposeCase,submitItem,submitCase,pilotItems,pilotPlan,pilotConcepts,multiFacts,caseActivities,type PilotLedger,type PilotItem } from './pilotSession';
import type { CaseAnswer } from './atlasLearningAdapter';

type Active={kind:'item';item:PilotItem;attemptId:string}|{kind:'case';attemptId:string};
const reasonText={due:'Repaso pendiente','recent-error':'Reforzar error',unassessed:'Primera comprobación',transfer:'Transferir',scheduled:'Repaso programado'};
const topicLabel:Record<string,string>={'T01':'Constitución','T09':'Empleo público','T12':'Ergonomía'};
const shortTopic=(s:string)=>s.slice(-3);
const timeAt=(n:number)=>new Date(Date.UTC(2026,11,n,12)).toISOString();
const button='rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40';
function FormatVisual({format}:{format:PilotItem['format']}){
 if(format==='decision')return <svg viewBox="0 0 360 112" className="w-full max-w-md" role="img" aria-label="Esquema abstracto de decisión constitucional, sin respuestas"><rect x="122" y="5" width="116" height="32" rx="7" fill="#23466b"/><text x="180" y="25" textAnchor="middle" fill="white" fontSize="12">Derecho invocado</text><path d="M180 37 V55 H70 V68 M180 55 V68 M180 55 H290 V68" fill="none" stroke="#64788b" strokeWidth="2"/>{[20,130,240].map((x,i)=><g key={x}><rect x={x} y="68" width="100" height="35" rx="6" fill="#e1eaf2"/><text x={x+50} y="90" textAnchor="middle" fill="#23466b" fontSize="12">Vía {i+1}</text></g>)}</svg>;
 if(format==='clock')return <svg viewBox="0 0 360 112" className="w-full max-w-md" role="img" aria-label="Tres relojes separados, sin hechos iniciales ni plazos">{[60,180,300].map((x,i)=><g key={x}><circle cx={x} cy="40" r="29" fill="#eff5f8" stroke="#23466b" strokeWidth="3"/><path d={'M'+x+' 21 V40 l15 8'} fill="none" stroke="#28785a" strokeWidth="3" strokeLinecap="round"/><text x={x} y="85" fill="#23466b" textAnchor="middle" fontSize="11">{['Falta','Sanción','Cancelación'][i]}</text><text x={x} y="102" fill="#64788b" fontSize="10" textAnchor="middle">¿Inicio?</text></g>)}</svg>;
 return <svg viewBox="0 0 360 130" className="w-full max-w-md" role="img" aria-label="Ilustración esquemática de puesto con pantalla, teclado, asiento y reposapiés, sin respuestas"><rect x="0" y="0" width="360" height="130" rx="12" fill="#edf3f7"/><path d="M165 76 H320 V83 H165Z M175 83 V121 M309 83 V121" stroke="#7d8c99" strokeWidth="5" fill="#c6a381"/><rect x="222" y="16" width="65" height="42" rx="3" fill="#23466b"/><rect x="227" y="21" width="55" height="31" rx="2" fill="#d5e5ee"/><path d="M254 58 V68 H239 H270" stroke="#64788b" strokeWidth="4" fill="none"/><path d="M185 70 H234 L242 76 H177Z" fill="#627c8d"/><path d="M71 34 L80 90 H144 M112 90 V112 M91 118 H134" stroke="#23466b" strokeWidth="7" fill="none" strokeLinecap="round"/><path d="M158 119 L195 108 L207 119Z" fill="#7395aa"/><circle cx="100" cy="24" r="12" fill="#d8b28e"/><path d="M99 40 L99 77 L137 82 L151 109 M104 49 L132 70 H181" stroke="#668e84" strokeWidth="13" fill="none" strokeLinecap="round"/></svg>;
}
export default function LearningPilot(){
 const [ledger,setLedger]=useState<PilotLedger>(emptyLedger);
 const [day,setDay]=useState(1);
 const [active,setActive]=useState<Active|null>(null);
 const [choice,setChoice]=useState('');
 const [caseAnswers,setCaseAnswers]=useState<Record<string,string>>({});
 const [feedback,setFeedback]=useState('');
 const now=timeAt(day);
 const {states,plan}=pilotPlan(ledger,now);
 function start(key:string){
  const item=pilotItems.find(i=>activityKey(i.ref)===key);
  const attemptId='pilot-'+crypto.randomUUID();
  setFeedback('');setChoice('');setCaseAnswers({});
  if(item){setLedger(l=>expose(l,key,attemptId,now));setActive({kind:'item',item,attemptId});}
  else if(caseActivities.some(a=>activityKey(a)===key)){setLedger(l=>exposeCase(l,attemptId,now));setActive({kind:'case',attemptId});}
 }
 function check(){
  if(!active)return;
  if(active.kind==='item'){
   if(!choice)return;
   const result=submitItem(ledger,{id:active.attemptId,activityKey:activityKey(active.item.ref),at:now,assisted:false,answerId:choice});
   setLedger(result.ledger);setFeedback((result.pass?'Correcto. ':'Revisar. ')+result.feedback);
  }else{
   const answers:CaseAnswer[]=Object.entries(caseAnswers).filter(([,v])=>v!=='').map(([targetId,ruleId])=>({targetId,ruleId}));
   const result=submitCase(ledger,active.attemptId,now,answers);setLedger(result.ledger);
   setFeedback('Detectados: '+result.report.detected+' · Fundamentos correctos: '+result.report.correctRules+' · Omisiones: '+result.report.omitted+' · Falsas alarmas: '+result.report.falseAlarms+' · Reglas erróneas: '+result.report.wrongRules+'. El caso no acredita conformidad general.');
  }
  setActive(null);
 }
 return <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-800">
  <div className="mx-auto max-w-5xl space-y-5">
   <header><p className="text-xs font-bold tracking-widest text-slate-500">KUANTIA / LEARNING ENGINE / LE-02</p><h1 className="mt-2 text-3xl font-bold">Un plan, tres materias</h1><p className="mt-2 text-sm text-slate-600">Laboratorio aislado. Calendario simulado, datos de prueba y progreso temporal; no se guarda en tu cuenta ni acredita aprendizaje real.</p></header>
   <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4"><strong>Día simulado {day}</strong><button className={button} disabled={!!active} onClick={()=>setDay(d=>d+1)}>Avanzar un día</button><button className={button} disabled={!!active} onClick={()=>{setLedger(emptyLedger());setDay(1);setFeedback('');}}>Reiniciar piloto</button><span className="text-sm text-slate-600">{ledger.events.length} resultados registrados</span></div>
   {active&&<section aria-label="Actividad actual" className="space-y-4 rounded-xl border bg-white p-5">
    {active.kind==='item'?<><p className="text-xs font-bold text-slate-500">{shortTopic(active.item.ref.concept.topic)} · {active.item.ref.kind}</p><FormatVisual format={active.item.format}/><h2 className="text-xl font-bold">{active.item.prompt}</h2><fieldset className="space-y-2"><legend className="sr-only">Respuesta</legend>{active.item.options.map(o=><label key={o.id} className="flex cursor-pointer gap-3 rounded-lg border p-3"><input type="radio" name="pilot-choice" checked={choice===o.id} onChange={()=>setChoice(o.id)}/>{o.label}</label>)}</fieldset></>:<><FormatVisual format="spatial"/><h2 className="text-xl font-bold">Inspección de un nuevo puesto</h2><p className="text-sm">Selecciona la exigencia incumplida o indica que no detectas incumplimiento en ese elemento. Solo se evalúan los hechos descritos.</p>{multiFacts.map(f=><label key={f.id} className="block rounded-lg border p-3"><strong>{f.label}</strong><span className="block text-sm">{f.fact}</span><select className="mt-2 w-full rounded border p-2" value={caseAnswers[f.id]??''} onChange={e=>setCaseAnswers(old=>({...old,[f.id]:e.target.value}))}><option value="">No señalar incumplimiento</option><option value="chair">Ajustes del asiento</option><option value="keyboard">Superficie mate del teclado</option><option value="footrest">Disponibilidad de reposapiés</option></select></label>)}</>}
    <div className="flex flex-wrap gap-2"><button className="rounded-lg bg-slate-800 px-4 py-2 font-semibold text-white disabled:opacity-40" disabled={active.kind==='item'&&!choice} onClick={check}>Comprobar respuesta</button><button className={button} onClick={()=>{setActive(null);setFeedback('Actividad abandonada: queda registrada como vista.');}}>Abandonar actividad</button></div>
   </section>}
   {feedback&&<p role="status" className="rounded-lg border border-slate-300 bg-white p-4">{feedback}</p>}
   <section aria-label="Plan común" className="space-y-3"><h2 className="text-xl font-bold">Plan personal</h2>{plan.map(p=>{
    const c=pilotConcepts.find(c=>conceptKey(c.ref)===conceptKey(p.concept))!;
    const s=states.find(s=>conceptKey(s.concept)===conceptKey(p.concept))!;
    const key=p.activity?activityKey(p.activity):null;
    return <article key={conceptKey(p.concept)} className="rounded-xl border bg-white p-4"><p className="text-xs font-semibold text-slate-500">{shortTopic(p.concept.topic)} · {topicLabel[shortTopic(p.concept.topic)]} · {c.article}</p><h3 className="mt-1 font-bold">{c.label}</h3><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span>{reasonText[p.reason]}</span><span>Transferencias independientes: {s.transferIndependentPasses}</span><span>Repasos independientes: {s.delayedIndependentPasses}</span>{p.dueDay&&<span>Próximo: {p.dueDay}</span>}</div><button className={button+' mt-3'} disabled={!key||!!active} onClick={()=>key&&start(key)}>{key?'Iniciar '+c.label:p.reason==='scheduled'?'Sin actividad pendiente':'Sin variante inédita disponible'}</button></article>;
   })}</section>
  </div>
 </main>;
}
