import {useEffect,useRef,useState,type ReactNode} from 'react';
import {BookOpen,Loader2} from 'lucide-react';
import type {GoldManualTarget} from '../../lib/goldCoachPlan';
import type {GoldReaderContext} from '../../lib/goldJourneyApi';
import {getStudyVersionBody} from './studyTopicsApi';
import {goldFocusedSection} from './goldFocusedSection';
import {goldReaderHeading} from './goldReaderAnchor';
import MarkdownBody from './MarkdownBody';
import './studyReader.css';
import './studyEditorial.css';

/** This reader is deliberately not the general library. */
export default function GoldFocusedReader({target,onReturn,renderContinuation}:{target:GoldManualTarget;onReturn:()=>void;renderContinuation:(manual:GoldReaderContext)=>ReactNode}){
 const [body,setBody]=useState<string|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const article=useRef<HTMLElement|null>(null);
 useEffect(()=>{
   let active=true;setBody(null);setError(false);
   void getStudyVersionBody(target.versionId).then(source=>{
     if(!active)return;
     const section=goldFocusedSection(source,target.anchor);
     if(!section){setError(true);return;}setBody(section);
   },()=>{if(active)setError(true);});
   return()=>{active=false;};
 },[target.versionId,target.anchor,retry]);
 return <section aria-label="Lectura dirigida GOLD" className="study-reader q-panel rounded-xl border border-slate-200 bg-white" data-testid="gold-focused-reader">
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-6">
   <p className="flex items-center gap-2 text-sm font-semibold text-slate-700"><BookOpen size={16} aria-hidden="true"/>Tu apartado de estudio</p>
   <button type="button" className="text-xs font-medium text-indigo-700 hover:underline" onClick={onReturn}>Ver mi itinerario GOLD</button>
  </div>
  {error?<div className="p-5" role="alert"><p>No se ha podido localizar el apartado exacto del manual. Tu progreso se conserva.</p><button className="q-button q-button--secondary mt-3 px-3 py-2 text-sm" onClick={()=>setRetry(n=>n+1)}>Reintentar lectura</button></div>:
   body===null?<div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-600" role="status"><Loader2 size={16} className="animate-spin motion-reduce:animate-none"/>Preparando tu apartado…</div>:<>
   <article ref={article} className="study-prose mx-auto max-w-[74ch] px-4 py-5 sm:px-8 sm:py-7" data-testid="gold-focused-article"><MarkdownBody body={body} focused/></article>
   <div className="sticky bottom-[calc(var(--qt-mobile-nav-height)+env(safe-area-inset-bottom))] lg:bottom-0 z-20 bg-white">{renderContinuation({...target,hasRenderedTarget:()=>!!(article.current&&goldReaderHeading(article.current,target.anchor))})}</div>
   </>}
 </section>;
}
