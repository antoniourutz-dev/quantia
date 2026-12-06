import { useState } from 'react';
import { blocks, candidates, phraseToDigits, type DictionaryVersion } from './memoryModel';
import { grammarModes, parseDatum, reconstructDatum, type GrammarMode, type Segment } from './memoryGrammar';

const field='w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';
const button='rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50';
export default function GrammarCalculator({version}:{version:DictionaryVersion}){
  const [mode,setMode]=useState<GrammarMode>('article');
  const [input,setInput]=useState('47.1.e).2º');
  const [answers,setAnswers]=useState<Record<number,string>>({});
  const [checked,setChecked]=useState(false);
  const [showPlan,setShowPlan]=useState(true);
  const reset=(value:string)=>{setInput(value);setAnswers({});setChecked(false);setShowPlan(true);};
  const parsed=parseDatum(mode,input);
  const sample=grammarModes.find(m=>m.id===mode)?.example||'';
  const slots=parsed.ok?parsed.value.segments.filter((p):p is Extract<Segment,{kind:'number'}>=>p.kind==='number'):[];
  const codes=slots.map((_,i)=>phraseToDigits(answers[i]||'')||'');
  const reconstructed=parsed.ok?reconstructDatum(parsed.value,codes):null;
  return <section aria-label="Gramática universal" className="space-y-4">
    <p className="text-sm text-slate-600">Elige primero el tipo de dato. Así se conservan las diferencias entre un artículo, una fecha, una fracción y un plazo.</p>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="block space-y-1 text-sm font-bold">Tipo de dato<select className={field} value={mode} onChange={e=>{const next=e.target.value as GrammarMode;setMode(next);reset(grammarModes.find(m=>m.id===next)?.example||'');}}>{grammarModes.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
      <label className="block space-y-1 text-sm font-bold">Dato a memorizar<input className={field} maxLength={256} value={input} onChange={e=>reset(e.target.value)} placeholder={sample}/></label>
    </div>
    {!parsed.ok?<p role="status" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{parsed.reason}</p>:<>
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-xs font-bold text-slate-500">Referencia normalizada</p>
        <p className="break-words text-xl font-black text-indigo-800">{parsed.value.canonical}</p>
        {parsed.value.original!==parsed.value.canonical&&<p className="mt-1 break-words text-xs text-slate-600">Original conservado: {parsed.value.original}</p>}
      </div>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-black">Plan mnemotécnico por campos</h4>
        <button type="button" className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold" onClick={()=>setShowPlan(v=>!v)}>{showPlan?'Ocultar palabras':'Mostrar palabras'}</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {parsed.value.segments.filter(p=>p.kind!=='separator').map((p,i)=><div key={i} className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs font-bold text-slate-500">{p.role}</p>
          <p className="mt-1 font-bold">{p.literal}</p>
          {p.kind==='number'?<>
            {p.literal!==p.code&&<p className="text-xs text-slate-500">Código: {p.code}</p>}
            {showPlan&&<p className="mt-2 text-base font-black text-indigo-700">{blocks(p.code,version).map(b=>candidates(b,version)[0]||b).join(' + ')}</p>}
          </>:<p className="mt-2 text-xs text-slate-500">Marcador de estructura: no aporta cifras.</p>}
        </div>)}
      </div>
      <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
        <h4 className="font-black">Comprobar la reconstrucción</h4>
        <p className="text-sm text-slate-600">Escribe una palabra o bloques de palabras por cada campo numérico. No se mezclan las unidades, los niveles ni los ceros iniciales. Los marcadores no numéricos permanecen en el plan.</p>
        {slots.map((p,i)=><label key={i} className="block space-y-1 text-sm font-bold">{p.role} · campo {i+1}<input className={field} value={answers[i]||''} onChange={e=>{setAnswers(a=>({...a,[i]:e.target.value}));setChecked(false);}} placeholder="Tus palabras" autoComplete="off"/></label>)}
        <button type="button" className={button} disabled={slots.some((_,i)=>!(answers[i]||'').trim())} onClick={()=>setChecked(true)}>Verificar reconstrucción</button>
        {checked&&<div role="status" className={'rounded-xl p-3 text-sm '+(reconstructed?'bg-emerald-50 text-emerald-900':'bg-rose-50 text-rose-900')}>
          <p className="font-bold">{reconstructed?'Reconstrucción correcta: '+reconstructed:'Algún campo no coincide; revisa los bloques.'}</p>
          {!reconstructed&&slots.map((p,i)=>codes[i]===p.code?null:<p key={i} className="mt-1">{p.role}: obtenido {codes[i]||'sin código'}, esperado {p.code}.</p>)}
        </div>}
      </div>
      {parsed.value.notes.map(note=><p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900" key={note}>{note}</p>)}
    </>}
    <p className="text-xs text-slate-500">Gramática 1.0, propuesta técnica. No interpreta libremente toda la prosa jurídica ni calcula vencimientos. Los límites, unidades y marcadores deben proceder de una regla legal verificada.</p>
  </section>;
}
