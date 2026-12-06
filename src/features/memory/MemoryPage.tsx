import { createContext, useContext, useState } from 'react';
import { Brain, Calculator, BookOpen, Landmark, Clock, Target, Search, ArrowRight, CheckCircle, RefreshCw } from 'lucide-react';
import { sounds, dictionaryEntries, candidates, blocks, parseReference, phraseToDigits, encodeWord, encodePronunciation, laws, examples, deadlines, type LawId, type DictionaryVersion } from './memoryModel';
import GrammarCalculator from './GrammarCalculator';
import { atlasCoverage, atlasOfficialCall, atlasReviewedOn, filterAtlas, jurisdictions, topicOptions, topicLabel, technicalTopicNote, type AtlasRole, type Jurisdiction } from './lawAtlas';

const tabs = [
  {id:'academy',label:'Academia',icon:Brain},
  {id:'calculator',label:'Calculadora',icon:Calculator},
  {id:'dictionary',label:'Diccionario',icon:BookOpen},
  {id:'atlas',label:'Atlas de leyes',icon:Landmark},
  {id:'practice',label:'Entrenamiento',icon:Target},
  {id:'deadlines',label:'Plazos',icon:Clock},
] as const;
type Tab = typeof tabs[number]['id'];
const panel='rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm';
const button='rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50';
const field='w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';
const outline='rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';
const DictionaryContext=createContext<DictionaryVersion>('v0.1');
function WordCard({code}:{code:string}) {
  const version=useContext(DictionaryContext);
  const words=candidates(code,version);
  const entry=dictionaryEntries(version).find(e=>e.code===code);
  return <div className="min-w-[7rem] flex-1 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-center">
    <p className="text-xs font-bold tracking-wider text-indigo-600">{code}</p>
    {entry?.icon && <span className="mt-2 block text-4xl" aria-hidden="true">{entry.icon}</span>}
    <p className="mt-1 text-xl font-black text-slate-900">{words[0]||'Sin candidato'}</p>
    <p className="text-xs text-slate-600">{code.split('').map(n=>sounds[Number(n)]).join(' · ')}</p>
    {words.length>1&&<p className="mt-2 text-xs text-slate-600">Alternativas: {words.slice(1).join(', ')}</p>}
    {version==='v1.0'&&entry?.meaning&&<p className="mt-1 text-xs text-slate-600">{entry.meaning}</p>}
    {version==='v1.0'&&entry&&entry.legacyWord!==entry.word&&<p className="mt-1 text-xs text-slate-500">Anterior: {entry.legacyWord}</p>}
    {version==='v1.0'&&entry?.review&&<p className="mt-2 text-xs leading-relaxed text-amber-800">{entry.review}</p>}
  </div>;
}
function NumberCards({code}:{code:string}) {
  const version=useContext(DictionaryContext);
  return <div className="flex flex-wrap gap-2">{blocks(code,version).map((part,i)=><WordCard key={part+'-'+i} code={part}/>)}</div>;
}

