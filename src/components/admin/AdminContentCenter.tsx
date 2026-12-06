import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, ClipboardList, Database, FolderOpen, Headphones, FileText, Briefcase, ChevronRight, Search } from 'lucide-react';
import type { CurriculumOption } from '../../lib/quantia/types';
import { listStudyTopics, getStudyVersionBody } from '../../features/studyTopics/studyTopicsApi';
import type { StudyTopicSummary, StudyDocumentSummary } from '../../features/studyTopics/types';
import { DOCUMENT_KIND_LABEL } from '../../features/studyTopics/types';
import { getPracticalCases, type PracticalCase } from '../../lib/practicalCases';
import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { adminContentPage } from '../../features/audio/adminAudioCatalog';
import { normalizeEpisodeTitle } from '../../features/audio/audioEpisodeClassifier';
import { useAppLocale } from '../../lib/locale';

type Section='home'|'manuals'|'materials'|'cases';
type Props={curriculumOptions:CurriculumOption[];curriculum:string;onCurriculumChange:(key:string)=>void;canManageCatalogs:boolean;canManageQuestions:boolean;onClose:()=>void;onOpenAudio:()=>void;onOpenQuestions:()=>void;onOpenCatalogs:()=>void};
const button='rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-indigo-50 disabled:opacity-40';
const statusLabel={draft:'Borrador',published:'Publicado',retired:'Retirado'};
const docLabel=(doc:StudyDocumentSummary)=>DOCUMENT_KIND_LABEL[doc.kind]??'Glosario';

