import {Route,ArrowLeft} from 'lucide-react';
type Phase='next'|'reading'|'practice'|'feedback';
const steps=[{id:'reading',label:'Estudio'},{id:'practice',label:'Práctica'},{id:'feedback',label:'Comprobación'}] as const;
export function GoldWorkspaceHeader({phase,topic,disabled,onExit,integrated=false}:{phase:Phase;topic?:number;disabled:boolean;onExit:()=>void;integrated?:boolean}){
 const active=steps.findIndex(s=>s.id===phase);
 return <header data-testid="gold-workspace-header" className={(integrated?'q-content-width q-panel px-3 py-3 mb-3 sm:px-5':'sticky top-0 z-30 mx-auto w-full max-w-5xl rounded-b-xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-5')+(phase==='practice'?' hidden lg:block':'')} style={integrated?undefined:{paddingTop:'max(.75rem, env(safe-area-inset-top))'}}>
   <div className="flex items-center justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2">{!integrated&&<Route className="shrink-0 text-indigo-600" size={24} aria-hidden="true"/>}<div>{!integrated&&<h1 className="text-sm font-bold tracking-wide text-slate-900 sm:text-base">GOLD-LEARNING</h1>}<p className="text-sm font-medium text-slate-600">{topic?'Tema '+topic:'Tu sesión de aprendizaje'}</p></div></div>
    {(!integrated||phase==='practice')&&<button type="button" disabled={disabled} onClick={onExit} className="q-button q-button--secondary inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs"><ArrowLeft size={14} aria-hidden="true"/>{integrated?'Pausar sesión':'Salir de GOLD'}</button>}
   </div>
   <ol aria-label="Fases de tu sesión GOLD" className="mt-3 grid grid-cols-3 gap-2">
    {steps.map((step,i)=><li key={step.id} aria-current={active===i?'step':undefined} className={'flex min-w-0 items-center justify-center gap-1 rounded-lg px-1 py-2 text-center text-xs font-medium '+(i===active?'bg-indigo-100 text-indigo-900':'bg-slate-100 text-slate-600')}><span aria-hidden="true">{i+1}.</span>{step.label}</li>)}
   </ol>
 </header>;
}
