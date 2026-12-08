import {Loader2} from 'lucide-react';
import {useState} from 'react';
import {readPrefs} from './readerPrefs';

/** One stable loading surface while catalog, reader code and text become ready. */
export default function StudyReaderPending({embedded=false,onClose,closeLabel='Volver al temario'}:{embedded?:boolean;onClose?:()=>void;closeLabel?:string}={}){
 const [theme]=useState(()=>readPrefs().theme);
 const [background,color]=theme==='dark'?['#0f172a','#94a3b8']:theme==='sepia'?['#f7f2e7','#7a6a55']:['#ffffff','#64748b'];
 return <div role="status" aria-live="polite" className={`${embedded?'absolute':'fixed'} inset-0 z-[80] flex items-center justify-center`} style={{background:`var(--sr-bg, ${background})`,color:`var(--sr-muted, ${color})`}}>
  <Loader2 className="mr-2.5 h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true"/>
  <span className="text-sm font-bold">Abriendo el apartado…</span>
  {onClose && <button type="button" className="absolute left-4 top-4 rounded-xl border px-4 py-3 text-sm font-bold" onClick={onClose}>{closeLabel}</button>}
 </div>;
}
