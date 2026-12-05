import {Loader2} from 'lucide-react';

/** One stable loading surface while catalog, reader code and text become ready. */
export default function StudyReaderPending(){
 return <div role="status" aria-live="polite" className="fixed inset-0 z-[80] flex items-center justify-center bg-white text-slate-600">
  <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-indigo-600" aria-hidden="true"/>
  <span className="text-sm font-bold">Abriendo el apartado…</span>
 </div>;
}
