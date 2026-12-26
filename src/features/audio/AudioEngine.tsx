import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Headphones, Play, Pause, SkipBack, SkipForward, X, RotateCcw, RotateCw, ListMusic, Loader2, Search, ChevronRight, ArrowLeft } from 'lucide-react';
import { audioTime, boundPosition, mergeAudioProgress, resumePosition, type AudioProgress, type Episode } from './audioModel';
import type * as AudioApi from './audioApi';
import { groupAudioTopics, filterAudioTopics, latestUnfinishedAudio, audioPage, type ListenFilter } from './audioLibraryModel';
import TopicIcon from '../../components/TopicIcon';
import './audio.css';

type PlayerContext = {
  episodes: Episode[];
  active: Episode | null;
  openLibrary: (topicId?: string) => void;
  pageContent: ReactNode;
};
const Context = createContext<PlayerContext | null>(null);
const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
const keyFor = (uid: string, id: string) => 'kuantia.audio.v1:' + uid + ':' + id;
const getLocal = (uid: string, id: string): AudioProgress | undefined => {
  try {
    const raw = localStorage.getItem(keyFor(uid,id));
    if (!raw) return undefined;
    const value = JSON.parse(raw) as AudioProgress;
    return value.episode_id === id && Number.isFinite(value.position_seconds) && typeof value.updated_at === 'string' ? value : undefined;
  } catch { return undefined; }
};

