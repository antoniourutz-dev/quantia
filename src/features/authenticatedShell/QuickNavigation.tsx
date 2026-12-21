import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { useAudioNavigation } from '../audio/AudioProvider';
import { useAppLocale } from '../../lib/locale';
import type { ShellView } from './shellTypes';

const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
type Props={
  topics:boolean; aptitude:boolean; gold:boolean; memory:boolean; manager:boolean;
  onPlan?:()=>void;
  onSelect:(view:ShellView)=>void;
};
export default function QuickNavigation({onPlan,topics,aptitude,gold,memory,manager,onSelect}:Props){
  const audio=useAudioNavigation();
  const eu=useAppLocale()==='eu';
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [cursor,setCursor]=useState(0);
  const trigger=useRef<HTMLButtonElement>(null);
  const ref=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const show=()=>{setCursor(0);setQuery('');setOpen(true);};
  useDialogA11y({open,onClose:()=>setOpen(false),containerRef:ref,initialFocusRef:input});
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(!trigger.current?.getClientRects().length||e.defaultPrevented||e.repeat||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k')return;
      if(document.querySelector('[aria-modal="true"]')&&!open)return;
      e.preventDefault();
      if(open)setOpen(false);else show();
    }
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  },[open]);
  const items:Array<[ShellView|'week',string,string,boolean?]>=[
    ['dashboard',eu?'Hasiera':'Inicio','hoy sesión plan gaur',!manager],
    ['week',eu?'Nire astea':'Mi semana','horario agenda organizar planificación plan egutegia',!!onPlan],
    ['test-selection',eu?'Testa egin':'Realizar test','test simulacro errores fallos casos prácticos repaso práctico desafio examen azterketa'],
    ['aptitudes','Psicotécnicos y competencias','aptitudes lógica personalidad estilo tablas relojes figuras dominós jeroglíficos',aptitude],
    ['study-topics',eu?'Gai-zerrenda':'Temario','temas manual leer lectura ikasi',topics],
    ['study-bank',eu?'Galdera-bankua':'Banco de preguntas','preguntas buscar estudio ikasketa'],
    ['study-notes',eu?'Oharrak eta azpimarrak':'Notas y subrayados','guardados apuntes marcadores',!audio],
    ['study-audio','Kuantia Audio','escuchar audios entzun',audio],
    ['study-memory','Memoria','repaso',memory],
    ['gold-learning','GOLD-LEARNING','guiado',gold],
    ['stats',eu?'Estatistikak':'Estadísticas','progreso evolución resultados aciertos nota'],
    ['settings',eu?'Doikuntzak':'Ajustes','cuenta preferencias perfil objetivo fecha examen'],
  ];
  const filtered=items.filter(([,label,hints,allowed])=>allowed!==false&&normalize(label+' '+hints).includes(normalize(query)));
  const go=(view:ShellView|'week')=>{setOpen(false);if(view==='week')onPlan?.();else onSelect(view);};
  const label=eu?'Joan atal batera':'Ir a una sección';
  return <>
    <button type="button" ref={trigger} aria-haspopup="dialog" aria-expanded={open} aria-keyshortcuts="Control+k Meta+k" onClick={show}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-indigo-400">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <span className="sr-only xl:not-sr-only">{eu?'Bilatu':'Buscar'}</span>{' '}<kbd className="hidden text-xs text-slate-500 xl:inline">Ctrl K</kbd>
    </button>
    {open&&createPortal(<div className="fixed inset-0 z-[120] flex items-start justify-center bg-slate-950/45 px-3 pt-[10dvh]" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
      <div role="dialog" aria-modal="true" aria-label={label} ref={ref} className="w-full max-w-lg rounded-2xl bg-white p-3 text-left shadow-2xl">
        <div className="flex items-center gap-2"><input ref={input} aria-label={label} placeholder={label} type="search" className="h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-base" value={query} onChange={e=>{setQuery(e.target.value);setCursor(0);}}
          onKeyDown={e=>{
            if(!filtered.length)return;
            if(e.key==='Enter'){e.preventDefault();go(filtered[cursor]?.[0]??filtered[0][0]);}
            if(e.key==='ArrowDown'||e.key==='ArrowUp'){
              e.preventDefault();
              const i=(cursor+(e.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length;
              setCursor(i);ref.current?.querySelectorAll('[data-destination]')[i]?.scrollIntoView?.({block:'nearest'});
            }
          }}/>
          <button type="button" className="min-h-11 px-2 text-sm text-indigo-700" onClick={()=>setOpen(false)}>{eu?'Itxi':'Cerrar'}</button>
        </div>
        <div className="mt-2 max-h-[55dvh] overflow-y-auto">
          {filtered.map(([view,name],i)=><button type="button" key={view} data-destination={view} onClick={()=>go(view)} className={'flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-sm font-semibold hover:bg-slate-100 '+(i===cursor?'bg-indigo-50 text-indigo-800':'text-slate-700')}>{name}<span aria-hidden="true">→</span></button>)}
          {!filtered.length&&<p role="status" className="p-3 text-sm text-slate-600">{eu?'Ez dago emaitzarik':'No se encontraron secciones'}</p>}
        </div>
      </div>
    </div>,document.body)}
  </>;
}
