import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown,Search} from 'lucide-react';
import type {GoldTopicChoice} from '../lib/goldCoachPlan';
import {shortStudyTopicTitle} from '../lib/studyTopicTitles';

const curriculum='gv_adm_c1_2026';
const integral='Formación integral · Todos los temas';
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const short=(t:GoldTopicChoice)=>shortStudyTopicTitle(curriculum,t.topicNumber,t.title);
const topicLabel=(t:GoldTopicChoice)=>'Tema '+t.topicNumber+' · '+short(t);

export function filterGoldTopics(topics:readonly GoldTopicChoice[],query:string):GoldTopicChoice[]{
 const term=normalize(query),number=term.match(/^(?:tema\s*)?(\d+)$/);
 return [...topics].sort((a,b)=>a.topicNumber-b.topicNumber).filter(t=>{
   if(!term)return true;
   if(number)return String(t.topicNumber).startsWith(String(Number(number[1])));
   const haystack=normalize('tema '+t.topicNumber+' '+short(t)+' '+t.title);
   return term.split(/\s+/).every(word=>haystack.includes(word));
 });
}

/** Compact disclosure, not a second planning mode. Only authorized catalog
 * entries can be selected. Official titles remain searchable and unchanged. */
export default function GoldTopicPicker({topics,selected,disabled,onSelect}:{topics:readonly GoldTopicChoice[];selected:number|null;disabled:boolean;onSelect:(topic:number|null)=>void}){
 const labelId=useId(),valueId=useId(),panelId=useId();
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),search=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const current=topics.find(t=>t.topicNumber===selected);
 const matches=useMemo(()=>filterGoldTopics(topics,query),[topics,query]);
 const showIntegral=!normalize(query)||normalize(integral).includes(normalize(query));
 const numeric=normalize(query).match(/^(?:tema\s*)?(\d+)$/);
 const choose=(number:number|null)=>{
   if(disabled||number!==null&&!topics.some(t=>t.topicNumber===number))return;
   setOpen(false);setQuery('');trigger.current?.focus();onSelect(number);
 };
 useEffect(()=>{
   if(!open)return;
   search.current?.focus();
   const closeOutside=(event:PointerEvent)=>{
     if(event.target instanceof Node&&!root.current?.contains(event.target)){setOpen(false);setQuery('');}
   };
   document.addEventListener('pointerdown',closeOutside);
   return()=>document.removeEventListener('pointerdown',closeOutside);
 },[open]);
 useEffect(()=>{if(disabled){setOpen(false);setQuery('');}},[disabled]);
 return <div ref={root} className="relative min-w-0 space-y-1.5" onBlur={event=>{
   if(event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget)){setOpen(false);setQuery('');}
 }} onKeyDown={event=>{
   if(open&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);setQuery('');trigger.current?.focus();}
 }}>
   <p id={labelId} className="text-sm font-bold text-slate-900">¿Qué quieres estudiar?</p>
   <button ref={trigger} type="button" aria-labelledby={labelId+' '+valueId} aria-expanded={open} aria-controls={open?panelId:undefined}
    title={current?.title} disabled={disabled} onClick={()=>{setQuery('');setOpen(value=>!value);}}
    className="q-control flex min-h-11 w-full min-w-0 items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold">
     <span id={valueId} className="min-w-0 break-words">{selected===null?integral:current?topicLabel(current):'Tema '+selected}</span>
     <ChevronDown size={18} aria-hidden="true" className={'shrink-0 transition-transform '+(open?'rotate-180':'')}/>
   </button>
   {open&&!disabled&&<section id={panelId} aria-label="Elegir recorrido de estudio" className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-2 text-slate-900 shadow-sm">
     <div className="relative">
       <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/>
       <input ref={search} type="search" aria-label="Buscar tema" placeholder="Número o nombre del tema" value={query} onChange={event=>{setQuery(event.target.value);if(list.current)list.current.scrollTop=0;}}
         className="q-control block min-h-11 w-full min-w-0 py-2 pl-9 pr-3 text-sm" onKeyDown={event=>{
          if(event.key==='ArrowDown'){event.preventDefault();list.current?.querySelector<HTMLButtonElement>('button')?.focus();}
          if(event.key==='Enter'){
            event.preventDefault();
            const exact=numeric?matches.find(t=>t.topicNumber===Number(numeric[1])):undefined;
            if(exact)choose(exact.topicNumber);
            else if(matches.length===1&&!showIntegral)choose(matches[0].topicNumber);
            else if(!matches.length&&showIntegral)choose(null);
          }
       }}/>
     </div>
     <div ref={list} data-testid="gold-topic-list" className="max-h-[min(42vh,18rem)] min-w-0 space-y-0.5 overflow-y-auto overscroll-contain pr-1">
       {showIntegral&&<button type="button" aria-current={selected===null?'true':undefined} aria-label={integral} onClick={()=>choose(null)}
         className={'flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 '+(selected===null?'bg-indigo-50 text-indigo-900':'text-slate-800')}>
         <span className="min-w-0 break-words">Formación integral <span className="font-normal">· Todos los temas</span></span>{selected===null&&<Check size={17} aria-hidden="true" className="shrink-0"/>}
       </button>}
       {matches.map(t=><button type="button" key={t.topicNumber} data-topic-number={t.topicNumber} aria-label={topicLabel(t)} title={t.title}
         aria-current={selected===t.topicNumber?'true':undefined} onClick={()=>choose(t.topicNumber)}
         className={'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 '+(selected===t.topicNumber?'bg-indigo-50 text-indigo-900 font-semibold':'text-slate-800')}>
         <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold tabular-nums text-slate-700">Tema {t.topicNumber}</span>
         <span className="min-w-0 flex-1 break-words">{short(t)}</span>
         {selected===t.topicNumber&&<Check size={17} aria-hidden="true" className="shrink-0"/>}
       </button>)}
       {!matches.length&&!showIntegral&&<p role="status" className="p-3 text-sm text-slate-600">No se han encontrado temas.</p>}
     </div>
     <p className="px-1 text-xs text-slate-600" aria-live="polite">{matches.length} {matches.length===1?'tema':'temas'}</p>
   </section>}
 </div>;
}
