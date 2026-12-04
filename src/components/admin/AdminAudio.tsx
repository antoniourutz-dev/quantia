import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Headphones, Upload, Loader2 } from 'lucide-react';
import { audioTime } from '../../features/audio/audioModel';
import { audioExtension, audioObjectPath, type AdminAudioEpisode, type AdminAudioTopic } from '../../features/audio/adminAudioModel';
import { loadAdminAudio, registerAudioDraft, setAdminAudioStatus, uploadAdminAudio } from '../../features/audio/adminAudioApi';
import { prepareAudioBatch, getAudioBatchIssues, type BatchRow } from '../../features/audio/audioBatch';
import { episodePlanForTopic } from '../../features/audio/audioEpisodeClassifier';
import { getAudioUrl } from '../../features/audio/audioApi';
const field='w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900';
const action='rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-indigo-50 disabled:opacity-50';
const statusLabel={draft:'Borrador',published:'Publicado',retired:'Retirado'};
const message=(error:unknown)=>error instanceof Error?error.message:typeof error==='object'&&error!==null&&'message' in error?String(error.message):'No se pudo completar la operación.';
export default function AdminAudio({onClose}:{onClose:()=>void}){
  const [topics,setTopics]=useState<AdminAudioTopic[]>([]),[episodes,setEpisodes]=useState<AdminAudioEpisode[]>([]);
  const [curriculum,setCurriculum]=useState(''),[topicId,setTopicId]=useState(''),[title,setTitle]=useState('');
  const [number,setNumber]=useState(1),[version,setVersion]=useState(1);
  const [file,setFile]=useState<File|null>(null),[stage,setStage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [batchMode,setBatchMode]=useState(true),[batch,setBatch]=useState<BatchRow[]>([]);
  const stopBatch=useRef(false),batchLock=useRef(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null),[filter,setFilter]=useState(''),[query,setQuery]=useState('');
  const [preview,setPreview]=useState<{title:string;url:string}|null>(null);
  const picker=useRef<HTMLInputElement>(null),retryPicker=useRef<HTMLInputElement>(null);
  const [retryEpisode,setRetryEpisode]=useState<AdminAudioEpisode|null>(null);
  const refresh=async()=>{const result=await loadAdminAudio();setTopics(result.topics);setEpisodes(result.episodes);setCurriculum(old=>old||result.topics[0]?.curriculum_key||'');};
  useEffect(()=>{void refresh().catch(e=>setNotice({error:true,text:message(e)})).finally(()=>setLoading(false));},[]);
  const scoped=topics.filter(t=>t.curriculum_key===curriculum);
  const selected=scoped.find(t=>t.id===topicId);
  const topicMap=useMemo(()=>new Map(topics.map(t=>[t.id,t])),[topics]);
  const shown=episodes.filter(ep=>(!filter||ep.status===filter)&&(!curriculum||ep.study_audio_topic_links.some(l=>topicMap.get(l.topic_id)?.curriculum_key===curriculum))&&(!query||ep.title.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))));
  let path='';if(selected&&file&&title.trim()){try{path=audioObjectPath(selected,title,number,version,audioExtension(file.name));}catch{/* invalid input */}}
  const existingForTopic=episodes.filter(ep=>ep.study_audio_topic_links.some(l=>l.topic_id===topicId));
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
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Administración · Contenido</p><h2 className="mt-1 flex items-center gap-2 text-3xl font-black text-slate-900"><Headphones className="text-indigo-600"/> Kuantia Audio</h2><p className="mt-1 text-sm text-slate-500">Gestiona episodios, versiones y publicación por oposición.</p></div><button type="button" className={action} onClick={onClose}><ArrowLeft size={15} className="mr-1 inline"/> Volver a administración</button></div>
    {notice&&<p role={notice.error?'alert':'status'} className={'rounded-xl border p-3 text-sm '+(notice.error?'border-rose-200 bg-rose-50 text-rose-800':'border-emerald-200 bg-emerald-50 text-emerald-800')}>{notice.text}</p>}
    {loading?<p role="status"><Loader2 className="inline animate-spin"/> Cargando catálogo…</p>:<>
      <section className="grid gap-3 sm:grid-cols-3">{[['Episodios',shown.length],['Publicados',shown.filter(e=>e.status==='published').length],['Almacenamiento', (shown.reduce((sum,e)=>sum+e.size_bytes,0)/1e6).toFixed(1)+' MB']].map(([label,value])=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></div>)}</section>
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">Añadir episodios</h3><div role="group" aria-label="Modo de importación" className="inline-flex rounded-xl bg-slate-100 p-1"><button type="button" disabled={busy} aria-pressed={batchMode} onClick={()=>setBatchMode(true)} className={'rounded-lg px-3 py-2 text-sm font-bold '+(batchMode?'bg-white text-indigo-700 shadow-sm':'text-slate-600')}>Importación masiva</button><button type="button" disabled={busy} aria-pressed={!batchMode} onClick={()=>setBatchMode(false)} className={'rounded-lg px-3 py-2 text-sm font-bold '+(!batchMode?'bg-white text-indigo-700 shadow-sm':'text-slate-600')}>Individual</button></div></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-bold">Oposición<select className={field} disabled={busy} value={curriculum} onChange={e=>{setCurriculum(e.target.value);setTopicId('');setBatch([]);}}><option value="">Selecciona oposición</option>{Array.from(new Set(topics.map(t=>t.curriculum_key))).map(c=><option key={c} value={c}>{c}</option>)}</select></label>
        <label className="text-sm font-bold">Tema<select className={field} disabled={busy} value={topicId} onChange={e=>{setTopicId(e.target.value);setBatch([]);}}><option value="">Selecciona tema</option>{scoped.map(t=><option key={t.id} value={t.id}>{t.topic_number}. {t.title}</option>)}</select></label></div>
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
        {stage&&<p role="status" className="flex items-center gap-2 text-sm font-semibold text-indigo-700"><Loader2 size={16} className="animate-spin"/>{stage}</p>}
      </section>
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">Catálogo de episodios</h3><div className="flex gap-2"><input aria-label="Buscar episodio" className={field} placeholder="Buscar título" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filtrar por estado" className={field} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos</option>{Object.entries(statusLabel).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></div></div>
        {preview&&<div className="rounded-xl bg-indigo-50 p-3"><div className="flex justify-between gap-2 text-sm font-bold"><span>{preview.title}</span><button type="button" onClick={()=>setPreview(null)}>Cerrar</button></div><audio key={preview.url} controls preload="metadata" src={preview.url} className="mt-2 w-full"/></div>}
        {retryEpisode&&<div className="rounded-xl border border-indigo-200 p-3 text-sm"><p>Selecciona de nuevo el archivo original de <strong>{retryEpisode.title}</strong>. Se limpiará y verificará antes de la subida.</p><input ref={retryPicker} type="file" accept=".m4a,.mp3" disabled={busy} onChange={e=>void uploadRetry(e.target.files?.[0]??null)}/><button type="button" onClick={()=>setRetryEpisode(null)} className={action}>Cancelar</button></div>}
        {!shown.length&&<p className="py-5 text-sm text-slate-500">No hay episodios para esta selección.</p>}
        {shown.map(ep=><article key={ep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div className="min-w-0 flex-1"><p className="text-xs font-bold text-slate-500">{ep.study_audio_topic_links.map(l=>topicMap.get(l.topic_id)?.topic_number??'?').join(', ')} · Episodio {ep.episode_number} · v{ep.version} · {audioTime(ep.duration_seconds)} · {(ep.size_bytes/1e6).toFixed(1)} MB</p><h4 className="font-bold">{ep.title}</h4><p className={'text-xs font-bold '+(ep.status==='published'?'text-emerald-700':'text-slate-500')}>{statusLabel[ep.status]}</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={action} onClick={()=>void listen(ep)}>Escuchar</button>{ep.status==='draft'&&<button type="button" disabled={busy} className={action} onClick={()=>setRetryEpisode(ep)}>Subir archivo</button>}{ep.status!=='published'&&<button type="button" disabled={busy} className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={()=>void changeStatus(ep,'published')}>Publicar</button>}{ep.status!=='retired'&&<button type="button" disabled={busy} className={action} onClick={()=>void changeStatus(ep,'retired')}>Retirar</button>}</div></article>)}
      </section>
    </>}
  </div>;
}
