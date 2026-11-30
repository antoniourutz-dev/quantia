import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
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
    if(!userId||missionBusy)return;
    setMissionBusy(true);setMissionError(false);
    try{const api=await import('../lib/c1TrainingProgressApi');const current=await api.loadC1ConceptActivity(userId);setActivity(current);const batch=selectC1ConceptMission(questions,current,size);if(!batch.length){setMissionError(true);return;}onStart(batch,'Temas · Consolidar · '+label,{label,questions:batch,randomize:false});}catch{setMissionError(true);}finally{setMissionBusy(false);}
  };
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <div><h3 className="font-bold text-slate-900">Estudiar por temas y apartados</h3><p className="text-xs text-slate-600">{topics.length} temas · {total} preguntas disponibles</p></div>
      <label className="flex items-center gap-2 text-sm text-slate-700">Orden <select className="min-h-10 rounded-lg border border-slate-300 bg-white px-2" value={randomize?'random':'sequence'} onChange={e=>onRandomizeChange(e.target.value==='random')}><option value="sequence">En orden</option><option value="random">Aleatorio</option></select></label>
    </div>
    <ul className="grid gap-3 lg:grid-cols-2">{topics.map(t=>{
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
        <button type="button" aria-expanded={active} disabled={!t.questions.length} onClick={()=>{setOpen(active?null:t.id);setSelected([]);}} className="flex w-full items-center gap-3 text-left disabled:opacity-60">
        <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900">{label}</span><span className="mt-2 block text-xs text-slate-600">{t.questions.length?t.questions.length+' preguntas · Ver apartados':'Sin preguntas disponibles'}</span></span>
        {t.questions.length>0&&<ChevronRight size={18} className={'shrink-0 text-indigo-600 '+(active?'rotate-90':'')} aria-hidden="true"/>}</button>
        {topicMastery&&<div className="mt-3"><C1ConceptStatus mastery={topicMastery} compact/></div>}
        {active&&<div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          {manuals[t.id]&&<button type="button" className="rounded-xl border border-indigo-200 px-3 py-2 text-sm font-bold text-indigo-700" onClick={()=>openStudyRoute({topicNumber:t.topic_number,kind:'manual',anchor:null,annotationId:null})}>Abrir manual del tema</button>}
          <p className="text-xs text-slate-600">Selecciona uno o varios apartados según tus objetivos. Las referencias ambiguas quedan en un grupo aparte.</p>
          {historyError&&<p role="alert" className="text-xs text-amber-800">Progreso no disponible. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Reintentar</button></p>}
          {recommended&&<button type="button" onClick={()=>setSelected([recommended.id])} className="w-full rounded-xl bg-indigo-50 p-3 text-left text-sm font-bold text-indigo-800">Apartado prioritario: {recommended.title}</button>}
          {groups.map(g=><div key={g.id} className="space-y-1"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" checked={selected.includes(g.id)} onChange={e=>setSelected(previous=>e.target.checked?[...previous,g.id]:previous.filter(id=>id!==g.id))}/><span className="flex-1 text-sm font-medium text-slate-800">{g.title}</span><span className="text-xs text-slate-600">{g.questions.length}</span></label>{assessed.find(a=>a.id===g.id)&&<div className="ml-8 mr-3"><C1ConceptStatus mastery={assessed.find(a=>a.id===g.id)!.mastery}/></div>}{t.topic_number===1&&manuals[t.id]==='1.5'&&constitutionManualLinks[g.id]&&<button type="button" className="ml-8 text-xs font-bold text-indigo-700 underline" onClick={()=>openStudyRoute({topicNumber:1,kind:'manual',anchor:constitutionManualLinks[g.id],annotationId:null})}>Leer apartado relacionado</button>}</div>)}
          <label className="flex items-center gap-2 text-sm text-slate-700">Tamaño de sesión <select value={size} onChange={e=>setSize(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white p-2">{[10,20,30,0].map(n=><option key={n} value={n}>{n||'Todas'}</option>)}</select></label>
          {missionError&&<p role="alert" className="text-xs text-amber-800">No se ha podido preparar una misión de consolidación. Actualiza el progreso o practica la selección.</p>}
          <div className="flex flex-wrap gap-2"><button type="button" disabled={!selectedMastery?.ready||missionBusy} onClick={()=>void launchReady(label+' · Apartados seleccionados',chosen)} className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">Consolidar selección{selectedMastery?' ('+(size?Math.min(size,selectedMastery.ready):selectedMastery.ready)+')':''}</button><button type="button" disabled={!chosen.length} onClick={()=>launch(label+' · '+(selected.length===1?groups.find(g=>g.id===selected[0])?.title:'Apartados seleccionados'),chosen,size)} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">Practicar selección ({size?Math.min(size,chosen.length):chosen.length})</button><button type="button" onClick={()=>launch(label,t.questions,size)} className="rounded-xl border border-indigo-200 px-4 py-3 text-sm font-bold text-indigo-700">Practicar tema ({size?Math.min(size,t.questions.length):t.questions.length})</button><button type="button" onClick={()=>launch(label,t.questions)} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-600">Tema completo</button></div>
        </div>}
      </div></li>;
    })}</ul>
  </section>;
}
