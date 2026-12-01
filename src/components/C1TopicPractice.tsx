import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Play } from 'lucide-react';
import { orderTopicQuestions } from '../lib/challenge';
import { c1TopicLabel, loadC1Topics, type C1Topic } from '../lib/c1TopicPractice';
import { groupC1TopicQuestions } from '../lib/c1TopicSections';
import { summarizeC1Concept,recommendC1Concept,selectC1ConceptMission } from '../lib/c1ConceptMastery';
import type { ScoredActivity } from '../lib/c1CaseProgress';
import C1ConceptStatus from './C1ConceptStatus';
import { listStudyTopics } from '../features/studyTopics/studyTopicsApi';
import { openStudyRoute } from '../features/studyTopics/route';
import { constitutionManualLinks } from '../features/studyTopics/manualPracticeBridge';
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
    setTopics(null);setError(false);setOpen(null);setSelected([]);setManuals({});setActivity(null);setHistoryError(false);setMissionError(false);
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
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <div><h3 className="font-bold text-slate-900">Temas</h3><p className="text-xs text-slate-600">{topics.length} temas · {total} preguntas disponibles</p></div>
      <label className="flex items-center gap-2 text-sm text-slate-700">Orden <select className="min-h-10 rounded-lg border border-slate-300 bg-white px-2" value={randomize?'random':'sequence'} onChange={e=>onRandomizeChange(e.target.value==='random')}><option value="sequence">En orden</option><option value="random">Aleatorio</option></select></label>
    </div>
    <input type="search" aria-label="Buscar tema" placeholder="Buscar tema o número" value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"/>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700" aria-label="Estados de aprendizaje">{[{label:"Consolidadas",color:"bg-emerald-500"},{label:"Por confirmar",color:"bg-indigo-500"},{label:"Esperando",color:"bg-amber-400"},{label:"En refuerzo",color:"bg-rose-400"},{label:"Nuevas",color:"bg-slate-200"}].map(item=><span key={item.label} className="inline-flex items-center gap-1.5"><span className={"size-2.5 rounded-full "+item.color} aria-hidden="true"/>{item.label}</span>)}</div>
    <ul className="grid gap-2">{topics.filter(t=>c1TopicLabel(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim())).map(t=>{
      const label=c1TopicLabel(t);
      const groups=groupC1TopicQuestions(t.topic_number,t.questions);
      const chosen=groups.filter(g=>selected.includes(g.id)).flatMap(g=>g.questions);
      const active=open===t.id;
      const now=Date.now();
      const topicMastery=activity?summarizeC1Concept(t.questions,activity,now):null;
      const assessed=activity&&active?groups.map(g=>({...g,mastery:summarizeC1Concept(g.questions,activity,now)})):[];
      const recommended=recommendC1Concept(assessed.filter(g=>g.id!=='unclassified'));
      const selectedMastery=activity&&active?summarizeC1Concept(chosen,activity,now):null;
      return <li key={t.id} className={active?'lg:col-span-2':''}><div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <button type="button" aria-expanded={active} aria-label={label+' · Ver apartados'} disabled={!t.questions.length&&!manuals[t.id]} onClick={()=>{setOpen(active?null:t.id);setSelected([]);setMissionError(false);}} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-60">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-800">{String(t.topic_number).padStart(2,'0')}</span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900" title={label}>{shortTitles[t.topic_number-1]??t.title}</span><span className="mt-0.5 block text-xs text-slate-600">{t.questions.length?t.questions.length+' preguntas':manuals[t.id]?'Manual disponible':'Sin preguntas disponibles'}</span></span>
          {(t.questions.length>0||manuals[t.id])&&<ChevronRight size={18} className={'shrink-0 text-indigo-600 '+(active?'rotate-90':'')} aria-hidden="true"/>}
        </button>
        {!active&&t.questions.length>0&&<button type="button" disabled={missionBusy} onClick={()=>launch(label,t.questions,size)} aria-label={'Practicar '+label} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50"><Play size={15} aria-hidden="true"/>Practicar</button>}
        </div>
        {topicMastery&&<div className="mt-3"><C1ConceptStatus mastery={topicMastery} compact/></div>}
        {active&&<div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs leading-relaxed text-slate-600">{label}</p>
          <div className="flex flex-wrap gap-2">
            {t.questions.length>0&&<button type="button" disabled={missionBusy} onClick={()=>launch(label,t.questions)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50"><Play size={16} aria-hidden="true"/>Tema completo ({t.questions.length})</button>}
            {manuals[t.id]&&<button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-800" onClick={()=>openStudyRoute({topicNumber:t.topic_number,kind:'manual',anchor:null,annotationId:null})}><BookOpen size={16} aria-hidden="true"/>Abrir manual del tema</button>}
          </div>
          {groups.length>0&&<div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-bold text-slate-900">Apartados</h4><span className="text-xs text-slate-600">Selecciona uno o varios para combinar</span></div>}
          {historyError&&<p role="alert" className="text-xs text-amber-800">Progreso no disponible. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Reintentar</button></p>}
          {recommended&&<button type="button" disabled={missionBusy} onClick={()=>void launchReady(label+' · '+recommended.title,recommended.questions)} className="w-full rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-left text-xs font-semibold text-indigo-800 disabled:opacity-50">Reforzar {recommended.title} · {size?Math.min(size,recommended.mastery.ready):recommended.mastery.ready} preguntas</button>}
          {groups.map(g=>{
            const mastery=assessed.find(a=>a.id===g.id)?.mastery;
            const anchor=t.topic_number===1&&manuals[t.id]==='1.5'?constitutionManualLinks[g.id]:undefined;
            return <div key={g.id} className="space-y-1 border-b border-slate-100 py-2 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-4 shrink-0 accent-indigo-600" checked={selected.includes(g.id)} onChange={e=>setSelected(previous=>e.target.checked?[...previous,g.id]:previous.filter(id=>id!==g.id))}/>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-800">{g.id==='unclassified'?'Otras preguntas del tema':g.title}</span><span className="block text-xs text-slate-600">{g.questions.length} preguntas</span></span>
                </label>
                {anchor&&<button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50" onClick={()=>openStudyRoute({topicNumber:t.topic_number,kind:'manual',anchor,annotationId:null})}><BookOpen size={16} aria-hidden="true"/>Estudiar</button>}
                <button type="button" disabled={missionBusy} aria-label={'Practicar apartado: '+g.title} onClick={()=>launch(label+' · '+g.title,g.questions,size)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 px-3 text-xs font-bold text-indigo-700 disabled:opacity-50"><Play size={14} aria-hidden="true"/>Practicar apartado</button>
              </div>
              {mastery&&<div className="ml-7"><C1ConceptStatus mastery={mastery} compact/></div>}
            </div>;
          })}
          {groups.length>0&&<details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Configurar sesión</summary><label className="mt-2 flex items-center gap-2 text-sm text-slate-700">Tamaño de sesión <select value={size} onChange={e=>setSize(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white p-2">{[10,20,30,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label></details>}
          {missionError&&<p role="alert" className="text-xs text-amber-800">No se ha podido preparar una misión de consolidación. Actualiza el progreso o practica la selección.</p>}
          {chosen.length>0&&<div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
            <span className="mr-auto text-xs font-semibold text-slate-700">{selected.length} apartados · {chosen.length} preguntas</span>
            <button type="button" disabled={!selectedMastery?.ready||missionBusy} onClick={()=>void launchReady(label+' · Apartados seleccionados',chosen)} className="min-h-11 rounded-lg border border-emerald-300 bg-white px-3 text-sm font-bold text-emerald-800 disabled:opacity-50">Consolidar selección{selectedMastery?' ('+(size?Math.min(size,selectedMastery.ready):selectedMastery.ready)+')':''}</button>
            <button type="button" disabled={missionBusy} onClick={()=>launch(label+' · '+(selected.length===1?groups.find(g=>g.id===selected[0])?.title:'Apartados seleccionados'),chosen,size)} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50">Practicar selección ({size?Math.min(size,chosen.length):chosen.length})</button>
          </div>}
          {t.questions.length>0&&<button type="button" disabled={missionBusy} onClick={()=>launch(label,t.questions,size)} className="min-h-11 rounded-lg border border-indigo-200 px-4 text-sm font-bold text-indigo-700 disabled:opacity-50">Practicar tema ({size?Math.min(size,t.questions.length):t.questions.length})</button>}
        </div>}
      </div></li>;
    })}</ul>
  </section>;
}