const quiz = [
  {prompt:'¿Qué número corresponde a TORO?',answer:'14',hint:'T = 1; R = 4.'},
  {prompt:'¿Qué número corresponde a NIDO?',answer:'21',hint:'N = 2; D = 1.'},
  {prompt:'Escribe la palabra del diccionario para el 15.',answer:'tela',hint:'T = 1; L = 5.'},
  {prompt:'¿Qué número corresponde a TALÓN?',answer:'152',hint:'T = 1; L = 5; N = 2.'},
  {prompt:'¿Qué referencia representan LILA · TÉ? (usa un punto)',answer:'55.1',hint:'L = 5; L = 5. T = 1.'},
  {prompt:'Constitución: ¿qué artículo recoge la igualdad ante la ley?',answer:'14',hint:examples[0].scene},
  {prompt:'Constitución: ¿qué artículo regula el derecho de reunión?',answer:'21',hint:examples[1].scene},
  {prompt:'Ley 39/2015: ¿qué artículo establece la obligación de resolver?',answer:'21',hint:examples[4].scene},
  {prompt:'Constitución: ¿qué artículo y apartado trata la suspensión de determinados derechos en los estados de excepción o sitio?',answer:'55.1',hint:examples[2].scene},
  {prompt:'Ley 39/2015, art. 68.1: plazo general de subsanación, ¿cuántos días hábiles?',answer:'10',hint:deadlines[1].scene},
  {prompt:'Ley 39/2015, art. 122.1: ¿cuántos meses hay para recurrir en alzada un acto expreso?',answer:'1',hint:deadlines[2].scene},
  {prompt:'Ley 39/2015, art. 122.2: ¿cuántos meses como máximo para resolver y notificar la resolución de alzada?',answer:'3',hint:deadlines[3].scene},
];
function readProgress(userId:string) {
  try {
    const raw=JSON.parse(localStorage.getItem('quantia.memory.v01.'+userId)||'{}');
    return {attempts:Number.isSafeInteger(raw.attempts)&&raw.attempts>=0?raw.attempts:0,correct:Number.isSafeInteger(raw.correct)&&raw.correct>=0?raw.correct:0};
  } catch { return {attempts:0,correct:0}; }
}
export default function MemoryPage({userId}:{userId:string}) {
  const [tab,setTab]=useState<Tab>('academy');
  const [lawId,setLawId]=useState<LawId>('CE');
  const [reference,setReference]=useState('55.1');
  const [phrase,setPhrase]=useState('');
  const [query,setQuery]=useState('');
  const [atlasQuery,setAtlasQuery]=useState('');
  const [atlasTopic,setAtlasTopic]=useState(0);
  const [atlasJurisdiction,setAtlasJurisdiction]=useState<Jurisdiction|'all'>('all');
  const [atlasRole,setAtlasRole]=useState<AtlasRole>('all');
  const [mode,setMode]=useState<'reference'|'phrase'|'grammar'|'sounds'>('reference');
  const [pronunciation,setPronunciation]=useState('n o m o');
  const [version,setVersion]=useState<DictionaryVersion>(()=>{try{return localStorage.getItem('quantia.memory.dictionary.'+userId)==='v1.0'?'v1.0':'v0.1';}catch{return 'v0.1';}});
  const chooseVersion=(v:DictionaryVersion)=>{setVersion(v);try{localStorage.setItem('quantia.memory.dictionary.'+userId,v);}catch{ /* optional local setting */ }};
  const [quizIndex,setQuizIndex]=useState(0);
  const [answer,setAnswer]=useState('');
  const [result,setResult]=useState<boolean|null>(null);
  const [showHint,setShowHint]=useState(false);
  const [progress,setProgress]=useState(()=>readProgress(userId));
  const law=laws.find(l=>l.id===lawId)||laws[0];
  const parts=parseReference(reference);
  const matched=examples.find(e=>e.law===lawId&&e.ref===reference.trim());
  const current=quiz[quizIndex];
  const check=()=>{
    if(!answer.trim()||result!==null)return;
    const correct=answer.trim().toLowerCase()===current.answer;
    setResult(correct);
    const next={attempts:progress.attempts+1,correct:progress.correct+(correct?1:0)};
    setProgress(next);
    try {localStorage.setItem('quantia.memory.v01.'+userId,JSON.stringify(next));} catch { /* local progress optional */ }
  };
  const next=()=>{setQuizIndex(i=>(i+1)%quiz.length);setAnswer('');setResult(null);setShowHint(false);};
  const goToCalculator=(ref:string,id:LawId)=>{setReference(ref);setLawId(id);setMode('reference');setTab('calculator');};
  const atlasFiltered=filterAtlas(atlasQuery,atlasTopic,atlasJurisdiction,atlasRole);
  const filtered=dictionaryEntries(version).filter(e=>e.code.includes(query.trim())||e.word.toLowerCase().includes(query.trim().toLowerCase())||candidates(e.code,version).some(w=>w.toLowerCase().includes(query.trim().toLowerCase())));
  const explicitEncoding=encodePronunciation(pronunciation);
  const wordEncoding=phrase.trim()&&!/[\s+.]/u.test(phrase.trim())?encodeWord(phrase):null;
  return <DictionaryContext.Provider value={version}><section aria-label="Memoria legislativa" className="mx-auto max-w-6xl space-y-5">
    <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-800 p-5 text-white sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold"><Brain size={16}/> MEMORIA · Núcleo 1.0 (beta)</div>
          <h2 className="text-2xl font-black tracking-tight sm:text-4xl">Recuerda el número, no solo el contenido.</h2>
          <p className="mt-3 text-sm text-indigo-100 sm:text-base">Un código común para artículos, apartados y plazos. Aprende a convertir una referencia en una imagen mental y a recuperarla sin pistas.</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 text-center">
          <p className="text-3xl font-black tabular-nums">{progress.correct}/{progress.attempts}</p>
          <p className="text-xs text-indigo-100">Aciertos en este dispositivo</p>
        </div>
      </div>
    </div>
    <nav aria-label="Secciones de Memoria" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {tabs.map(({id,label,icon:Icon})=><button type="button" key={id} onClick={()=>setTab(id)} aria-current={tab===id?'page':undefined} className={'flex min-h-[3.5rem] items-center justify-center gap-2 rounded-xl border p-2 text-xs font-bold sm:text-sm '+(tab===id?'border-indigo-600 bg-indigo-600 text-white':'border-slate-200 bg-white text-slate-700 hover:border-indigo-300')}><Icon size={17} aria-hidden="true"/>{label}</button>)}
    </nav>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"><div className="max-w-xl"><p className="text-sm font-bold">Diccionario de trabajo</p><p className="text-xs text-slate-600">Elige la propuesta revisada solo si deseas cambiar tus anclas; la versión anterior permanece disponible.</p></div><select aria-label="Versión del diccionario" className={field+' max-w-xs'} value={version} onChange={e=>chooseVersion(e.target.value as DictionaryVersion)}><option value="v0.1">v0.1 · Original</option><option value="v1.0">v1.0 · Propuesta revisada</option></select></div>
    {tab==='academy'&&<div className="space-y-4">
      <div className={panel}><h3 className="text-xl font-black">01. Aprende el código</h3><p className="mt-2 text-sm text-slate-600">Cada cifra se asocia a grupos de sonidos. Vocales y h muda no cuentan. CH, RR y LL son unidades; LL y Y consonántica se agrupan con L por convención. La Y final vocálica no cuenta. X, W, préstamos y grupos de pronunciación dudosa pueden requerir el modo de sonidos explícitos.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{sounds.map((_,i)=><WordCard key={i} code={String(i)}/>)}</div>
      </div>
      <div className={panel}><h3 className="text-xl font-black">02. Convierte el número en una imagen</h3><div className="mt-4 grid gap-3 sm:grid-cols-3"><NumberCards code="14"/><NumberCards code="21"/><NumberCards code="152"/></div>
        <p className="mt-4 text-sm text-slate-600">Para números largos, combina bloques conservando el orden y los ceros. Un punto separa el artículo del apartado: 55.1 no es 551.</p>
      </div>
      <div className={panel}><h3 className="text-xl font-black">03. Conecta norma, número y contenido</h3><p className="mt-2 text-sm text-slate-600">El escenario distingue la ley. El objeto representa el número y la acción recuerda el contenido. Después comprueba el texto legal y practica en ambos sentidos.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{[examples[1],examples[4]].map(e=><div key={e.law} className="rounded-xl bg-slate-50 p-4"><p className="font-bold">{laws.find(l=>l.id===e.law)?.icon} {laws.find(l=>l.id===e.law)?.name} · art. {e.ref}</p><p className="mt-1 text-sm font-semibold">{e.concept}</p><p className="mt-2 text-sm text-slate-600">{e.scene}</p></div>)}</div>
        <button type="button" className={button+' mt-4 inline-flex items-center gap-2'} onClick={()=>setTab('practice')}>Practicar sin pistas <ArrowRight size={16}/></button>
      </div>
    </div>}
    {tab==='calculator'&&<div className={panel+' space-y-4'}>
      <div><h3 className="text-xl font-black">Calculadora mnemotécnica</h3><p className="mt-1 text-sm text-slate-600">Convierte referencias a palabras o comprueba el código de tus propias palabras.</p></div>
      <div className="flex flex-wrap gap-2">{(['reference','phrase','grammar','sounds'] as const).map(m=><button type="button" key={m} className={mode===m?button:outline} onClick={()=>setMode(m)}>{m==='reference'?'Número → palabras':m==='phrase'?'Palabras → número':m==='grammar'?'Gramática universal':'Pronunciación explícita'}</button>)}</div>
      {mode==='grammar'?<GrammarCalculator version={version}/>:mode==='sounds'?<div className="space-y-3"><p className="text-sm text-slate-600">Para una palabra de pronunciación ambigua, escribe los sonidos que realmente quieres usar, separados por espacios. No es una validación de la palabra por la RAE.</p><label className="block space-y-1 text-sm font-bold">Sonidos separados por espacios<input className={field} value={pronunciation} onChange={e=>setPronunciation(e.target.value)} maxLength={200} placeholder="n o m o"/></label><div className="flex flex-wrap gap-2">{['n o m o','g n o m o','k s','s','j','l l','ll','y','i'].map(p=><button type="button" className={outline} key={p} onClick={()=>setPronunciation(p)}>{p}</button>)}</div><div role="status" className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Código de la pronunciación indicada</p><p className="text-3xl font-black text-indigo-700">{explicitEncoding.status==='ok'?explicitEncoding.code:'—'}</p><p className="mt-1 text-sm text-slate-600">{explicitEncoding.status==='ok'?explicitEncoding.note:explicitEncoding.reason}</p></div><p className="text-xs text-slate-500">Gnomo: n o m o da 23; si indicas g n o m o, 723. La G inicial es muda en la pronunciación normativa de esta palabra. No cambies una asociación aprendida sin confirmar el código.</p></div>:mode==='reference'?<>
        <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm font-bold">Norma<select className={field} value={lawId} onChange={e=>setLawId(e.target.value as LawId)}>{jurisdictions.map(j=><optgroup key={j} label={j}>{laws.filter(l=>l.jurisdiction===j).map(l=><option key={l.id} value={l.id}>{l.name} · {l.title}</option>)}</optgroup>)}</select></label><label className="space-y-1 text-sm font-bold">Artículo, apartado o letra<input className={field} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Ej. 55.1, 152 bis, 30.2.a" maxLength={100}/></label></div>
        <div className="flex flex-wrap gap-2">{['14','21','55.1','103.1','152','152 bis.2.a'].map(n=><button type="button" className={outline} key={n} onClick={()=>setReference(n)}>{n}</button>)}</div>
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><span aria-hidden="true" className="text-4xl">{law.icon}</span><div><p className="font-bold">{law.scene}</p><p className="text-xs text-slate-600">{law.description}</p><p className="mt-1 text-xs text-slate-500 break-words">{law.title}</p></div></div>
        {law.caution&&<p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{law.caution}</p>}
        {parts?<div className="space-y-3" aria-live="polite">{parts.map((part,i)=><div key={i}><p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-600">{part.kind} {part.value}</p>{part.kind==='Artículo'||part.kind==='Apartado'||part.kind==='Subapartado'?<NumberCards code={part.value}/>:<div className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-bold">{part.kind==='Letra'?'Marcador letra: ':'Marcador sufijo: '}{part.value}</div>}</div>)}</div>:<p role="status" className="text-sm text-rose-700">{reference.trim()?'Formato no admitido. Prueba 55.1, 152 bis o 30.2.a. Conservamos cada nivel por separado.':'Introduce la referencia de la norma seleccionada para generar sus anclas.'}</p>}
        {matched&&<div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4"><p className="text-sm font-bold text-indigo-800">Escena de ejemplo · {matched.concept}</p><p className="mt-1 text-sm text-slate-700">{matched.scene}</p><a className="mt-2 inline-block text-sm font-bold text-indigo-700 underline" href={law.url} target="_blank" rel="noreferrer">Contrastar en el BOE</a></div>}
        <p className="text-xs text-slate-500">La conversión comprueba el código, no la existencia jurídica del artículo. Las referencias y palabras siguen en fase de validación pedagógica.</p>
      </>:<>
        <label className="block space-y-1 text-sm font-bold">Palabras (separa bloques con + y apartados con punto)<input className={field} value={phrase} onChange={e=>setPhrase(e.target.value)} maxLength={160} placeholder="Ej. lila.té o té + sima"/></label>
        <div className="flex flex-wrap gap-2">{['toro','talón','lila.té','té + sima','gnomo'].map(w=><button type="button" className={outline} key={w} onClick={()=>setPhrase(w)}>{w}</button>)}</div>
        <div aria-live="polite" className="rounded-xl bg-slate-50 p-5"><p className="text-xs font-bold text-slate-500">Resultado</p><p className="text-3xl font-black text-indigo-700">{phraseToDigits(phrase)||'—'}</p>{phrase.trim()&&!phraseToDigits(phrase)&&<p className="mt-2 text-sm text-rose-700">{wordEncoding&&wordEncoding.status!=='ok'?wordEncoding.reason:'No se puede codificar la frase. Comprueba los separadores y las palabras; las vocales solas no generan cifras.'}</p>}</div>
      </>}
    </div>}
    {tab==='dictionary'&&<div className={panel+' space-y-4'}><div><h3 className="text-xl font-black">Diccionario numérico</h3><p className="text-sm text-slate-600">111 claves de partida: 0–9, 00–99 y 152. La v1.0 propone mejoras conservando las palabras anteriores. Los iconos son provisionales y no constituyen una biblioteca visual validada.</p></div><label className="block space-y-1 text-sm font-bold">Buscar número o palabra<span className="relative block"><Search className="absolute left-3 top-3 text-slate-400" size={18}/><input className={field+' pl-10'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="14, toro, nido..."/></span></label><p className="text-sm text-slate-500">{filtered.length} resultados</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">{filtered.map(e=><WordCard key={e.code} code={e.code}/>)}</div></div>}
    {tab==='atlas'&&<div className="space-y-4">
      <div className={panel+' space-y-4'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl"><p className="mb-1 text-xs font-black uppercase tracking-wider text-indigo-600">Gobierno Vasco · Administrativo C1 2026</p><h3 className="text-xl font-black">Atlas de legislación</h3><p className="mt-2 text-sm text-slate-600">Catálogo didáctico vinculado a los 34 temas y a las fuentes de los manuales publicados en Supabase. Cada norma conserva un escenario propio, reutilizable en la calculadora. Núcleo y apoyo distinguen el peso en nuestros manuales; no equivalen a una lista oficial de artículos exigibles.</p></div>
          <div className="grid grid-cols-2 gap-2 sm:min-w-[220px]">
            <div className="rounded-xl bg-indigo-50 p-3 text-center"><p className="text-2xl font-black text-indigo-700">{laws.length}</p><p className="text-xs text-slate-600">Normas y referencias</p></div>
            <div className="rounded-xl bg-slate-100 p-3 text-center"><p className="text-2xl font-black">{atlasCoverage}/34</p><p className="text-xs text-slate-600">Temas relacionados</p></div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-sm font-bold">Buscar norma<span className="relative block"><Search className="absolute left-3 top-3 text-slate-400" size={18}/><input className={field+' pl-10'} value={atlasQuery} onChange={e=>setAtlasQuery(e.target.value)} placeholder="Ej. empleo público, 11/2022"/></span></label>
          <label className="block space-y-1 text-sm font-bold">Tema del temario<select className={field} value={atlasTopic} onChange={e=>setAtlasTopic(Number(e.target.value))}><option value={0}>Todos los temas</option>{topicOptions.map(t=><option key={t.number} value={t.number}>{t.number}. {t.title}</option>)}</select></label>
          <label className="block space-y-1 text-sm font-bold">Ámbito<select className={field} value={atlasJurisdiction} onChange={e=>setAtlasJurisdiction(e.target.value as Jurisdiction|'all')}><option value="all">Todos los ámbitos</option>{jurisdictions.map(j=><option key={j}>{j}</option>)}</select></label>
          <label className="block space-y-1 text-sm font-bold">Relación con el temario<select className={field} value={atlasRole} onChange={e=>setAtlasRole(e.target.value as AtlasRole)}><option value="all">Núcleo y apoyo</option><option value="primary">Normas de núcleo</option><option value="support">Normas de apoyo</option></select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><p role="status" className="font-bold text-slate-600">{atlasFiltered.length} de {laws.length} referencias{atlasTopic>0?' · Tema '+atlasTopic:''}</p><button className={outline} type="button" onClick={()=>{setAtlasQuery('');setAtlasTopic(0);setAtlasJurisdiction('all');setAtlasRole('all');}}>Restablecer filtros</button></div>
        {atlasTopic===13&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{technicalTopicNote}</p>}
        <p className="text-xs text-slate-600">Corte normativo del examen no acreditado. Se conservan las reservas de los manuales sobre normas controvertidas, transitorias, anuales y de apoyo. Consulta editorial: {atlasReviewedOn}. <a href={atlasOfficialCall} target="_blank" rel="noreferrer" className="font-bold text-indigo-700 underline">Convocatoria oficial</a>.</p>
      </div>
      {atlasFiltered.length===0&&<div className={panel}><p className="font-bold">No hay referencias con estos filtros.</p><p className="mt-1 text-sm text-slate-600">Prueba a incluir las normas de apoyo, ampliar la búsqueda o seleccionar todos los ámbitos.</p></div>}
      {jurisdictions.map(j=>{
        const group=atlasFiltered.filter(l=>l.jurisdiction===j);
        if(!group.length)return null;
        return <section key={j} aria-label={'Normativa: '+j} className="space-y-3">
          <h4 className="text-lg font-black text-slate-900">{j} <span className="ml-1 text-sm font-semibold text-slate-500">· {group.length}</span></h4>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{group.map(l=><article key={l.id} className={panel+' flex flex-col gap-3'}>
            <div className="flex min-w-0 items-center gap-3"><div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-4xl" aria-hidden="true">{l.icon}</div><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-indigo-700">{l.jurisdiction}</p><h5 className="break-words text-base font-black">{l.name}</h5><p className="mt-0.5 text-xs leading-snug text-slate-600">{l.title}</p></div></div>
            <div className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-bold text-indigo-800">{l.scene}</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{l.description}</p></div>
            <div className="space-y-2">
              {l.primaryTopics.length>0&&<div><p className="mb-1 text-xs font-bold text-slate-600">Núcleo del manual</p><div className="flex flex-wrap gap-1">{l.primaryTopics.map(n=><button type="button" title={topicLabel(n)} key={n} className="rounded-full bg-indigo-100 px-2 py-1 text-xs font-bold text-indigo-800 hover:bg-indigo-200" onClick={()=>{setAtlasTopic(n);setAtlasRole('all');}}>T{String(n).padStart(2,'0')}</button>)}</div></div>}
              {l.supportTopics.length>0&&<div><p className="mb-1 text-xs font-bold text-slate-600">Apoyo o remisión</p><div className="flex flex-wrap gap-1">{l.supportTopics.map(n=><button type="button" title={topicLabel(n)} key={n} className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200" onClick={()=>{setAtlasTopic(n);setAtlasRole('all');}}>T{String(n).padStart(2,'0')}</button>)}</div></div>}
            </div>
            {l.caution&&<p className="rounded-lg border border-amber-100 bg-amber-50 p-2 text-xs leading-relaxed text-amber-900">{l.caution}</p>}
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-1"><button className={button} type="button" onClick={()=>goToCalculator(examples.find(e=>e.law===l.id)?.ref??'',l.id)}>Usar en calculadora</button><a className="text-sm font-bold text-indigo-700 underline" href={l.url} target="_blank" rel="noreferrer">Consultar norma</a></div>
          </article>)}</div>
        </section></DictionaryContext.Provider>;
      })}
      <div className={panel}><h4 className="font-black">Alcance del atlas</h4><p className="mt-2 text-sm text-slate-600">Es una edición inicial ampliada a partir de los manuales C1: no incorpora como leyes autónomas todas las reformas, sentencias, dictámenes, guías técnicas ni proyectos citados. {technicalTopicNote} Las imágenes son iconos provisionales, no ilustraciones definitivas. La revisión de vigencia individual y la validación del código visual siguen pendientes.</p></div>
    </div>}
    {tab==='practice'&&<div className={panel+' space-y-4'}><div className="flex items-center justify-between gap-2"><h3 className="text-xl font-black">Recuperación activa</h3><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">{quizIndex+1} / {quiz.length}</span></div><p className="text-sm text-slate-600">Responde sin mirar el diccionario. La pista se muestra solo si la necesitas.</p><form onSubmit={e=>{e.preventDefault();check();}} className="space-y-3"><label className="block space-y-3 text-lg font-bold"><span>{current.prompt}</span><input className={field+' text-base'} value={answer} onChange={e=>setAnswer(e.target.value)} disabled={result!==null} placeholder="Escribe tu respuesta" autoComplete="off"/></label><div className="flex flex-wrap gap-2"><button className={button} type="submit" disabled={!answer.trim()||result!==null}>Comprobar</button><button type="button" className={outline} onClick={()=>setShowHint(v=>!v)}>{showHint?'Ocultar pista':'Ver pista'}</button></div></form>{showHint&&<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{current.hint}</p>}{result!==null&&<div aria-live="polite" className={'rounded-xl p-4 '+(result?'bg-emerald-50 text-emerald-900':'bg-rose-50 text-rose-900')}><p className="flex items-center gap-2 font-bold">{result&&<CheckCircle size={18}/>} {result?'Correcto':'Respuesta correcta: '+current.answer}</p><p className="mt-1 text-sm">{current.hint}</p><button className={button+' mt-3 inline-flex items-center gap-2'} type="button" onClick={next}>{quizIndex===quiz.length-1?<RefreshCw size={16}/>:<ArrowRight size={16}/>} {quizIndex===quiz.length-1?'Volver a practicar':'Siguiente'}</button></div>}<p className="text-xs text-slate-500">El marcador cuenta aciertos e intentos locales, incluidos ejercicios con pista. No mide todavía retención diferida ni sincroniza con el repaso espaciado.</p></div>}
    {tab==='deadlines'&&<div className="space-y-4"><div className={panel}><h3 className="text-xl font-black">Memorizar plazos sin confundir unidades</h3><p className="mt-2 text-sm text-slate-600">Cantidad + unidad + supuesto. Un mes no equivale automáticamente a treinta días; separa los días hábiles de los naturales.</p><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{[['⏱️','Horas'],['📆','Días hábiles'],['☀️','Días naturales'],['🗓️','Meses'],['🌳','Años']].map(([icon,label])=><div key={label} className="rounded-xl border border-slate-200 p-3 text-center"><div className="text-3xl" aria-hidden="true">{icon}</div><p className="mt-1 text-sm font-bold">{label}</p></div>)}</div></div><div className="grid gap-3 md:grid-cols-2">{deadlines.map(d=><article key={d.ref} className={panel}><p className="text-xs font-bold text-indigo-700">Ley 39/2015 · Art. {d.ref}</p><h4 className="mt-2 font-black">{d.title}</h4><div className="mt-3 flex items-center gap-3"><NumberCards code={d.amount}/><div className="rounded-xl bg-slate-50 p-3 text-center"><span className="text-3xl" aria-hidden="true">{d.marker}</span><p className="text-sm font-bold">{d.unit}</p></div></div><p className="mt-3 font-bold">{d.amount} {d.unit}</p><p className="mt-1 text-sm text-slate-600">{d.scene}</p><p className="mt-2 text-xs text-slate-500">{d.note}</p><a className="mt-3 inline-block text-sm text-indigo-700 underline" href={laws[1].url} target="_blank" rel="noreferrer">Consultar BOE</a></article>)}</div></div>}
    <p className="text-xs leading-relaxed text-slate-500">Método piloto. Las asociaciones no sustituyen la comprensión, la literalidad legal ni los repasos. El sistema fonético y su eficacia pedagógica se encuentran en validación. Contenido inicial en castellano.</p>
  </section>;
}