export function contentTopicGroups(topics:StudyTopicSummary[],curriculum:string,section:'manuals'|'materials',query:string,status:string){
 const q=normalizeEpisodeTitle(query);
 return topics.flatMap(topic=>{
  const title=shortStudyTopicTitle(curriculum,topic.topicNumber,topic.title);
  const number=String(topic.topicNumber);
  const topicMatch=!q||normalizeEpisodeTitle(title+' '+topic.title).includes(q)||q===number||q===number.padStart(2,'0')||q==='tema '+number||q==='tema '+number.padStart(2,'0');
  const docs=[...topic.documents,...(topic.glossary?[topic.glossary]:[])].filter(doc=>(section==='manuals'?doc.kind==='manual':doc.kind!=='manual')&&(!status||doc.current?.status===status)&&(topicMatch||normalizeEpisodeTitle(doc.title+' '+docLabel(doc)).includes(q)));
  return docs.length?[{topic,title,docs}]:[];
 });
}
export default function AdminContentCenter(props:Props){
 const locale=useAppLocale();const t=(es:string,eu:string)=>locale==='eu'?eu:es;
 const [section,setSection]=useState<Section>('home'),[query,setQuery]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState('');
 const [topics,setTopics]=useState<StudyTopicSummary[]>([]),[cases,setCases]=useState<PracticalCase[]>([]);
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [document,setDocument]=useState<StudyDocumentSummary|null>(null),[body,setBody]=useState(''),[bodyLoading,setBodyLoading]=useState(false),[bodyError,setBodyError]=useState('');
 const {curriculum,canManageCatalogs,canManageQuestions}=props;
 const documentSection=section==='manuals'||section==='materials';
 const openSection=(value:Section)=>{setSection(value);setQuery('');setStatus('');setPage(1);setSelected('');setDocument(null);setError('');};
 useEffect(()=>{
  let live=true;setTopics([]);setCases([]);setSelected('');setDocument(null);setError('');setPage(1);
  if(!curriculum||section==='home'||(documentSection&&!canManageCatalogs)||(section==='cases'&&!canManageQuestions)){setLoading(false);return;}
  setLoading(true);
  const request=documentSection?listStudyTopics(curriculum).then(rows=>{if(live)setTopics(rows);}):getPracticalCases(curriculum).then(rows=>{if(live)setCases(rows);});
  void request.catch(e=>{if(live)setError(e instanceof Error?e.message:String(e?.message??e));}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 },[curriculum,section,documentSection,canManageCatalogs,canManageQuestions,reload]);
 useEffect(()=>{
  let live=true;setBody('');setBodyError('');setBodyLoading(false);
  if(!document?.current)return;
  setBodyLoading(true);
  void getStudyVersionBody(document.current.id).then(value=>{if(live)setBody(value);}).catch(e=>{if(live)setBodyError(e instanceof Error?e.message:String(e));}).finally(()=>{if(live)setBodyLoading(false);});
  return()=>{live=false;};
 },[document]);
 const groups=useMemo(()=>contentTopicGroups(topics,curriculum,section==='manuals'?'manuals':'materials',query,status),[topics,curriculum,section,query,status]);
 const filteredCases=useMemo(()=>{const q=normalizeEpisodeTitle(query);return cases.filter(c=>!q||normalizeEpisodeTitle(c.title+' '+c.source_title).includes(q)||q===String(c.case_number)||q==='caso '+c.case_number);},[cases,query]);
 const topicPage=adminContentPage(groups,page,12),casePage=adminContentPage(filteredCases,page,12);
 const chosen=groups.find(g=>g.topic.id===selected),chosenCase=filteredCases.find(c=>c.id===selected);
 const selectedLabel=section==='manuals'?t('Temarios','Gai-zerrendak'):section==='materials'?t('Material complementario','Material osagarria'):t('Casos prácticos','Kasu praktikoak');
 const nav=(current:number,pages:number)=>pages>1?<nav aria-label={t('Páginas','Orrialdeak')} className="flex items-center justify-between gap-3 pt-3"><button className={button} disabled={current===1} onClick={()=>setPage(current-1)}>{t('Anterior','Aurrekoa')}</button><span className="text-sm text-slate-500">{current} / {pages}</span><button className={button} disabled={current===pages} onClick={()=>setPage(current+1)}>{t('Siguiente','Hurrengoa')}</button></nav>:null;
 const cards=[
  {id:'manuals',title:t('Temarios','Gai-zerrendak'),desc:t('Manuales y versiones disponibles','Eskuliburuak eta bertsioak'),icon:BookOpen,enabled:canManageCatalogs,action:()=>openSection('manuals')},
  {id:'audio',title:'Kuantia Audio',desc:t('Episodios, importación y publicación','Atalak, inportazioa eta argitalpena'),icon:Headphones,enabled:canManageCatalogs,action:props.onOpenAudio},
  {id:'questions',title:t('Banco de preguntas','Galdera-bankua'),desc:t('Consultar, crear y editar preguntas','Galderak kontsultatu, sortu eta editatu'),icon:ClipboardList,enabled:canManageQuestions,action:props.onOpenQuestions},
  {id:'cases',title:t('Casos prácticos','Kasu praktikoak'),desc:t('Enunciados y preguntas vinculadas','Enuntziatuak eta lotutako galderak'),icon:Briefcase,enabled:canManageQuestions,action:()=>openSection('cases')},
  {id:'materials',title:t('Material complementario','Material osagarria'),desc:t('Esquemas, cuadernos, repasos y soluciones','Eskemak, koadernoak, errepasoak eta soluzioak'),icon:FileText,enabled:canManageCatalogs,action:()=>openSection('materials')},
  {id:'catalogs',title:t('Configuración de catálogos','Katalogoen konfigurazioa'),desc:t('Oposiciones, materias y referencias legales','Oposizioak, gaiak eta lege-erreferentziak'),icon:Database,enabled:canManageCatalogs,action:props.onOpenCatalogs}
 ];
 return <div className="mx-auto max-w-7xl space-y-5 pb-20">
   <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold text-slate-500">{t('Administración','Administrazioa')}</p><h2 className="mt-1 flex items-center gap-2 text-3xl font-black text-slate-900"><FolderOpen className="text-indigo-600"/>{t('Centro de contenidos','Eduki-zentroa')}</h2></div><button className={button} onClick={props.onClose}><ArrowLeft size={15} className="mr-1 inline"/>{t('Volver a administración','Itzuli administraziora')}</button></header>
   <div className="rounded-2xl border border-slate-200 bg-white p-4"><label className="block text-xs font-bold text-slate-500">{t('Oposición','Oposizioa')}<select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900" value={curriculum} onChange={e=>{props.onCurriculumChange(e.target.value);setQuery('');setStatus('');setSelected('');setDocument(null);}}>{!props.curriculumOptions.some(o=>o.id===curriculum)&&<option value={curriculum}>{curriculum||t('Selecciona oposición','Hautatu oposizioa')}</option>}{props.curriculumOptions.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label></div>
   {section==='home'?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cards.filter(c=>c.enabled).map(c=><button type="button" key={c.id} onClick={c.action} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-indigo-300 hover:bg-indigo-50/40"><span className="rounded-xl bg-indigo-50 p-3 text-indigo-700"><c.icon size={22}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900">{c.title}</span><span className="mt-1 block text-xs text-slate-500">{c.desc}</span></span><ChevronRight size={16} className="shrink-0 text-slate-400"/></button>)}</div>:<section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
     <button className="inline-flex items-center gap-1 text-sm font-bold text-indigo-700" onClick={()=>openSection('home')}><ArrowLeft size={16}/>{t('Todos los contenidos','Eduki guztiak')}</button>
     <h3 className="text-lg font-bold">{selectedLabel}</h3>
     <p className="text-xs text-slate-500">{t('Consulta de los recursos visibles según tus permisos. La edición y publicación editorial no están habilitadas aquí.','Zure baimenen arabera ikus daitezkeen baliabideak. Edizioa eta argitalpena ez daude hemen gaituta.')}</p>
     <div className="flex flex-wrap gap-2"><label className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3"><Search size={16} className="text-slate-400"/><input type="search" aria-label={t('Buscar contenido','Bilatu edukia')} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);setSelected('');setDocument(null);}} className="w-full bg-transparent py-2 text-sm outline-none" placeholder={t('Buscar por número o título','Bilatu zenbakiaren edo izenburuaren arabera')}/></label>{documentSection&&<select aria-label={t('Estado','Egoera')} value={status} onChange={e=>{setStatus(e.target.value);setPage(1);setSelected('');setDocument(null);}} className={button}><option value="">{t('Todos los estados visibles','Ikusgai dauden egoerak')}</option><option value="published">{t('Publicado','Argitaratua')}</option><option value="draft">{t('Borrador','Zirriborroa')}</option></select>}</div>
     {loading?<p role="status" className="p-3 text-sm text-slate-500">{t('Cargando contenido…','Edukia kargatzen…')}</p>:error?<div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error} <button className="font-bold underline" onClick={()=>setReload(n=>n+1)}>{t('Reintentar','Saiatu berriro')}</button></div>:documentSection?<>
       {chosen?<><button className={button} onClick={()=>{setSelected('');setDocument(null);}}>{t('Todos los temas','Gai guztiak')}</button><h4 className="font-bold">{chosen.topic.topicNumber} · {chosen.title}</h4>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">{chosen.docs.map(doc=><button key={doc.id} onClick={()=>setDocument(doc)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-indigo-50"><FileText size={17} className="shrink-0 text-slate-500"/><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{doc.title}</span><span className="block text-xs text-slate-500">{docLabel(doc)} · v{doc.current?.version??'—'} · {doc.current?statusLabel[doc.current.status]:'—'}</span></span><ChevronRight size={16}/></button>)}</div>
        {document&&<div className="space-y-2 rounded-xl bg-slate-50 p-3"><div className="flex items-center justify-between gap-2"><h4 className="font-bold">{document.title}</h4><button className={button} onClick={()=>setDocument(null)}>{t('Cerrar','Itxi')}</button></div>{bodyLoading?<p>{t('Cargando…','Kargatzen…')}</p>:bodyError?<p role="alert">{bodyError}</p>:<pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{body||t('No hay texto disponible en esta versión.','Bertsio honetan ez dago testurik.')}</pre>}</div>}
       </>:<><p className="text-xs text-slate-500">{groups.length} {t('temas con recursos','baliabide dituzten gaiak')}</p>{topicPage.items.map(g=><button key={g.topic.id} onClick={()=>{setSelected(g.topic.id);setDocument(null);}} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"><span className="w-8 shrink-0 text-xs font-bold text-slate-500">{String(g.topic.topicNumber).padStart(2,'0')}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{g.title}</span><span className="block text-xs text-slate-500">{g.docs.length} {t('recursos visibles','baliabide ikusgai')}</span></span><ChevronRight size={16}/></button>)}{!groups.length&&<p className="p-3 text-sm text-slate-500">{t('No hay recursos visibles con estos filtros.','Ez dago baliabide ikusgairik.')}</p>}{nav(topicPage.page,topicPage.pages)}</>}
     </>:<>{chosenCase?<><button className={button} onClick={()=>setSelected('')}>{t('Todos los casos','Kasu guztiak')}</button><h4 className="font-bold">{chosenCase.case_number} · {chosenCase.title}</h4><p className="text-xs text-slate-500">{chosenCase.source_title} · {chosenCase.practical_case_questions?.[0]?.count??'—'} {t('preguntas vinculadas','lotutako galderak')}</p><p className="max-h-[28rem] overflow-auto whitespace-pre-wrap text-sm leading-relaxed">{chosenCase.statement}</p></>:<><p className="text-xs text-slate-500">{filteredCases.length} {t('casos publicados visibles','argitaratutako kasu ikusgai')}</p>{casePage.items.map(c=><button key={c.id} onClick={()=>setSelected(c.id)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"><span className="w-8 shrink-0 text-xs font-bold text-slate-500">{String(c.case_number).padStart(2,'0')}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{c.title}</span><span className="block text-xs text-slate-500">{c.practical_case_questions?.[0]?.count??'—'} {t('preguntas','galdera')}</span></span><ChevronRight size={16}/></button>)}{!filteredCases.length&&<p className="p-3 text-sm text-slate-500">{t('No hay casos publicados visibles con estos filtros.','Ez dago argitaratutako kasu ikusgairik.')}</p>}{nav(casePage.page,casePage.pages)}</>}</>}
   </section>}
 </div>;
}
