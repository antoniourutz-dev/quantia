import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Play, Target } from 'lucide-react';
import { orderTopicQuestions } from '../lib/challenge';
import { c1TopicLabel, loadC1Topics, type C1Topic } from '../lib/c1TopicPractice';
import { groupC1TopicStudySections } from '../lib/c1TopicSections';
import { summarizeC1Concept,recommendC1Concept,selectC1ConceptMission } from '../lib/c1ConceptMastery';
import type { ScoredActivity } from '../lib/c1CaseProgress';
import C1ConceptStatus from './C1ConceptStatus';
import { listStudyTopics } from '../features/studyTopics/studyTopicsApi';
import { openStudyRoute } from '../features/studyTopics/route';
import type { Question, TopicPracticeContext } from '../types';

type Topic = C1Topic & { questions: Question[] };
const shortTitles = ['Constitución','Organización territorial del Estado','Unión Europea','Instituciones de Euskadi','Instituciones comunes, forales y locales','Igualdad','Administración electrónica','Normalización del euskera','Empleado público','Protección de datos','Prevención de riesgos laborales','Pantallas de visualización','Primeros auxilios','Gobierno abierto','Presupuesto de gastos','Presupuesto de ingresos','Estructura del empleo público','Acceso, provisión y situaciones administrativas','Archivos de oficina','Registros electrónicos','Documentos y expedientes','Legalización y firma electrónica','Derechos de la ciudadanía','Atención al público','Comunicación escrita','Comunicación oral','Bibliotecas','Fuentes del Derecho administrativo','Órganos administrativos','Acto administrativo','Procedimiento: principios e interesados','Fases del procedimiento','Revisión de actos','Responsabilidad administrativa'];
type Props = { userId: string | null; randomize: boolean; onRandomizeChange: (value: boolean) => void; onStart: (questions: Question[], title: string, topic: TopicPracticeContext) => void };
export default function C1TopicPractice({userId,randomize,onRandomizeChange,onStart}:Props) {
  const [topics,setTopics]=useState<Topic[]|null>(null);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [open,setOpen]=useState<string|null>(null);
  const [selected,setSelected]=useState<string[]>([]);
  const [mode,setMode]=useState<'all'|'sections'|'reinforce'>('all');
  const [size,setSize]=useState(20);
  const [manuals,setManuals]=useState<Record<string,string>>({});
  const [activity,setActivity]=useState<ScoredActivity[]|null>(null);
  const [historyError,setHistoryError]=useState(false);
  const [missionBusy,setMissionBusy]=useState(false);
  const [missionError,setMissionError]=useState(false);
  const [query,setQuery]=useState('');
  const alive=useRef(false);
  const launchLock=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    let active=true;
    setTopics(null);setError(false);setOpen(null);setSelected([]);setMode('all');setManuals({});setActivity(null);setHistoryError(false);setMissionError(false);
    if(userId)void import('../lib/c1TrainingProgressApi').then(api=>api.loadC1ConceptActivity(userId)).then(rows=>{if(active)setActivity(rows);},()=>{if(active)setHistoryError(true);});
    void listStudyTopics('gv_adm_c1_2026').then(rows=>{if(active)setManuals(Object.fromEntries(rows.flatMap(t=>{const v=t.documents.find(d=>d.kind==='manual')?.current;return v?.status==='published'?[[t.id,v.version]]:[];})));},()=>undefined);
    void loadC1Topics().then(rows=>{if(active)setTopics(rows)},()=>{if(active)setError(true)});
    return ()=>{active=false};
  },[userId,retry]);
  if(error)return <div role="alert" className="text-sm text-rose-700">No se han podido cargar los temas. <button type="button" className="font-semibold underline" onClick={()=>setRetry(n=>n+1)}>Reintentar</button></div>;
  if(!topics)return <p role="status" className="text-sm text-slate-600">Cargando temas…</p>;
  const total=topics.reduce((sum,t)=>sum+t.questions.length,0);
  const launch=(label:string,questions:Question[],limit?:number)=>{
    const pool=orderTopicQuestions(questions,randomize);
    const chosen=limit?pool.slice(0,limit):pool;
    if(chosen.length)onStart(chosen,'Temas · '+label,{label,questions:chosen,randomize});
  };
  const launchReady=async(label:string,questions:Question[])=>{
    if(!userId||launchLock.current)return;
    launchLock.current=true;setMissionBusy(true);setMissionError(false);
    try{const api=await import('../lib/c1TrainingProgressApi');const current=await api.loadC1ConceptActivity(userId);if(!alive.current)return;setActivity(current);const batch=selectC1ConceptMission(questions,current,size);if(!batch.length){setMissionError(true);return;}onStart(batch,'Temas · Consolidar · '+label,{label,questions:batch,randomize:false});}catch{if(alive.current)setMissionError(true);}finally{launchLock.current=false;if(alive.current)setMissionBusy(false);}
  };
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const activeTopic=topics.find(t=>t.id===open);
  const titleFor=(t:Topic)=>shortTitles[t.topic_number-1]??t.title;
  const now=Date.now();
  const countFor=(count:number)=>size?Math.min(size,count):count;
  const showTopic=(id:string)=>{setOpen(id);setSelected([]);setMode('all');setMissionError(false);};
  if(!activeTopic){
    const visible=topics.filter(t=>normalize(c1TopicLabel(t)+' '+titleFor(t)).includes(normalize(query)));
    return <section className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h3 className="text-xl font-bold tracking-tight text-slate-950">Practicar por temas</h3><p className="mt-1 text-sm text-slate-600">{topics.length} temas · {total} preguntas disponibles</p></div>
        <input type="search" aria-label="Buscar tema" placeholder="Buscar por nombre o número" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-72"/>
      </header>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[minmax(0,1fr)_112px_100px_24px] items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600 sm:grid"><span>Tema</span><span className="text-right">Preguntas</span><span className="text-right">Consolidadas</span><span/></div>
        {visible.length===0&&<p className="p-5 text-sm text-slate-600">No hay temas que coincidan con la búsqueda.</p>}
        <ul className="divide-y divide-slate-100">{visible.map(t=>{
          const mastery=activity?summarizeC1Concept(t.questions,activity,now):null;
          return <li key={t.id}>
            <button type="button" aria-label={c1TopicLabel(t)+' · Preparar test'} disabled={!t.questions.length&&!manuals[t.id]} onClick={()=>showTopic(t.id)} className="grid min-h-16 w-full grid-cols-[minmax(0,1fr)_70px_18px] items-center gap-3 px-3 py-3 text-left hover:bg-indigo-50/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 disabled:opacity-60 sm:grid-cols-[minmax(0,1fr)_112px_100px_24px] sm:px-4">
              <span className="flex min-w-0 items-center gap-3"><span className="w-7 shrink-0 text-xs font-semibold tabular-nums text-slate-500">{String(t.topic_number).padStart(2,'0')}</span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{titleFor(t)}</span><span className="mt-0.5 block text-xs text-slate-600 sm:hidden">{t.questions.length} preguntas</span></span></span>
              <span className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{t.questions.length}</span>
              <span className="text-right"><span className="text-sm font-semibold tabular-nums text-slate-800">{mastery?.percent!=null?mastery.percent+'%':'—'}</span><span className="mt-1 block h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><span className="block h-full rounded-full bg-emerald-500" style={{width:(mastery?.percent??0)+'%'}}/></span></span>
              <ChevronRight className="text-slate-400" size={18} aria-hidden="true"/>
            </button>
          </li>;
        })}</ul>
      </div>
      {historyError&&<p role="status" className="text-sm text-slate-600">El progreso no está disponible. Puedes practicar igualmente.</p>}
    </section>;
  }
  const t=activeTopic;
  const label=c1TopicLabel(t);
  const groups=groupC1TopicStudySections(t.topic_number,t.questions);
  const named=groups.filter(g=>g.id!=='unclassified');
  const residual=groups.find(g=>g.id==='unclassified')?.questions.length??0;
  const chosen=groups.filter(g=>selected.includes(g.id)).flatMap(g=>g.questions);
  const topicMastery=activity?summarizeC1Concept(t.questions,activity,now):null;
  const assessed=activity?named.map(g=>({...g,mastery:summarizeC1Concept(g.questions,activity,now)})):[];
  const recommended=recommendC1Concept(assessed);
  const selectedGroups=groups.filter(g=>selected.includes(g.id));
  const selectedManual=selectedGroups.length===1?selectedGroups[0]:undefined;
  const anchor=selectedManual?.manualVersion===manuals[t.id]?selectedManual?.manualAnchor:undefined;
  const available=mode==='sections'?chosen.length:mode==='reinforce'?(recommended?.mastery.ready??0):t.questions.length;
  const actionLabel=mode==='reinforce'&&recommended?label+' · '+recommended.title:mode==='sections'?label+' · '+(selectedGroups.length===1?selectedGroups[0].title:'Apartados seleccionados'):label;
  const canStart=available>0&&!missionBusy;
  const namedSelected=named.filter(g=>selected.includes(g.id)).length;
  const allNamedSelected=named.length>0&&namedSelected===named.length;
  return <section className="mx-auto max-w-4xl space-y-4">
    <button type="button" disabled={missionBusy} onClick={()=>{setOpen(null);setSelected([]);setMissionError(false);}} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-700"><ArrowLeft size={17} aria-hidden="true"/>Todos los temas</button>
    <header className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Tema {String(t.topic_number).padStart(2,'0')}</p><h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{titleFor(t)}</h3><p className="mt-1 text-sm text-slate-600">{t.questions.length} preguntas disponibles{topicMastery?' · '+topicMastery.mastered+' consolidadas':''}</p></div>
        {manuals[t.id]&&<button type="button" onClick={()=>openStudyRoute({topicNumber:t.topic_number,kind:'manual',anchor:null,annotationId:null})} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800"><BookOpen size={17} aria-hidden="true"/>Manual del tema</button>}
      </div>
      <details className="text-sm text-slate-600"><summary className="cursor-pointer">Enunciado oficial y progreso</summary><p className="mt-2 leading-relaxed">{label}</p>{topicMastery&&<div className="mt-3"><C1ConceptStatus mastery={topicMastery}/><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">{[['Consolidadas','bg-emerald-500'],['Por confirmar','bg-indigo-500'],['Esperando','bg-amber-400'],['En refuerzo','bg-rose-400'],['Nuevas','bg-slate-200']].map(([name,color])=><span key={name} className="inline-flex items-center gap-1"><span className={'size-2 rounded-full '+color} aria-hidden="true"/>{name}</span>)}</div></div>}</details>
    </header>
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div><h4 className="text-base font-bold text-slate-950">1. ¿Qué quieres practicar?</h4></div>
      <fieldset className="grid gap-2 sm:grid-cols-3">
        <legend className="sr-only">Contenido del test</legend>
        {([{id:'all',name:'Todo el tema',description:'Cualquier apartado del tema',icon:BookOpen,disabled:!t.questions.length},{id:'sections',name:'Por apartados',description:'Elige los contenidos que necesitas',icon:Play,disabled:!groups.length},{id:'reinforce',name:'Repaso guiado',description:'Pendientes y nuevas según tu progreso',icon:Target,disabled:!recommended||!userId}] as const).map(item=><label key={item.id} className={'flex min-h-16 cursor-pointer items-start gap-2 rounded-xl border p-3 '+(mode===item.id?'border-indigo-500 bg-indigo-50':'border-slate-200')+(item.disabled?' opacity-50':'')}><input type="radio" name="c1-content-mode" className="mt-1 accent-indigo-600" checked={mode===item.id} disabled={item.disabled||missionBusy} onChange={()=>{setMode(item.id);setMissionError(false);}}/><span><span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><item.icon size={16} aria-hidden="true"/>{item.name}</span><span className="mt-1 block text-xs text-slate-600">{item.description}</span></span></label>)}
      </fieldset>
      {mode==='sections'&&<div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-sm font-bold text-slate-900">Apartados de estudio</p><p className="mt-0.5 text-xs text-slate-600">{namedSelected} de {named.length} apartados · {chosen.length} preguntas seleccionadas</p></div>
          {named.length>0&&<button type="button" className="min-h-10 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50" onClick={()=>setSelected(previous=>allNamedSelected?previous.filter(id=>id==='unclassified'):[...named.map(g=>g.id),...previous.filter(id=>id==='unclassified')])}>{allNamedSelected?'Quitar selección':'Seleccionar apartados'+(residual?' clasificados':'')}</button>}
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="grid grid-cols-[minmax(0,1fr)_65px_86px] items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600"><span>Contenido</span><span className="text-right">Preguntas</span><span className="text-right">Consolidadas</span></div>
          <div className="divide-y divide-slate-100">{named.map(g=>{
            const checked=selected.includes(g.id);
            const mastery=assessed.find(a=>a.id===g.id)?.mastery;
            return <label key={g.id} className={'grid min-h-12 cursor-pointer grid-cols-[minmax(0,1fr)_65px_86px] items-center gap-2 px-3 py-2.5 '+(checked?'bg-indigo-50/70':'hover:bg-slate-50')}>
              <span className="flex min-w-0 items-center gap-2.5"><input type="checkbox" className="size-4 shrink-0 accent-indigo-600" checked={checked} onChange={e=>setSelected(prev=>e.target.checked?[...prev,g.id]:prev.filter(id=>id!==g.id))}/><span className="min-w-0 text-sm font-medium leading-snug text-slate-900">{g.title}</span></span>
              <span className="text-right text-sm tabular-nums text-slate-600">{g.questions.length}</span>
              <span className="text-right text-xs font-semibold tabular-nums text-slate-700" title="Preguntas consolidadas">{mastery?.percent!=null?mastery.percent+'%':'—'}</span>
            </label>;
          })}</div>
          {residual>0&&<label className="flex min-h-12 cursor-pointer items-center gap-2.5 border-t border-slate-200 bg-slate-50 px-3 py-2.5"><input type="checkbox" className="size-4 shrink-0 accent-indigo-600" checked={selected.includes('unclassified')} onChange={e=>setSelected(prev=>e.target.checked?[...prev,'unclassified']:prev.filter(id=>id!=='unclassified'))}/><span className="flex-1 text-xs text-slate-700">Preguntas pendientes de asignación temática</span><span className="text-xs tabular-nums text-slate-700">{residual}</span></label>}
        </div>
        {anchor&&<button type="button" onClick={()=>openStudyRoute({topicNumber:t.topic_number,kind:'manual',anchor,annotationId:null})} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"><BookOpen size={16} aria-hidden="true"/>Leer desde el apartado en el manual</button>}
      </div>}
      {mode==='reinforce'&&recommended&&<p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><strong>{recommended.title}</strong> · {recommended.mastery.ready} preguntas listas para practicar. El repaso prioriza errores y preguntas por confirmar, e incorpora preguntas nuevas.</p>}
      {!named.length&&t.questions.length>0&&<p className="text-xs text-slate-600">La clasificación temática está pendiente. Las preguntas siguen disponibles para practicar.</p>}
      <div className="border-t border-slate-100 pt-4"><h4 className="text-base font-bold text-slate-950">2. Configura la sesión</h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold text-slate-700"><span className="block">Número de preguntas</span><select value={size} onChange={e=>setSize(Number(e.target.value))} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900">{[10,20,30,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label>
          {mode!=='reinforce'&&<label className="space-y-1 text-sm font-semibold text-slate-700"><span className="block">Orden</span><select value={randomize?'random':'sequence'} onChange={e=>onRandomizeChange(e.target.value==='random')} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"><option value="sequence">En orden</option><option value="random">Aleatorio</option></select></label>}
        </div>
      </div>
      {missionError&&<p role="alert" className="text-sm text-rose-700">No se ha podido preparar el refuerzo. Puedes practicar el tema o la selección.</p>}
      {historyError&&<p role="status" className="text-xs text-slate-600">No se ha podido cargar el progreso. La práctica general sigue disponible.</p>}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-slate-200 bg-white py-3">
        <span className="text-sm text-slate-600">{mode==='sections'&&!chosen.length?'Selecciona al menos un apartado':countFor(available)+' preguntas en esta sesión'}</span>
        <button type="button" disabled={!canStart} onClick={()=>{if(mode==='reinforce'&&recommended)void launchReady(actionLabel,recommended.questions);else launch(actionLabel,mode==='sections'?chosen:t.questions,size);}} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"><Play size={16} aria-hidden="true"/>{missionBusy?'Preparando…':'Comenzar test'}</button>
      </div>
      {mode==='sections'&&chosen.length>0&&activity&&summarizeC1Concept(chosen,activity,now).ready>0&&<button type="button" disabled={missionBusy} onClick={()=>void launchReady(actionLabel,chosen)} className="min-h-10 text-sm font-semibold text-emerald-800 disabled:opacity-50">Repaso guiado de la selección</button>}
    </div>
  </section>;
}
