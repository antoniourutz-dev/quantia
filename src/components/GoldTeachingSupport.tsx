import {useEffect,useId,useState} from 'react';
import {BookOpen,ChevronDown,Loader2} from 'lucide-react';
import type {GoldTeachingSupportModel} from '../lib/goldTeaching';
type Props={userId:string;journeyId:string;phase:'reading'|'feedback';round:number;disabled:boolean;compact?:boolean};

/** An optional teaching aid, not a new navigation step. Closed by default. */
export default function GoldTeachingSupport(props:Props){
 // Never carry an opened explanation across accounts, objectives or phases.
 return <TeachingAid key={JSON.stringify([props.userId,props.journeyId,props.phase])} {...props}/>;
}
function TeachingAid({userId,journeyId,phase,round,disabled,compact=false}:Props){
 const [open,setOpen]=useState(false),[retry,setRetry]=useState(0);
 const [result,setResult]=useState<GoldTeachingSupportModel|null>(null);
 const [status,setStatus]=useState<'idle'|'loading'|'ready'|'error'>('idle');
 const id=useId();
 useEffect(()=>{
   let active=true;setResult(null);
   if(!open||disabled){setStatus('idle');if(disabled)setOpen(false);return()=>{active=false;};}
   setStatus('loading');
   // Load the API only on demand; the reader and coach need not import its
   // history and data-access dependencies just to render a collapsed control.
   void import('../lib/goldTeachingApi').then(async m=>{
     if(!active)return;
     const value=await m.loadGoldTeachingSupport(userId,journeyId,phase);
     if(active){setResult(value);setStatus('ready');}
   }).catch(()=>{if(active)setStatus('error');});
   return()=>{active=false;};
 },[userId,journeyId,phase,open,disabled,retry]);
 return <div className={compact?'w-full text-xs':'rounded-xl border border-current/10 p-3 text-sm'}>
   <button type="button" disabled={disabled} aria-expanded={open&&!disabled} aria-controls={id} onClick={()=>{if(!disabled)setOpen(v=>!v);}} className="inline-flex min-h-8 items-center gap-1.5 font-semibold disabled:opacity-50">
     <BookOpen size={15} aria-hidden="true"/>{phase==='feedback'?'Entender el error':round>=2?'Refuerzo alternativo':'Cómo estudiar este apartado'}<ChevronDown size={14} className={open?'rotate-180':''} aria-hidden="true"/>
   </button>
   {open&&!disabled&&<div id={id} className="mt-1 max-h-[30svh] overflow-y-auto space-y-2 border-t border-current/10 pt-2 pr-1">
     {status==='loading'&&<p role="status" className="flex items-center gap-2"><Loader2 size={14} className="animate-spin"/>Preparando el apoyo…</p>}
     {status==='error'&&<p role="alert">No se ha podido cargar el apoyo. Puedes continuar con el manual. <button type="button" className="font-bold underline" onClick={()=>setRetry(n=>n+1)}>Reintentar apoyo</button></p>}
     {status==='ready'&&!result&&<p>No hay un error confirmado para explicar en este bloque.</p>}
     {status==='ready'&&result&&<>
       <p className="font-bold">{result.diagnosis.label}</p>
       {result.basis!=='target'&&<p>{result.basis==='confirmed_result'?'Se ha registrado una pregunta no acertada en este bloque.':'El historial disponible contiene una respuesta no acertada.'} {result.focus?'Del conocimiento objetivo.':'De otro conocimiento del apartado.'} La causa del error todavía no está demostrada.</p>}
       <p>{result.strategy}</p>
       {round>=2&&phase==='reading'&&<p className="font-medium">Intenta explicarlo sin mirar antes de consultar la solución.</p>}
       {result.explanation&&<details className="rounded-lg border border-current/10 px-2 py-1.5"><summary className="cursor-pointer font-semibold">Consultar explicación existente</summary><p className="mt-2 whitespace-pre-wrap leading-relaxed">{result.explanation}</p>{result.reference&&<p className="mt-2 font-medium">Referencia del banco: {result.reference}</p>}<p className="mt-2 opacity-80">Recordar esta respuesta no equivale a demostrar comprensión independiente.</p></details>}
     </>}
   </div>}
 </div>;
}
