import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Headphones, Upload, Loader2, ChevronRight, Plus, Search } from 'lucide-react';
import { audioTime } from '../../features/audio/audioModel';
import { audioExtension, audioObjectPath, type AdminAudioEpisode, type AdminAudioTopic } from '../../features/audio/adminAudioModel';
import { loadAdminAudio, registerAudioDraft, setAdminAudioStatus, uploadAdminAudio } from '../../features/audio/adminAudioApi';
import { prepareAudioBatch, getAudioBatchIssues, type BatchRow } from '../../features/audio/audioBatch';
import { episodePlanForTopic } from '../../features/audio/audioEpisodeClassifier';
import { adminAudioGroups, filterAdminAudioGroups, adminContentPage, adminCurriculumLabel } from '../../features/audio/adminAudioCatalog';
import { getAudioUrl } from '../../features/audio/audioApi';
const field='w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900';
const action='rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-indigo-50 disabled:opacity-50';
const statusLabel={draft:'Borrador',published:'Publicado',retired:'Retirado'};
const message=(error:unknown)=>error instanceof Error?error.message:typeof error==='object'&&error!==null&&'message' in error?String(error.message):'No se pudo completar la operación.';
export default function AdminAudio({onClose,defaultCurriculum=''}:{onClose:()=>void;defaultCurriculum?:string}){
  const [topics,setTopics]=useState<AdminAudioTopic[]>([]),[episodes,setEpisodes]=useState<AdminAudioEpisode[]>([]);
  const [curriculum,setCurriculum]=useState(defaultCurriculum),[topicId,setTopicId]=useState(''),[title,setTitle]=useState('');
  const [number,setNumber]=useState(1),[version,setVersion]=useState(1);
  const [file,setFile]=useState<File|null>(null),[stage,setStage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [batchMode,setBatchMode]=useState(true),[batch,setBatch]=useState<BatchRow[]>([]);
  const [importOpen,setImportOpen]=useState(false),[topicPage,setTopicPage]=useState(1),[episodePage,setEpisodePage]=useState(1);
  const stopBatch=useRef(false),batchLock=useRef(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null),[filter,setFilter]=useState(''),[query,setQuery]=useState('');
  const [preview,setPreview]=useState<{title:string;url:string}|null>(null);
  const picker=useRef<HTMLInputElement>(null),retryPicker=useRef<HTMLInputElement>(null);
  const [retryEpisode,setRetryEpisode]=useState<AdminAudioEpisode|null>(null);
  const refresh=async()=>{const result=await loadAdminAudio();setTopics(result.topics);setEpisodes(result.episodes);setCurriculum(old=>{const key=(s:string)=>s.toLowerCase().replace(/_/g,'-');return result.topics.find(t=>key(t.curriculum_key)===key(old))?.curriculum_key??(old?'':result.topics[0]?.curriculum_key??'');});};
  useEffect(()=>{void refresh().catch(e=>setNotice({error:true,text:message(e)})).finally(()=>setLoading(false));},[]);
  const scoped=useMemo(()=>topics.filter(t=>t.curriculum_key===curriculum),[topics,curriculum]);
  const selected=scoped.find(t=>t.id===topicId);
  const groups=useMemo(()=>adminAudioGroups(scoped,episodes),[scoped,episodes]);
  const filteredGroups=useMemo(()=>filterAdminAudioGroups(groups,query,filter),[groups,query,filter]);
  const selectedGroup=groups.find(g=>g.topic.id===topicId);
  const matchingGroup=filteredGroups.find(g=>g.topic.id===topicId);
  const scopeEpisodes=selectedGroup?.episodes??Array.from(new Map(groups.flatMap(g=>g.episodes).map(ep=>[ep.id,ep])).values());
  const shown=matchingGroup?.matches??[];
  const topicSlice=adminContentPage(filteredGroups,topicPage,12);
  const episodeSlice=adminContentPage(shown,episodePage,20);
  const switchSelection=(nextCurriculum:string,nextTopic:string)=>{
    if(busy||batchLock.current)return;
    if(nextCurriculum===curriculum&&nextTopic===topicId)return;
    if((file||batch.some(r=>r.status==='pending'||r.status==='error'))&&!window.confirm('Hay archivos pendientes de cargar. ¿Cambiar de tema y descartar esta selección local?'))return;
    setCurriculum(nextCurriculum);setTopicId(nextTopic);setBatch([]);setFile(null);setTitle('');setNumber(1);setVersion(1);setPreview(null);setRetryEpisode(null);setImportOpen(false);setEpisodePage(1);
    if(nextCurriculum!==curriculum){setTopicPage(1);setQuery('');setFilter('');}
    if(picker.current)picker.current.value='';
    if(retryPicker.current)retryPicker.current.value='';
  };
  const pageControls=(current:number,pages:number,setPage:(n:number)=>void,label:string)=>pages>1?<nav aria-label={label} className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm"><button type="button" className={action} disabled={busy||current===1} onClick={()=>setPage(current-1)}>Anterior</button><span className="text-slate-500 tabular-nums">Página {current} de {pages}</span><button type="button" className={action} disabled={busy||current===pages} onClick={()=>setPage(current+1)}>Siguiente</button></nav>:null;
  let path='';if(selected&&file&&title.trim()){try{path=audioObjectPath(selected,title,number,version,audioExtension(file.name));}catch{/* invalid input */}}
  const existingForTopic=selectedGroup?.episodes??[];
  const plan=selected?episodePlanForTopic(selected):[];
  const batchIssues=selected?getAudioBatchIssues(batch,selected,existingForTopic):new Map<string,string[]>();
  const pendingRows=batch.filter(row=>row.status==='pending'||row.status==='error');
  const pendingCount=pendingRows.filter(row=>!batchIssues.has(row.id)).length;
  const reviewCount=pendingRows.length-pendingCount;
  const updateRow=(id:string,patch:Partial<BatchRow>)=>setBatch(old=>old.map(row=>row.id===id?{...row,...patch}:row));
  const chooseBatch=(files:File[])=>{
    if(files.length>50){setNotice({error:true,text:'Selecciona hasta 50 archivos por lote.'});return;}
    if(!selected)return;
    setBatch(prepareAudioBatch(files,existingForTopic,selected));setNotice(null);
  };
  const submitBatch=async()=>{
    if(!selected||busy||batchLock.current||!pendingCount)return;
    batchLock.current=true;stopBatch.current=false;setBusy(true);setNotice(null);
    const queue=pendingRows.filter(row=>!batchIssues.has(row.id)).sort((a,b)=>a.number-b.number);
    let success=0,failed=0;
    try{
      const {sanitizeAudio}=await import('../../features/audio/audioSanitizer');
      for(const [index,row] of queue.entries()){
        if(stopBatch.current)break;
        let draftCreated=false;
        updateRow(row.id,{status:'processing',detail:'Preparando…'});
        const prefix=(index+1)+'/'+queue.length+' · ';
        try{
          const objectPath=audioObjectPath(selected,row.title,row.number,row.version,audioExtension(row.file.name));
          const clean=await sanitizeAudio(row.file,step=>{setStage(prefix+step);updateRow(row.id,{detail:step});});
          setStage(prefix+'Registrando borrador…');
          await registerAudioDraft({topicId:selected.id,title:row.title.trim(),number:row.number,version:row.version,path:objectPath,duration:clean.duration,size:clean.file.size});draftCreated=true;
          setStage(prefix+'Subiendo audio limpio…');
          await uploadAdminAudio(objectPath,clean);
          updateRow(row.id,{status:'done',detail:'Borrador cargado'});success++;
        }catch(e){failed++;updateRow(row.id,{status:draftCreated?'draft':'error',detail:(draftCreated?'Borrador registrado: recupera la carga desde el catálogo. ':'')+message(e)});}
      }
      setNotice({error:failed>0,text:'Lote '+(stopBatch.current?'detenido':'procesado')+': '+success+' cargados, '+failed+' con incidencias, '+(queue.length-success-failed+reviewCount)+' pendientes o por revisar. Ningún episodio se publica automáticamente.'});
    }catch(e){setNotice({error:true,text:message(e)});}
    finally{try{await refresh();}catch(e){setNotice({error:true,text:message(e)});}batchLock.current=false;setBusy(false);setStage('');}
  };
  const submit=async()=>{
    if(!selected||!file||!path||busy)return;
    setBusy(true);setNotice(null);let draftCreated=false;
    try{
      setStage('Preparando limpieza local…');
      const { sanitizeAudio }=await import('../../features/audio/audioSanitizer');
      const clean=await sanitizeAudio(file,setStage);
      setStage('Registrando borrador…');
      await registerAudioDraft({topicId:selected.id,title:title.trim(),number,version,path,duration:clean.duration,size:clean.file.size});draftCreated=true;
      setStage('Subiendo solo el audio limpio a Supabase…');
      await uploadAdminAudio(path,clean);
      setNotice({error:false,text:'Audio limpiado, verificado y cargado como borrador. Escúchalo antes de publicar.'});
      setFile(null);setTitle('');if(picker.current)picker.current.value='';
    }catch(e){setNotice({error:true,text:(draftCreated?'Borrador guardado; la carga puede haber fallado. Usa Subir archivo en el episodio para recuperarlo. ':'')+message(e)});}
    finally{try{await refresh();}catch(e){setNotice({error:true,text:message(e)});}setBusy(false);setStage('');}
  };
  const uploadRetry=async(replacement:File|null)=>{
    if(!replacement||!retryEpisode)return;
    setBusy(true);setNotice(null);
    try{
      setStage('Preparando limpieza local…');
      const { sanitizeAudio }=await import('../../features/audio/audioSanitizer');
      const clean=await sanitizeAudio(replacement,setStage);
      if(clean.file.size!==retryEpisode.size_bytes||clean.extension!==audioExtension(retryEpisode.object_path)||Math.abs(clean.duration-retryEpisode.duration_seconds)>1)throw new Error('El resultado limpio no coincide con el borrador. Si se creó antes de esta mejora, registra una nueva versión.');
      setStage('Subiendo solo el audio limpio a Supabase…');
      await uploadAdminAudio(retryEpisode.object_path,clean);
      setNotice({error:false,text:'Archivo limpiado, verificado y cargado. Puedes escucharlo y publicarlo.'});
    }catch(e){setNotice({error:true,text:message(e)+' Si el archivo ya existe, comprueba la preescucha.'});}
    finally{setBusy(false);setStage('');setRetryEpisode(null);if(retryPicker.current)retryPicker.current.value='';}
  };
  const changeStatus=async(ep:AdminAudioEpisode,status:AdminAudioEpisode['status'])=>{
    if(busy)return;
    if(status==='published'&&!window.confirm('¿Publicar este episodio para los alumnos autorizados? Confirma que has revisado el contenido y los metadatos.'))return;
    if(status==='retired'&&!window.confirm('¿Retirar este episodio? Se conservarán el archivo y el progreso.'))return;
    setBusy(true);setNotice(null);
    try{await setAdminAudioStatus(ep.id,status);await refresh();setNotice({error:false,text:'Estado actualizado.'});}catch(e){setNotice({error:true,text:message(e)});}finally{setBusy(false);}
  };
  const listen=async(ep:AdminAudioEpisode)=>{setNotice(null);try{setPreview({title:ep.title,url:await getAudioUrl(ep.object_path)});}catch(e){setNotice({error:true,text:'No se pudo abrir la preescucha: '+message(e)});}};
  return <div className="mx-auto max-w-7xl space-y-5 pb-20">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Administración · Contenido</p><h2 className="mt-1 flex items-center gap-2 text-3xl font-black text-slate-900"><Headphones className="text-indigo-600"/> Kuantia Audio</h2><p className="mt-1 text-sm text-slate-500">Gestiona episodios, versiones y publicación por oposición.</p></div><button type="button" className={action} disabled={busy} onClick={()=>{if((file||batch.some(r=>r.status==='pending'||r.status==='error'))&&!window.confirm('Hay archivos pendientes de cargar. ¿Salir y descartar esta selección local?'))return;onClose();}}><ArrowLeft size={15} className="mr-1 inline"/> Volver a administración</button></div>
    {notice&&<p role={notice.error?'alert':'status'} className={'rounded-xl border p-3 text-sm '+(notice.error?'border-rose-200 bg-rose-50 text-rose-800':'border-emerald-200 bg-emerald-50 text-emerald-800')}>{notice.text}</p>}
    {loading?<p role="status"><Loader2 className="inline animate-spin"/> Cargando catálogo…</p>:<>
      <section aria-label="Organización del contenido" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3"><label className="min-w-[220px] flex-1 text-sm font-bold">Oposición<select className={field+' mt-1'} disabled={busy} value={curriculum} onChange={e=>switchSelection(e.target.value,'')}><option value="">Selecciona oposición</option>{Array.from(new Set(topics.map(t=>t.curriculum_key))).map(c=><option key={c} value={c}>{adminCurriculumLabel(c)}</option>)}</select></label><button type="button" className={action} disabled={busy} onClick={()=>{setLoading(true);void refresh().catch(e=>setNotice({error:true,text:message(e)})).finally(()=>setLoading(false));}}>Actualizar catálogo</button></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Temas',selected?1:groups.length],['Episodios',scopeEpisodes.length],['Publicados',scopeEpisodes.filter(e=>e.status==='published').length],['Borradores',scopeEpisodes.filter(e=>e.status==='draft').length]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-xl font-black tabular-nums text-slate-900">{value}</p></div>)}</div>
        {selectedGroup&&<div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3"><div className="min-w-0 flex-1"><button type="button" disabled={busy} onClick={()=>switchSelection(curriculum,'')} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700"><ArrowLeft size={14}/> Todos los temas</button><h3 className="mt-1 text-lg font-bold">Tema {String(selectedGroup.topic.topic_number).padStart(2,'0')} · {selectedGroup.title}</h3><p className="text-xs text-slate-500">{(scopeEpisodes.reduce((sum,ep)=>sum+ep.size_bytes,0)/1e6).toFixed(1)} MB · {selectedGroup.planned?selectedGroup.planned+' episodios previstos':'Sin índice editorial'}</p></div><button type="button" aria-expanded={importOpen} disabled={busy} onClick={()=>setImportOpen(v=>!v)} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{importOpen?'Ocultar importación':<><Plus size={16}/> Añadir audios</>}</button></div>}
      </section>
      {stage&&<p role="status" className="flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-700"><Loader2 size={16} className="animate-spin"/>{stage}</p>}
      {selected&&<section hidden={!importOpen} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">Añadir episodios</h3><div role="group" aria-label="Modo de importación" className="inline-flex rounded-xl bg-slate-100 p-1"><button type="button" disabled={busy} aria-pressed={batchMode} onClick={()=>setBatchMode(true)} className={'rounded-lg px-3 py-2 text-sm font-bold '+(batchMode?'bg-white text-indigo-700 shadow-sm':'text-slate-600')}>Importación masiva</button><button type="button" disabled={busy} aria-pressed={!batchMode} onClick={()=>setBatchMode(false)} className={'rounded-lg px-3 py-2 text-sm font-bold '+(!batchMode?'bg-white text-indigo-700 shadow-sm':'text-slate-600')}>Individual</button></div></div>
        {batchMode?<div className="space-y-3">
          <label className="block rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-sm font-bold"><Upload className="mr-2 inline text-indigo-600" size={18}/> Seleccionar varios audios del mismo tema (hasta 50 archivos)<input key={topicId} className="mt-3 block w-full text-sm" type="file" multiple accept=".m4a,.mp3,audio/mp4,audio/mpeg" disabled={busy||!selected} onChange={e=>{chooseBatch(Array.from(e.target.files??[]));e.target.value='';}}/></label>
          {!selected&&<p className="text-sm text-slate-500">Selecciona primero la oposición y el tema.</p>}
          {selected&&<div className="rounded-xl bg-indigo-50/60 p-3 text-sm text-slate-700"><p className="font-bold text-indigo-800">{plan.length?'Clasificación automática · '+plan.length+' episodios planificados':'Tema sin índice editorial'}</p><p className="mt-1">{plan.length?'Kuantia compara el título del archivo con el índice original. Conserva la numeración prevista y deja para revisión los casos dudosos o repetidos.':'Los archivos numerados conservan su número; los restantes necesitan seleccionar el orden. No se asignan números por orden alfabético.'}</p>{plan.length>0&&<details className="mt-2 text-xs"><summary className="cursor-pointer font-bold text-indigo-700">Consultar índice de episodios</summary><ol className="mt-2 space-y-1">{plan.map(ep=><li key={ep.number}>{String(ep.number).padStart(2,'0')} · {ep.title}</li>)}</ol></details>}</div>}
          {batch.length>0&&<>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><strong>{batch.length} archivos · {(batch.reduce((s,row)=>s+row.file.size,0)/1e6).toFixed(1)} MB</strong><span>{pendingCount} listos · {reviewCount} por revisar · {batch.filter(row=>row.status==='done').length} cargados</span></div>
            <progress aria-label="Progreso del lote" className="h-2 w-full accent-indigo-600" max={batch.length} value={batch.filter(row=>['done','error','draft'].includes(row.status)).length}/>
            <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="p-2">Archivo / título editable</th><th className="p-2">Orden</th><th className="p-2">Versión</th><th className="p-2">Estado</th><th className="p-2">Acción</th></tr></thead><tbody>{batch.map(row=><tr key={row.id} className="border-t border-slate-100"><td className="p-2"><p className="max-w-sm truncate text-xs text-slate-500" title={row.file.name}>{row.file.name}</p><input aria-label={'Título de '+row.file.name} className={field} disabled={busy||row.status==='done'||row.status==='draft'} value={row.title} onChange={e=>updateRow(row.id,{title:e.target.value,status:'pending',detail:''})}/><p className={'mt-1 text-xs '+(row.classification==='review'?'text-amber-700':'text-slate-500')}>{row.classification==='manual'?'Asignación confirmada manualmente':row.classificationDetail}</p>{batchIssues.get(row.id)?.map((issue,i)=><p key={i} className="mt-1 text-xs font-semibold text-rose-700">{issue}</p>)}</td><td className="w-24 p-2">{plan.length?<select aria-label={'Orden de '+row.file.name} className={field+' min-w-[170px]'} disabled={busy||row.status==='done'||row.status==='draft'} value={row.number} onChange={e=>updateRow(row.id,{number:Number(e.target.value),classification:Number(e.target.value)>0?'manual':'review',status:'pending',detail:''})}><option value={0}>Elegir episodio…</option>{plan.map(ep=><option key={ep.number} value={ep.number}>{String(ep.number).padStart(2,'0')} · {ep.title}</option>)}</select>:<input aria-label={'Orden de '+row.file.name} type="number" min={1} max={999} className={field} disabled={busy||row.status==='done'||row.status==='draft'} value={row.number||''} onChange={e=>updateRow(row.id,{number:Number(e.target.value),classification:Number(e.target.value)>0?'manual':'review',status:'pending',detail:''})}/>}{row.classification==='review'&&row.number>0&&<button type="button" className={action+' mt-1'} disabled={busy} onClick={()=>updateRow(row.id,{classification:'manual'})}>Confirmar</button>}</td><td className="w-24 p-2"><input aria-label={'Versión de '+row.file.name} type="number" min={1} max={999} className={field} disabled={busy||row.status==='done'||row.status==='draft'} value={row.version} onChange={e=>updateRow(row.id,{version:Number(e.target.value),classification:row.number>0?'manual':'review',status:'pending',detail:''})}/></td><td className="max-w-[220px] p-2"><span className={'font-bold '+(row.status==='done'?'text-emerald-700':row.status==='error'||row.status==='draft'?'text-rose-700':'text-slate-600')}>{({pending:'Pendiente',processing:'Procesando',done:'Cargado',error:'Error',draft:'Borrador incompleto'})[row.status]}</span><p className="break-words text-xs text-slate-500">{row.detail}</p></td><td className="p-2"><button type="button" className={action} disabled={busy} onClick={()=>setBatch(old=>old.filter(item=>item.id!==row.id))}>Quitar</button></td></tr>)}</tbody></table></div>
            {reviewCount>0&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{reviewCount} archivos necesitan revisión. Puedes cargar los que están listos sin resolver los demás.</p>}
            <p className="text-xs text-slate-500">Quitar una fila solo la elimina del lote visual, no del catálogo. Los archivos se procesan uno a uno automáticamente para limitar memoria y conservar el orden.</p>
            <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!pendingCount} onClick={()=>void submitBatch()} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Procesando lote…':'Limpiar y cargar '+pendingCount+' archivos'}</button>{busy&&<button type="button" className={action} onClick={()=>{stopBatch.current=true;setNotice({error:false,text:'Se detendrá después del archivo actual.'});}}>Detener después del actual</button>}</div>
          </>}
        </div>:<>
        <label className="block text-sm font-bold">Título visible<input className={field} value={title} disabled={busy} onChange={e=>setTitle(e.target.value)} placeholder="Título con sus tildes y mayúsculas"/></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-bold">Orden del episodio<input className={field} type="number" min={1} max={999} value={number} disabled={busy} onChange={e=>setNumber(Number(e.target.value))}/></label><label className="text-sm font-bold">Versión<input className={field} type="number" min={1} max={999} value={version} disabled={busy} onChange={e=>setVersion(Number(e.target.value))}/></label></div>
        <label className="block rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-sm font-bold"><Upload className="mr-2 inline text-indigo-600" size={18}/> Archivo M4A o MP3 (hasta 50 MB)<input ref={picker} className="mt-3 block w-full text-sm" type="file" accept=".m4a,.mp3,audio/mp4,audio/mpeg" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);}}/></label>
        {path&&<p className="break-all rounded-lg bg-slate-50 p-3 font-mono text-xs">kuantia-audio/{path}</p>}
        <button type="button" disabled={busy||!path} onClick={()=>void submit()} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Procesando…':'Limpiar y cargar como borrador'}</button>
        </>}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 text-sm text-slate-700"><p className="font-bold text-indigo-800">Limpieza automática y privada</p><p className="mt-1">El archivo original se procesa en este navegador. Solo se sube la copia sin etiquetas personales, con la pista de audio verificada y sin recodificar. Si no supera la comprobación, no se carga.</p></div>
      </section>}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">{selected?'Episodios del tema':'Explorar por temas'}</h3>{selected?<span className="text-xs font-semibold text-slate-500">{shown.length} resultados</span>:<span className="text-xs font-semibold text-slate-500">{filteredGroups.length} temas</span>}</div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]"><label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3"><Search size={16} className="shrink-0 text-slate-400"/><input aria-label="Buscar temas o episodios" type="search" className="w-full min-w-0 bg-transparent py-2 text-sm outline-none" placeholder="Buscar por número, tema o episodio" value={query} onChange={e=>{setQuery(e.target.value);setTopicPage(1);setEpisodePage(1);}}/></label><select aria-label="Filtrar por estado" className={field} value={filter} onChange={e=>{setFilter(e.target.value);setTopicPage(1);setEpisodePage(1);}}><option value="">Todos los estados</option>{Object.entries(statusLabel).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></div>
        {!selected&&<>
          {!filteredGroups.length&&<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No hay temas con esos filtros.</p>}
          <div className="overflow-hidden rounded-xl border border-slate-200 divide-y divide-slate-100">{topicSlice.items.map(group=><button type="button" key={group.topic.id} disabled={busy} onClick={()=>switchSelection(curriculum,group.topic.id)} className="group flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-indigo-50/50 disabled:opacity-60"><span className="w-8 shrink-0 text-center text-xs font-bold tabular-nums text-slate-500">{String(group.topic.topic_number).padStart(2,'0')}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{group.title}</span><span className="mt-1 block text-xs text-slate-500">{group.episodes.length} audios{group.planned?' · '+group.planned+' previstos':''}{query||filter?' · '+group.matches.length+' coinciden':''}</span></span><span className="shrink-0 text-right text-xs text-slate-500"><span className="block font-semibold text-slate-800">{group.published} publicados</span><span className="block">{group.drafts} borradores{group.retired?' · '+group.retired+' retirados':''}</span></span><ChevronRight size={17} className="shrink-0 text-slate-400 group-hover:text-indigo-600"/></button>)}</div>
          {pageControls(topicSlice.page,topicSlice.pages,setTopicPage,'Páginas de temas')}
        </>}
        {selected&&<>
        {preview&&<div className="rounded-xl bg-indigo-50 p-3"><div className="flex justify-between gap-2 text-sm font-bold"><span>{preview.title}</span><button type="button" onClick={()=>setPreview(null)}>Cerrar</button></div><audio key={preview.url} controls preload="metadata" src={preview.url} className="mt-2 w-full"/></div>}
        {retryEpisode&&<div className="rounded-xl border border-indigo-200 p-3 text-sm"><p>Selecciona de nuevo el archivo original de <strong>{retryEpisode.title}</strong>. Se limpiará y verificará antes de la subida.</p><input ref={retryPicker} type="file" accept=".m4a,.mp3" disabled={busy} onChange={e=>void uploadRetry(e.target.files?.[0]??null)}/><button type="button" onClick={()=>setRetryEpisode(null)} className={action}>Cancelar</button></div>}
        {!shown.length&&<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{selectedGroup?.episodes.length?'No hay episodios con esos filtros.':'Este tema todavía no tiene audios. Utiliza Añadir audios para importar los archivos.'}</p>}
        {episodeSlice.items.map(ep=><article key={ep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div className="min-w-0 flex-1"><p className="text-xs font-bold text-slate-500">Episodio {String(ep.episode_number).padStart(2,'0')} · v{ep.version} · {audioTime(ep.duration_seconds)} · {(ep.size_bytes/1e6).toFixed(1)} MB</p><h4 className="font-bold">{ep.title}</h4><p className={'text-xs font-bold '+(ep.status==='published'?'text-emerald-700':'text-slate-500')}>{statusLabel[ep.status]}</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={action} onClick={()=>void listen(ep)}>Escuchar</button>{ep.status==='draft'&&<button type="button" disabled={busy} className={action} onClick={()=>setRetryEpisode(ep)}>Subir archivo</button>}{ep.status!=='published'&&<button type="button" disabled={busy} className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={()=>void changeStatus(ep,'published')}>Publicar</button>}{ep.status!=='retired'&&<button type="button" disabled={busy} className={action} onClick={()=>void changeStatus(ep,'retired')}>Retirar</button>}</div></article>)}
          {pageControls(episodeSlice.page,episodeSlice.pages,setEpisodePage,'Páginas de episodios')}
        </>}
      </section>
    </>}
  </div>;
}