export function AudioEngine({ api, suspended=false, onPractice, children, userId, curriculum, catalogEnabled, showDock, mobileNav, pageActive = false }: {
  api:typeof AudioApi; suspended?:boolean; onPractice?:(topic:number)=>void;
  children: ReactNode; userId: string; curriculum: string; catalogEnabled: boolean; showDock: boolean; mobileNav: boolean; pageActive?: boolean;
}) {
  const { getAudioUrl,listAudioEpisodes,listAudioProgress,saveAudioProgress }=api;
  const audio = useRef<HTMLAudioElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const episodeRef = useRef<Episode | null>(null);
  const request = useRef(0);
  const progressRef = useRef<Record<string, AudioProgress>>({});
  const ready = useRef(false);
  const resumeAt = useRef(0);
  const expiresAt = useRef(0);
  const lastSave = useRef(0);
  const lastLocal = useRef(0);
  const rateRef = useRef(1);
  const pendingWrites = useRef(new Map<string, AudioProgress>());
  const [episodes,setEpisodes] = useState<Episode[]>([]);
  const [progress,setProgress] = useState<Record<string,AudioProgress>>({});
  const [active,setActive] = useState<Episode | null>(null);
  const [playing,setPlaying] = useState(false);
  const [loading,setLoading] = useState(false);
  const [catalogLoading,setCatalogLoading] = useState(false);
  const [catalogError,setCatalogError] = useState(false);
  const [error,setError] = useState('');
  const [syncError,setSyncError] = useState(false);
  const [position,setPosition] = useState(0);
  const [duration,setDuration] = useState(0);
  const [rate,setRate] = useState(1);
  const [libraryOpen,setLibraryOpen] = useState(false);
  const [filter,setFilter] = useState<string | null>(null);
  const [search,setSearch] = useState('');
  const [listenFilter,setListenFilter] = useState<ListenFilter>('all');
  const [topicPage,setTopicPage] = useState(1);
  const [episodePage,setEpisodePage] = useState(1);
  const [autoplay,setAutoplay] = useState(true);
  const [reload,setReload] = useState(0);
  useEffect(() => { if (pageActive) { setFilter(null); setSearch(''); setListenFilter('all'); setTopicPage(1); setEpisodePage(1); setLibraryOpen(false); } },[pageActive]);

  const flush = useCallback((p: AudioProgress) => {
    pendingWrites.current.set(p.episode_id,p);
    void saveAudioProgress(userId,p).then(() => {
      if (pendingWrites.current.get(p.episode_id)?.updated_at === p.updated_at) pendingWrites.current.delete(p.episode_id);
      setSyncError(pendingWrites.current.size > 0);
    }).catch(() => setSyncError(true));
  },[userId,saveAudioProgress]);

  const record = useCallback((remote: boolean, completed?: boolean) => {
    const element = audio.current;
    const ep = episodeRef.current;
    if (!element || !ep || !ready.current) return;
    const previous = progressRef.current[ep.id];
    const value: AudioProgress = {
      episode_id: ep.id,
      position_seconds: Math.floor(boundPosition(element.currentTime, element.duration || ep.duration_seconds)),
      completed: completed ?? previous?.completed ?? false,
      updated_at: new Date().toISOString(),
    };
    progressRef.current = {...progressRef.current,[ep.id]:value};
    try { localStorage.setItem(keyFor(userId,ep.id),JSON.stringify(value)); } catch { /* remote remains available */ }
    if (remote) {
      lastSave.current = Date.now();
      setProgress(progressRef.current);
      flush(value);
    }
  },[userId,flush]);

  const stop = useCallback(() => {
    request.current += 1;
    record(true);
    ready.current = false;
    episodeRef.current = null;
    expiresAt.current = 0;
    if (audio.current?.getAttribute('src')) {
      audio.current.pause();
      audio.current.removeAttribute('src');
      audio.current.load();
    }
    setActive(null);setPlaying(false);setLoading(false);setPosition(0);setError('');
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  },[record]);

  useEffect(() => {
    stop();
    setEpisodes([]);setLibraryOpen(false);setCatalogError(false);setFilter(null);setSearch('');setListenFilter('all');setTopicPage(1);setEpisodePage(1);
  },[curriculum,stop]);

  useEffect(() => {
    if (!catalogEnabled && !libraryOpen) return;
    let cancelled=false;
    setCatalogLoading(true);
    setCatalogError(false);
    void Promise.all([listAudioEpisodes(curriculum), listAudioProgress(userId).catch(() => [])]).then(([catalog,remote]) => {
      if(cancelled)return;
      const map = {...progressRef.current};
      const remoteById=new Map(remote.map(p=>[p.episode_id,p]));
      for (const ep of catalog) {
        const p = mergeAudioProgress(mergeAudioProgress(map[ep.id],getLocal(userId,ep.id)),remoteById.get(ep.id));
        if(p)map[ep.id]=p;
      }
      progressRef.current=map;setProgress(map);setEpisodes(catalog);
    }).catch(() => { if(!cancelled)setCatalogError(true); }).finally(() => { if(!cancelled)setCatalogLoading(false); });
    return () => {cancelled=true;};
  },[catalogEnabled,libraryOpen,curriculum,userId,reload,listAudioEpisodes,listAudioProgress]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if(libraryOpen && !el.open)el.showModal();
    else if(!libraryOpen && el.open)el.close();
  },[libraryOpen]);

  useEffect(() => {
    const save = () => record(true);
    const visibility = () => { if(document.hidden)save(); };
    const online = () => { pendingWrites.current.forEach(p=>flush(p)); };
    window.addEventListener('pagehide',save);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('online',online);
    return () => {
      window.removeEventListener('pagehide',save);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('online',online);
      request.current += 1;
      save();
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata=null;
        for (const action of ['play','pause','seekbackward','seekforward','previoustrack','nexttrack'] as const) {
          try {navigator.mediaSession.setActionHandler(action,null);} catch { /* unsupported */ }
        }
      }
    };
  },[record,flush]);

  useEffect(()=>{
    if(suspended){stop();setLibraryOpen(false);}
  },[suspended,stop]);

  async function start(ep: Episode, from?: number) {
    if(suspended)return;
    const el=audio.current;
    if(!el)return;
    const ticket=++request.current;
    record(true);
    ready.current=false;
    el.pause();
    episodeRef.current=ep;
    resumeAt.current=from ?? resumePosition(progressRef.current[ep.id],ep.duration_seconds);
    setActive(ep);setPosition(resumeAt.current);setDuration(ep.duration_seconds);
    setPlaying(false);setError('');setLoading(true);
    try {
      const url=await getAudioUrl(ep.object_path);
      if(ticket!==request.current)return;
      expiresAt.current=Date.now()+55*60*1000;
      el.src=url;
      el.playbackRate=rateRef.current;
      await el.play();
      if(ticket===request.current)setLoading(false);
    } catch {
      if(ticket===request.current){
        setLoading(false);
        setError('No se pudo iniciar el audio. Pulsa Reintentar para continuar.');
      }
    }
  }

  const queue = active ? episodes.filter(e=>e.topicId===active.topicId) : [];
  const index = queue.findIndex(e=>e.id===active?.id);
  const neighbor = (offset: number) => {
    const next=queue[index+offset];
    if(next)void start(next);
  };
  const seek = (value: number) => {
    const el=audio.current;
    if(!el || !ready.current)return;
    el.currentTime=boundPosition(value,el.duration || duration);
    setPosition(el.currentTime);
    record(true,false);
  };
  const toggle = () => {
    if(suspended)return;
    const el=audio.current;
    const ep=episodeRef.current;
    if(!el||!ep)return;
    if(!el.paused){el.pause();return;}
    if(!ready.current || Date.now()>expiresAt.current || error){
      void start(ep,ready.current ? el.currentTime : resumeAt.current);
      return;
    }
    void el.play().catch(()=>setError('No se pudo reanudar la reproducción. Inténtalo otra vez.'));
  };
  const skip = (seconds:number) => seek((audio.current?.currentTime ?? position)+seconds);
  const changeRate = (value: number) => {
    rateRef.current=value;setRate(value);
    if(audio.current)audio.current.playbackRate=value;
  };

  useEffect(() => {
    if(!active || !('mediaSession' in navigator))return;
    if(typeof MediaMetadata !== 'undefined') navigator.mediaSession.metadata=new MediaMetadata({title:active.title,artist:'Kuantia Audio',album:'Tema '+active.topicNumber});
    const handlers: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
      play:()=>{if(audio.current?.paused)toggle();},
      pause:()=>audio.current?.pause(),
      seekbackward:()=>skip(-15),seekforward:()=>skip(15),
      previoustrack:()=>neighbor(-1),nexttrack:()=>neighbor(1),
    };
    for(const action of Object.keys(handlers) as MediaSessionAction[]){
      try{navigator.mediaSession.setActionHandler(action,handlers[action] ?? null);}catch{/* unsupported */}
    }
    return () => { for(const action of Object.keys(handlers) as MediaSessionAction[]){try{navigator.mediaSession.setActionHandler(action,null);}catch{/* unsupported */}} };
  });

  function selectTopic(topicId:string|null) {setFilter(topicId);setEpisodePage(1);}
  function openLibrary(topicId?:string) {selectTopic(topicId??null);setSearch('');setListenFilter('all');setTopicPage(1);setLibraryOpen(true);}
  const topics=useMemo(()=>groupAudioTopics(episodes,progress,curriculum),[episodes,progress,curriculum]);
  const filteredTopics=useMemo(()=>filterAudioTopics(topics,search,listenFilter,progress),[topics,search,listenFilter,progress]);
  const recent=useMemo(()=>latestUnfinishedAudio(episodes,progress),[episodes,progress]);
  const chosen=filter?filteredTopics.find(t=>t.id===filter):undefined;
  const topicSlice=audioPage(filteredTopics,topicPage,12);
  const episodeSlice=audioPage(chosen?.matches??[],episodePage,12);
  const uniqueEpisodes=useMemo(()=>Array.from(new Map(episodes.map(e=>[e.id,e])).values()),[episodes]);
  const completedCount=uniqueEpisodes.filter(e=>progress[e.id]?.completed).length;
  const pagination=(current:number,total:number,changePage:(page:number)=>void,label:string)=>total>1?<nav aria-label={label} className="flex items-center justify-between gap-2 pt-2 text-sm"><button type="button" disabled={current<=1} onClick={()=>changePage(current-1)} className="rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-40">Anterior</button><span className="tabular-nums text-slate-500">{current} de {total}</span><button type="button" disabled={current>=total} onClick={()=>changePage(current+1)} className="rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-40">Siguiente</button></nav>:null;
  const control = (label:string,action:()=>void,Icon:typeof Play,disabled=false) =>
    <button type="button" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-indigo-50 disabled:opacity-30" aria-label={label} title={label} disabled={disabled} onClick={action}><Icon size={20} aria-hidden="true"/></button>;
  const transport = active ? (
    <div className="space-y-2">
      <input aria-label="Posición de reproducción" type="range" min={0} max={Math.max(1,duration)} step={1} value={Math.min(position,duration)} disabled={!ready.current || loading} onChange={e=>seek(Number(e.target.value))} className="w-full accent-indigo-600"/>
      <div className="flex justify-between text-xs tabular-nums text-slate-500"><span>{audioTime(position)}</span><span>{audioTime(duration)}</span></div>
      <div className="flex flex-wrap items-center justify-center gap-1">
        {control('Episodio anterior',()=>neighbor(-1),SkipBack,index<=0)}
        {control('Retroceder 15 segundos',()=>skip(-15),RotateCcw,!ready.current)}
        <button type="button" onClick={toggle} disabled={loading} className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60" aria-label={playing?'Pausar':'Reproducir'}>{loading?<Loader2 size={22} className="animate-spin"/>:playing?<Pause size={23}/>:<Play size={23}/>}</button>
        {control('Avanzar 15 segundos',()=>skip(15),RotateCw,!ready.current)}
        {control('Episodio siguiente',()=>neighbor(1),SkipForward,index<0||index>=queue.length-1)}
        <select aria-label="Velocidad de reproducción" value={rate} onChange={e=>changeRate(Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-bold">{RATES.map(r=><option key={r} value={r}>{r.toLocaleString('es')}×</option>)}</select>
      </div>
      {error&&<p role="alert" className="text-sm text-rose-700">{error} <button type="button" className="font-bold underline" onClick={()=>void start(active,position)}>Reintentar</button></p>}
      {syncError&&<p role="status" className="text-xs text-amber-700">Progreso guardado en este dispositivo; sincronización pendiente.</p>}
    </div>
  ):null;

  const practiceNumber=chosen?.number??active?.topicNumber??recent?.topicNumber;
  const libraryContent = (
      <div className="q-audio-library-content space-y-4 p-4 sm:p-5">
        {active&&<section aria-label="En reproducción" className="q-panel q-audio-listening p-4"><p className="text-xs font-black uppercase tracking-wide text-indigo-700">En reproducción · Tema {active.topicNumber}</p><h3 className="my-2 text-lg font-bold">{active.title}</h3>{transport}</section>}
        {!active&&recent&&<section aria-label="Continuar última escucha" className="q-panel q-audio-listening flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase text-indigo-700">Continuar escucha · Tema {recent.topicNumber}</p><h3 className="mt-1 font-bold">{recent.title}</h3><p className="text-xs text-slate-500">Desde {audioTime(progress[recent.id]?.position_seconds??0)} de {audioTime(recent.duration_seconds)}</p></div><button type="button" onClick={()=>void start(recent)} className="q-button q-button--primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"><Play size={16}/> Continuar</button></section>}
        {onPractice&&practiceNumber&&<div className="learn-transfer">
          <div><strong>¿Qué recuerdas del tema {practiceNumber}?</strong><p>Compruébalo con un test breve. Solo las respuestas cuentan para tu plan.</p></div>
          <button type="button" className="k3-secondary" onClick={()=>{setLibraryOpen(false);onPractice(practiceNumber);}}>Practicar tema {practiceNumber}</button>
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="q-resource-heading">{filter?'Episodios del tema':'Explorar por temas'}</h3>{filter&&<button type="button" className="inline-flex items-center gap-1 text-sm font-bold text-indigo-700" onClick={()=>selectTopic(null)}><ArrowLeft size={15}/> Todos los temas</button>}</div>
        <div className="q-audio-filters"><label className="q-control flex items-center gap-2 px-3 py-2.5 focus-within:ring-2 focus-within:ring-indigo-100"><Search size={17} className="shrink-0 text-slate-400" aria-hidden="true"/><input aria-label="Buscar temas o episodios" value={search} onChange={e=>{setSearch(e.target.value);setTopicPage(1);setEpisodePage(1);}} placeholder="Buscar por número, tema o episodio…" className="w-full min-w-0 bg-transparent text-sm outline-none"/>{search&&<button type="button" aria-label="Borrar búsqueda" onClick={()=>{setSearch('');setTopicPage(1);setEpisodePage(1);}}><X size={15}/></button>}</label>
        <div role="group" aria-label="Filtrar por progreso" className="q-catalog-filters">{([['all','Todos'],['started','En curso'],['unstarted','Sin empezar'],['completed','Escuchados']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={listenFilter===id} onClick={()=>{setListenFilter(id);setTopicPage(1);setEpisodePage(1);}} className="q-choice q-catalog-filter px-2.5 text-xs font-semibold">{label}</button>)}</div></div>
        {catalogLoading&&<p role="status" className="text-sm text-slate-500">Cargando audios…</p>}
        {catalogError&&<p role="alert" className="text-sm text-rose-700">No se pudo cargar el catálogo. <button type="button" className="font-bold underline" onClick={()=>setReload(n=>n+1)}>Reintentar</button></p>}
        {!catalogLoading&&!catalogError&&!filteredTopics.length&&<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{episodes.length?'No hay resultados con estos filtros.':'Todavía no hay episodios disponibles para esta oposición.'}</p>}
        {!filter&&filteredTopics.length>0&&<>
          <p className="text-xs font-semibold text-slate-500">{filteredTopics.length} temas disponibles</p>
          <div className="q-resource-grid">{topicSlice.items.map(topic=><button type="button" key={topic.id} onClick={()=>selectTopic(topic.id)} className="q-resource-card group flex items-start gap-3 text-left"><span className="q-audio-topic-icon"><TopicIcon title={topic.title}/><span className="q-resource-meta">Tema {String(topic.number).padStart(2,'0')}</span></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug text-slate-900">{topic.title}</span><span className="mt-1 block text-xs text-slate-500">{topic.episodes.length} audios · {Math.ceil(topic.totalSeconds/60)} min · {topic.completed}/{topic.episodes.length} escuchados</span><span className="mt-3 flex items-center gap-2"><progress className="q-progress" value={topic.percent} max={100} aria-label={'Escucha del tema '+topic.number}/><span className="q-resource-meta tabular-nums">{topic.percent}%</span></span></span><ChevronRight size={17} className="shrink-0 text-slate-400 group-hover:text-indigo-600" aria-hidden="true"/></button>)}</div>
          {pagination(topicSlice.page,topicSlice.pages,setTopicPage,'Páginas de temas')}
        </>}
        {filter&&chosen&&<section aria-label={'Tema '+chosen.number} className="space-y-3">
          <div className="rounded-xl bg-slate-50 p-3"><h4 className="font-bold text-slate-900">Tema {chosen.number} · {chosen.title}</h4>{chosen.title!==chosen.officialTitle&&<details className="mt-1 text-xs text-slate-500"><summary className="cursor-pointer">Enunciado oficial</summary><p className="mt-2 leading-relaxed">{chosen.officialTitle}</p></details>}<p className="mt-1 text-xs text-slate-500">{chosen.episodes.length} episodios · {Math.ceil(chosen.totalSeconds/60)} min · {chosen.completed} escuchados</p></div>
          <ul className="space-y-2">{episodeSlice.items.map(ep=>{
          const p=progress[ep.id];const current=active?.id===ep.id;const percent=p?.completed?100:Math.round((p?.position_seconds??0)/ep.duration_seconds*100);
          return <li key={ep.id+':'+ep.topicId} className={'rounded-2xl border p-3 '+(current?'border-indigo-300 bg-indigo-50/40':'border-slate-200')}>
            <button type="button" onClick={()=>current?toggle():void start(ep)} className="flex w-full items-center gap-3 text-left" aria-label={(current&&playing?'Pausar ':'Escuchar ')+ep.title}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">{current&&playing?<Pause size={20}/>:<Play size={20}/>}</span>
              <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-slate-500">Tema {ep.topicNumber} · Episodio {ep.episode_number} · {audioTime(ep.duration_seconds)}</span><span className="block text-sm font-bold">{ep.title}</span><span className="text-xs text-slate-500">{p?.completed?'Finalizado':percent>0?'Continuar en '+audioTime(p.position_seconds):'Sin empezar'}</span></span>
            </button>
            {percent>0&&<div className="mt-2 h-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{width:Math.min(100,percent)+'%'}}/></div>}
          </li>;
          })}</ul>
          {pagination(episodeSlice.page,episodeSlice.pages,setEpisodePage,'Páginas de episodios')}
        </section>}
        {filter&&!chosen&&!catalogLoading&&!catalogError&&<div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No hay episodios de este tema que coincidan. <button type="button" onClick={()=>{setSearch('');setListenFilter('all');setEpisodePage(1);}} className="font-bold text-indigo-700">Restablecer filtros</button></div>}
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600"><input type="checkbox" checked={autoplay} onChange={e=>setAutoplay(e.target.checked)} className="accent-indigo-600"/> Reproducir automáticamente el siguiente episodio</label>
        <p className="text-xs leading-relaxed text-slate-500">Material de apoyo generado mediante IA. La escucha no sustituye al estudio del temario ni acredita el dominio de la materia.</p>
      </div>
  );
  const pageContent = <section className="q-content-width q-audio-page space-y-4" aria-label="Biblioteca de audio"><div className="q-panel q-card-pad q-resource-intro"><div className="q-resource-identity"><span className="q-catalog-icon"><Headphones size={20} aria-hidden="true"/></span><div><h2 className="q-resource-heading">Tu biblioteca de audio</h2><p className="q-resource-description">Escucha y refuerza el temario a tu ritmo.</p><p className="q-resource-meta mt-2">{topics.length} temas · {uniqueEpisodes.length} episodios · {Math.round(uniqueEpisodes.reduce((sum,ep)=>sum+ep.duration_seconds,0)/60)} min</p></div></div><div className="q-resource-stat"><p className="q-stat-number">{completedCount}/{uniqueEpisodes.length}</p><p className="q-resource-meta">Episodios escuchados</p></div></div><div className="q-panel">{libraryContent}</div></section>;

  return <Context.Provider value={{episodes,active,openLibrary,pageContent}}>
    {children}
    <audio ref={audio} preload="metadata"
      onLoadedMetadata={()=>{const el=audio.current;if(!el||!episodeRef.current)return;ready.current=true;const d=Number.isFinite(el.duration)?el.duration:episodeRef.current.duration_seconds;setDuration(d);el.currentTime=boundPosition(resumeAt.current,d);setPosition(el.currentTime);}}
      onPlaying={()=>{if(suspended){audio.current?.pause();return;}setPlaying(true);setLoading(false);setError('');}}
      onWaiting={()=>{if(episodeRef.current&&!audio.current?.paused)setLoading(true);}}
      onPause={()=>{setPlaying(false);setLoading(false);record(true);}}
      onTimeUpdate={()=>{const el=audio.current;if(!el||!ready.current)return;setPosition(el.currentTime);const now=Date.now();if(now-lastSave.current>15000)record(true);else if(now-lastLocal.current>3000){lastLocal.current=now;record(false);}}}
      onSeeked={()=>record(true,false)}
      onEnded={()=>{record(true,true);setPlaying(false);setLoading(false);if(autoplay)neighbor(1);}}
      onError={()=>{if(episodeRef.current){setError('El audio no está disponible o el acceso ha caducado.');setPlaying(false);setLoading(false);}}}
    />
    {active && showDock && !pageActive && <aside data-audio-dock="true" aria-label="Reproductor de Kuantia Audio" className={'fixed inset-x-3 z-[45] mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-3 shadow-xl lg:bottom-4 lg:left-auto lg:right-5 lg:w-[420px] '+(mobileNav?'bottom-[calc(58px+env(safe-area-inset-bottom))]':'bottom-[calc(12px+env(safe-area-inset-bottom))]')}>
      <div className="flex items-center gap-2">
        <Headphones size={22} className="shrink-0 text-indigo-600" aria-hidden="true"/>
        <button type="button" onClick={()=>openLibrary(active.topicId)} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-bold uppercase tracking-wide text-indigo-700">Kuantia Audio · Tema {active.topicNumber}</span><span className="block truncate text-sm font-bold text-slate-900">{active.title}</span></button>
        {control(playing?'Pausar':'Reproducir',toggle,playing?Pause:Play,loading)}
        {control('Abrir cola',()=>openLibrary(active.topicId),ListMusic)}
        {control('Cerrar reproductor',stop,X)}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{width:Math.min(100,duration?position/duration*100:0)+'%'}}/></div>
      {error&&<button type="button" className="mt-1 text-xs font-bold text-rose-700" onClick={()=>void start(active,position)}>Reintentar reproducción</button>}
    </aside>}
    <dialog ref={dialog} onClose={()=>setLibraryOpen(false)} onCancel={e=>{e.preventDefault();setLibraryOpen(false);}} onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation();}} aria-labelledby="kuantia-audio-heading" className="kuantia-audio-dialog m-auto w-[min(94vw,680px)] max-h-[88svh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Headphones size={23}/></span><div><h2 id="kuantia-audio-heading" className="text-lg font-black">Kuantia Audio</h2><p className="text-xs text-slate-500">Escucha y refuerza el temario</p></div></div>
        {control('Cerrar biblioteca',()=>setLibraryOpen(false),X)}
      </div>
      {libraryOpen && !pageActive ? libraryContent : null}
    </dialog>
  </Context.Provider>;
}

export function useAudioNavigation() {
  return useContext(Context) !== null;
}

export function AudioLibraryPage() {
  const ctx=useContext(Context);
  return <>{ctx?.pageContent ?? null}</>;
}

export function AudioTopicButton({topicId,compact=false}:{topicId:string;compact?:boolean}){
  const ctx=useContext(Context);
  const count=ctx?.episodes.filter(ep=>ep.topicId===topicId).length??0;
  if(!ctx||(!count&&(!compact||!ctx.active)))return null;
  return <button type="button" onClick={()=>ctx.openLibrary(count?topicId:ctx.active?.topicId)} aria-label={count?'Escuchar audios del tema':'Abrir reproductor de audio'} title="Kuantia Audio" className={compact?'inline-flex h-10 shrink-0 flex-col items-center justify-center rounded-xl px-2 text-[color:var(--sr-accent)] hover:bg-[color:var(--sr-surface)]':'inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-black text-indigo-700 hover:bg-indigo-100'}><Headphones size={compact?16:13} aria-hidden="true"/><span className={compact?'text-[10px] font-bold':'text-xs'}>{compact?'Audio':count?'Audios · '+count:'Audio'}</span></button>;
}
