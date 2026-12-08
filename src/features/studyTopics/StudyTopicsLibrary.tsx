import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import StudyReaderPending from './StudyReaderPending';
import AppErrorBoundary from '../../components/app/AppErrorBoundary';
import type {GoldReaderContext} from '../../lib/goldJourneyApi';
import { createPortal } from 'react-dom';
import { AudioTopicButton } from '../audio/AudioProvider';
import { ArrowDown, Check, LayoutGrid, List, Loader2, RotateCcw, Search } from 'lucide-react';
import TopicIcon from '../../components/TopicIcon';
import './studyEditorial.css';
import type { ReaderLocation } from './StudyTopicReader';
import type { ManualPracticeSelection } from './manualPracticeBridge';
import { isC1TopicCurriculum } from '../../lib/c1TopicPractice';
import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { useViewMemoryState, useViewScroll } from '../authenticatedShell/viewContinuity';

const StudyTopicReader = lazy(() => import('./StudyTopicReader'));
import { listStudyProgress, listStudyTopics } from './studyTopicsApi';
import { docState, topicState, readingProgressTone, type TopicState } from './progress';
import { formatStudyHash, parseStudyHash } from './route';
import {
  DOCUMENT_KIND_LABEL,
  formatMinutes,
  readingMinutes,
  type StudyProgress,
  type StudyTopicSummary,
  type StudyDocumentSummary,
} from './types';

interface Props {
  curriculum: string;
  userId: string;
  /** Optional workspace slot; omitted only for standalone reader hosts. */
  readerHost?: HTMLElement | null;
  onReaderActiveChange?: (active: boolean) => void;
  onPracticeTopic?: (topic: StudyTopicSummary, section?:ManualPracticeSelection) => void | Promise<void>;
  onReturnToResults?: () => void;
  goldContinuation?: (manual:GoldReaderContext)=>ReactNode;
}

const LAST_KEY = 'quantia.studyReader.last.v1';
const REVIEW_AFTER_DAYS = 7;

type Filter = 'todos' | 'curso' | 'pendientes' | 'estudiados';
type CatalogLayout = 'list' | 'grid';
const FILTERS: Array<[Filter, string]> = [
  ['todos', 'Todos'],
  ['curso', 'En curso'],
  ['pendientes', 'Sin empezar'],
  ['estudiados', 'Estudiados'],
];

const readLast = (userId: string): ReaderLocation | null => {
  try {
    const raw = window.localStorage.getItem(`${LAST_KEY}:${userId}`);
    return raw ? (JSON.parse(raw) as ReaderLocation) : null;
  } catch {
    return null;
  }
};


const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const daysSince = (iso: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : 0);

export default function StudyTopicsLibrary({ curriculum, userId, readerHost, onReaderActiveChange, onPracticeTopic, onReturnToResults, goldContinuation }: Props) {
  const compact = isC1TopicCurriculum(curriculum);
  const [topics, setTopics] = useState<StudyTopicSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const layoutKey = 'kuantia.catalog-layout.v1:' + userId + ':' + curriculum;
  const [layout, setLayout] = useState<CatalogLayout>(() => {
    try { return window.localStorage.getItem(layoutKey) === 'grid' ? 'grid' : 'list'; }
    catch { return 'list'; }
  });
  const chooseLayout = (next: CatalogLayout) => {
    setLayout(next);
    try { window.localStorage.setItem(layoutKey, next); } catch { /* preference is optional */ }
  };
  const [query, setQuery] = useViewMemoryState('catalog:query', '');
  const [filter, setFilter] = useViewMemoryState<Filter>('catalog:filter', 'todos');
  const [expandedTopic, setExpandedTopic] = useViewMemoryState<string|null>('catalog:expanded', null);
  const [progressReady, setProgressReady] = useState(false);
  const [progressUnavailable, setProgressUnavailable] = useState(false);
  const [location, setLocation] = useState<ReaderLocation | null>(null);
  const [routeHash, setRouteHash] = useState(() => window.location.hash);
  const [last, setLast] = useState<ReaderLocation | null>(() => readLast(userId));
  const catalogScroll = useRef<number|null>(null);
  const catalogTrigger = useRef<HTMLElement|null>(null);
  const embedded = readerHost !== undefined;
  const portalTarget = embedded ? readerHost : window.document.body;
  const practiceLock = useRef(false);
  const [practicePending, setPracticePending] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const practice = async (topic: StudyTopicSummary, section?:ManualPracticeSelection) => {
    if (!onPracticeTopic || practiceLock.current) return;
    practiceLock.current = true; setPracticePending(true); setPracticeError(null);
    try { await onPracticeTopic(topic,section); }
    catch (error) { setPracticeError(error instanceof Error ? error.message : 'No se ha podido preparar el test del tema.'); }
    finally { practiceLock.current = false; setPracticePending(false); }
  };

  const load = useCallback(() => {
    setError(null);
    listStudyTopics(curriculum)
      .then(setTopics)
      .catch((e: Error) => setError(e.message));
  }, [curriculum]);

  useEffect(load, [load]);

  const refreshProgress = useCallback(() => {
    listStudyProgress()
      .then((rows) => {
        const map: Record<string, StudyProgress> = {};
        rows.forEach((row) => (map[row.documentId] = row));
        setProgress(map);
        setProgressUnavailable(false);
      })
      .catch(() => setProgressUnavailable(true))
      .finally(() => setProgressReady(true));
  }, []);
  useEffect(refreshProgress, [refreshProgress]);

  const remember = (next: ReaderLocation) => {
    const { code, kind } = next;
    setLast({ code, kind, anchor: null });
    try {
      window.localStorage.setItem(`${LAST_KEY}:${userId}`, JSON.stringify({ code, kind, anchor: null }));
    } catch {
      /* ignore */
    }
  };

  const hashFor = useCallback(
    (loc: ReaderLocation) => {
      const topic = topics?.find((t) => t.code === loc.code);
      return topic
        ? formatStudyHash({
            topicNumber: topic.topicNumber,
            kind: loc.kind,
            anchor: loc.anchor,
            annotationId: loc.annotationId ?? null,
          })
        : null;
    },
    [topics],
  );

  const captureCatalog = (next?: ReaderLocation) => {
    if (!embedded || catalogScroll.current !== null || !catalogRef.current) return;
    const container = catalogRef.current.closest<HTMLElement>('[data-app-scroll-container]');
    if (container) catalogScroll.current = container.scrollTop;
    const focused = window.document.activeElement;
    if (focused instanceof HTMLElement && catalogRef.current.contains(focused)) catalogTrigger.current = focused;
    else if (next) {
      // Touch Safari does not focus a button when it is tapped.
      const number = topics?.find(topic => topic.code === next.code)?.topicNumber;
      catalogTrigger.current = catalogRef.current.querySelector<HTMLElement>(`[data-testid="study-topic-material-${number}-${next.kind}"]`);
    }
  };

  /** Abre (o cambia de documento dentro del lector) y lo refleja en la dirección. */
  const open = (next: ReaderLocation) => {
    if (!location) captureCatalog(next);
    setPracticeError(null);
    const hash = hashFor(next);
    if (hash) {
      const url = `${window.location.pathname}${window.location.search}${hash}`;
      if (location) window.history.replaceState(window.history.state, '', url);
      else {
        const state = window.history.state;
        const nextState = { ...state, quantiaStudyReader: 'open' };
        // Reuse our explicitly closed entry so repeated visits do not leave
        // a stack of identical catalogue entries behind the learner.
        if (state?.quantiaStudyReader === 'closed') window.history.replaceState(nextState, '', url);
        else window.history.pushState(nextState, '', url);
      }
    }
    setLocation(next);
    setRouteHash(window.location.hash);
    remember(next);
  };

  const close = () => {
    setPracticeError(null);
    // The internal close is a local navigation, including in standalone PWAs.
    // Never wait for popstate (or risk leaving the app on a direct link).
    const state = window.history.state;
    const nextState = state?.quantiaStudyReader === 'open' ? { ...state, quantiaStudyReader: 'closed' } : state;
    window.history.replaceState(nextState, '', `${window.location.pathname}${window.location.search}`);
    setRouteHash('');
    setLocation(null);
    refreshProgress();
  };

  // La dirección manda: al cargar con #temario/…, con Atrás/Adelante o desde «Mis notas».
  useLayoutEffect(() => {
    if (!topics) return;
    const sync = () => {
      setRouteHash(window.location.hash);
      const route = parseStudyHash(window.location.hash);
      const topic = route ? topics.find((t) => t.topicNumber === route.topicNumber) : null;
      if (route && topic && topic.documents.length > 0) {
        captureCatalog();
        const kind = topic.documents.some((d) => d.kind === route.kind) ? route.kind : topic.documents[0].kind;
        const next = { code: topic.code, kind, anchor: route.anchor, annotationId: route.annotationId };
        setLocation(next);
        remember(next);
      } else {
        if (route) {
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
          setRouteHash('');
        }
        setLocation((current) => {
          if (current) refreshProgress();
          return null;
        });
      }
    };
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, [topics]);

  const states = useMemo(() => {
    const map: Record<string, TopicState> = {};
    (topics ?? []).forEach((t) => (map[t.id] = topicState(t, progress)));
    return map;
  }, [topics, progress]);

  const counts = useMemo(() => {
    const list = topics ?? [];
    return {
      todos: list.length,
      curso: list.filter((t) => states[t.id]?.started && !states[t.id]?.done).length,
      pendientes: list.filter((t) => !states[t.id]?.started).length,
      estudiados: list.filter((t) => states[t.id]?.done).length,
    } satisfies Record<Filter, number>;
  }, [topics, states]);

  const effectiveFilter: Filter = progressUnavailable ? 'todos' : filter;
  const filtered = useMemo(() => {
    if (!topics) return [];
    const q = normalize(query.trim());
    return topics.filter((t) => {
      const st = states[t.id];
      if (effectiveFilter === 'curso' && !(st?.started && !st.done)) return false;
      if (effectiveFilter === 'pendientes' && st?.started) return false;
      if (effectiveFilter === 'estudiados' && !st?.done) return false;
      if (!q) return true;
      const displayTitle = shortStudyTopicTitle(curriculum, t.topicNumber, t.title);
      return [t.title, displayTitle].some(title => normalize(`tema ${t.topicNumber} ${title}`).includes(q));
    });
  }, [topics, query, effectiveFilter, states, curriculum]);

  const catalogReady = Boolean(topics && !error && progressReady && !location && !parseStudyHash(routeHash));
  const catalogRef = useViewScroll('study-topics', catalogReady);
  const activeTopic = location ? (topics?.find((t) => t.code === location.code) ?? null) : null;
  const readerActive = Boolean(activeTopic && location && portalTarget && !error);
  // Layout state follows the React surface, never the portal's DOM emptiness.
  useLayoutEffect(() => {
    onReaderActiveChange?.(readerActive);
    return () => onReaderActiveChange?.(false);
  }, [readerActive, onReaderActiveChange]);
  useLayoutEffect(() => {
    if (!catalogReady || !embedded || catalogScroll.current === null) return;
    const container = catalogRef.current?.closest<HTMLElement>('[data-app-scroll-container]');
    // The parent first reveals the workspace. Restore after that commit so
    // display:none cannot clamp its scroll position or swallow focus.
    const frame = requestAnimationFrame(() => {
      if (container && catalogScroll.current !== null) container.scrollTop = catalogScroll.current;
      catalogScroll.current = null;
      const trigger = catalogTrigger.current;
      catalogTrigger.current = null;
      if (trigger?.isConnected && window.document.activeElement === window.document.body) trigger.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  }, [catalogReady, embedded, catalogRef]);

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        No se ha podido cargar el temario. {error}
        <button type="button" onClick={load} className="ml-2 font-bold underline">
          Reintentar
        </button>
      </div>
    );
  }

  if (!topics || (!progressReady && !parseStudyHash(routeHash))) {
    if(parseStudyHash(routeHash))return <div className="relative min-h-40"><StudyReaderPending embedded onClose={close}/></div>;
    return (
      <div role="status" className="q-panel q-card-pad space-y-3 min-h-40 text-sm text-slate-600">
        <div className="flex items-center gap-2"><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Cargando temario…</div>
        <div aria-hidden="true" className="q-skeleton-line w-2/3"/><div aria-hidden="true" className="q-skeleton-line w-1/2"/>
      </div>
    );
  }

  if (topics.length === 0) {
    return (
      <div className="q-panel q-card-pad text-sm text-slate-600" data-qt-ready-view="study-topics">
        Todavía no hay temas publicados para esta oposición.
      </div>
    );
  }

  // «Seguir»: lo último abierto en este dispositivo; si no hay, el tema con actividad más reciente sin terminar.
  const recent = [...topics]
    .filter((t) => states[t.id]?.lastActivity && !states[t.id]?.done)
    .sort((a, b) => (states[b.id]?.lastActivity ?? '').localeCompare(states[a.id]?.lastActivity ?? ''))[0];
  const resumeAt: ReaderLocation | null =
    last ??
    (recent
      ? {
          code: recent.code,
          kind: recent.documents.find((d) => progress[d.id] && !docState(progress[d.id], d.current?.id).done)?.kind ?? recent.documents[0].kind,
          anchor: null,
        }
      : null);
  const lastTopic = resumeAt ? (topics.find((t) => t.code === resumeAt.code) ?? null) : null;
  const firstPending = topics.find((t) => !states[t.id]?.started) ?? topics[0];
  const totalWords = topics.reduce((sum, t) => sum + (states[t.id]?.totalWords ?? 0), 0);
  const readWords = topics.reduce((sum, t) => sum + (states[t.id]?.totalWords ?? 0) - (states[t.id]?.remainingWords ?? 0), 0);
  const overall = totalWords ? readWords / totalWords : 0;
  // Para repasar: temas estudiados hace más de una semana, los más antiguos primero.
  const toReview = topics
    .filter((t) => states[t.id]?.done && daysSince(states[t.id]?.completedAt ?? null) >= REVIEW_AFTER_DAYS)
    .sort((a, b) => (states[a.id]?.completedAt ?? '').localeCompare(states[b.id]?.completedAt ?? ''))
    .slice(0, 3);

  const nextTopic = lastTopic && resumeAt ? lastTopic : firstPending;
  const nextDocumentKind = lastTopic && resumeAt ? resumeAt.kind : firstPending.documents[0].kind;
  const nextLocation = lastTopic && resumeAt ? { ...resumeAt, anchor: null } : { code: firstPending.code, kind: nextDocumentKind, anchor: null };
  const studyPercent = Math.round(overall * 100);

  return (
    <div ref={catalogRef} data-qt-ready-view={catalogReady ? 'study-topics' : undefined} className="q-study-library q-original-catalog">
      {progressUnavailable && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No se ha podido comprobar el progreso de lectura. Puedes consultar los materiales. <button type="button" className="font-semibold underline" onClick={refreshProgress}>Reintentar</button></p>}
      <div className="q-catalog-tools">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Buscar tema</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"/>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por número o título" className="q-control w-full py-2 pl-9 pr-3 text-base sm:text-sm"/>
        </label>
        <div className="q-catalog-filters" role="group" aria-label="Filtrar temas">
          {FILTERS.map(([id,label]) => <button key={id} type="button" aria-pressed={effectiveFilter === id}
            disabled={progressUnavailable && id !== 'todos'} onClick={() => setFilter(id)}
            className="q-choice q-catalog-filter px-2.5 text-xs font-semibold">{label}</button>)}
        </div>
        <div className="q-catalog-layout-toggle" role="group" aria-label="Vista del temario">
          <button type="button" className="q-catalog-layout-option" aria-pressed={layout === 'list'} aria-label="Vista de lista" title="Lista" onClick={() => chooseLayout('list')}><List size={17} aria-hidden="true"/><span>Lista</span></button>
          <button type="button" className="q-catalog-layout-option" aria-pressed={layout === 'grid'} aria-label="Vista de tarjetas" title="Tarjetas" onClick={() => chooseLayout('grid')}><LayoutGrid size={17} aria-hidden="true"/><span>Tarjetas</span></button>
        </div>
      </div>
      <div className="q-catalog-summary">
        <p aria-live="polite" className="text-xs text-slate-600"><strong className="font-semibold text-slate-800">{filtered.length} / {topics.length} temas</strong>
          {!progressUnavailable && <> · {counts.estudiados} estudiados · {studyPercent}% leído</>}</p>
        <button type="button" className="q-button q-button--secondary px-3 py-1.5 text-xs" onClick={() => open(nextLocation)}>
          {lastTopic && resumeAt ? 'Continuar estudiando' : 'Empezar a estudiar'} · Tema {nextTopic.topicNumber}
        </button>
      </div>
      {!progressUnavailable && toReview.length > 0 && <details className="q-catalog-review">
        <summary className="cursor-pointer text-xs font-semibold text-slate-600"><RotateCcw size={14} className="mr-1 inline" aria-hidden="true"/>Para repasar ({toReview.length})</summary>
        <div className="mt-2 flex flex-wrap gap-2">{toReview.map(topic => <button key={topic.id} type="button" className="q-button q-button--secondary px-3 text-xs" onClick={() => open({code:topic.code,kind:topic.documents.find(doc=>doc.kind==='repaso')?.kind??topic.documents[0].kind,anchor:null})}>Tema {topic.topicNumber} · {shortStudyTopicTitle(curriculum,topic.topicNumber,topic.title)}</button>)}</div>
      </details>}
      {practiceError && !location && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{practiceError}</p>}
      <ul className={'q-catalog-list'+(layout==='grid'?' q-catalog-list--grid':'')} data-layout={layout} aria-label="Temas y recursos">
        {filtered.map(topic => {
          const st = states[topic.id];
          const pct = st?.done ? 100 : Math.round((st?.read ?? 0)*100);
          const title = compact ? shortStudyTopicTitle(curriculum,topic.topicNumber,topic.title) : topic.title;
          const primary = topic.documents.find(doc=>doc.kind==='manual') ?? topic.documents[0];
          const resumeKind = last?.code===topic.code ? last.kind : topic.documents.find(doc=>!docState(progress[doc.id],doc.current?.id).done)?.kind;
          const primaryState = docState(progress[primary.id],primary.current?.id);
          const openMaterial = (kind:StudyDocumentSummary['kind']) => open({code:topic.code,kind,anchor:null});
          const updated = (doc:StudyDocumentSummary) => {
            const prior=progress[doc.id];
            return Boolean(prior && doc.current && prior.versionId!==doc.current.id && (prior.progress>0||prior.completedAt));
          };
          const primaryLabel = !progressUnavailable && primaryState.read>0&&!primaryState.done ? 'Continuar' : 'Estudiar';
          return <li key={topic.id} data-testid={`study-topic-card-${topic.topicNumber}`} data-reading-tone={readingProgressTone(progressUnavailable ? null : pct)} className="q-catalog-item">
            <div className="q-catalog-row">
              <div className="q-catalog-copy">
                <TopicIcon title={title}/>
                <div className="min-w-0">
                  <h2 className="q-catalog-title">{title}</h2>
                  <p className="q-catalog-meta">Tema {String(topic.topicNumber).padStart(2,'0')}{(primary.current?.wordCount??0)>0 ? ' · '+formatMinutes(readingMinutes(primary.current!.wordCount))+' de lectura' : ''}{updated(primary)?' · Actualizado':''}</p>
                </div>
              </div>
              <div className="q-catalog-progress" aria-label={progressUnavailable ? 'Progreso de lectura no disponible' : `Tema ${topic.topicNumber}: ${pct}% leído`}>
                {progressUnavailable ? <span className="q-catalog-meta">Sin datos</span> : <>
                  <div className="q-catalog-track" role="progressbar" aria-label={`Lectura del tema ${topic.topicNumber}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{width:pct+'%'}}/></div>
                  <span className="q-catalog-percent">{pct}% <span className="q-catalog-metric">leído</span></span>
                </>}
              </div>
              <button type="button" data-testid={`study-topic-material-${topic.topicNumber}-${primary.kind}`}
                onClick={()=>openMaterial(primary.kind)} aria-label={`${primaryLabel} Tema ${topic.topicNumber}: ${title}`}
                className="q-button q-button--secondary q-catalog-action px-3 text-xs">{primaryLabel}</button>
              <button type="button" className="q-button q-button--secondary q-catalog-extra" aria-expanded={expandedTopic===topic.id} aria-controls={expandedTopic===topic.id?'materials-'+topic.id:undefined} aria-label={`Más materiales del Tema ${topic.topicNumber}`} onClick={()=>setExpandedTopic(current=>current===topic.id?null:topic.id)}><ArrowDown size={16} aria-hidden="true"/></button>
            </div>
            {expandedTopic===topic.id && <div id={'materials-'+topic.id} className="q-catalog-resources">
                  {resumeKind && resumeKind!==primary.kind && topic.documents.some(doc=>doc.kind===resumeKind) && <button type="button" className="q-button q-button--secondary px-3 text-xs" onClick={()=>openMaterial(resumeKind)}>Retomar {DOCUMENT_KIND_LABEL[resumeKind]}</button>}
                  {topic.documents.filter(doc=>doc.id!==primary.id).map(doc=><button key={doc.id} type="button" data-testid={`study-topic-material-${topic.topicNumber}-${doc.kind}`} onClick={()=>openMaterial(doc.kind)}
                    aria-label={`${doc.kind==='repaso'?'Repasar':DOCUMENT_KIND_LABEL[doc.kind]} Tema ${topic.topicNumber}: ${title}`}
                    className="q-button q-button--secondary px-3 text-xs">{!progressUnavailable && docState(progress[doc.id],doc.current?.id).done && <Check size={14} aria-hidden="true"/>}{doc.kind==='repaso'?'Repasar':DOCUMENT_KIND_LABEL[doc.kind]}{updated(doc)&&' · Actualizado'}</button>)}
                  {onPracticeTopic && <button type="button" data-testid={`study-topic-practice-${topic.topicNumber}`} disabled={practicePending} onClick={()=>void practice(topic)} aria-label={`Practicar Tema ${topic.topicNumber}: ${title}`} className="q-button q-button--primary px-3 text-xs">Practicar</button>}
                  <AudioTopicButton topicId={topic.id}/>
                  {title!==topic.title && <p className="basis-full text-xs leading-relaxed text-slate-600"><strong>Enunciado oficial:</strong> {topic.title}</p>}
                  {!progressUnavailable && st?.done && <p className="basis-full text-xs text-emerald-700">Todos los materiales marcados como estudiados.</p>}
                </div>}
          </li>;
        })}
        {filtered.length===0 && <li className="q-catalog-empty p-5 text-sm text-slate-600">{query?`Ningún tema coincide con «${query}».`:'No hay temas en este filtro.'}</li>}
      </ul>

      {activeTopic && location && portalTarget
        ? createPortal(
            <AppErrorBoundary key={`${activeTopic.code}:${location.kind}`} onBack={onReturnToResults ?? close}>
            <Suspense fallback={<StudyReaderPending embedded={embedded} onClose={onReturnToResults ?? close} closeLabel={onReturnToResults ? 'Volver a resultados' : undefined}/>}>
              <StudyTopicReader
                key={`${activeTopic.code}:${location.kind}`}
                curriculum={curriculum}
                embedded={embedded}
                topic={activeTopic}
                topics={topics}
                kind={location.kind}
                anchor={location.anchor}
                annotationId={location.annotationId ?? null}
                find={location.find ?? null}
                userId={userId}
                onNavigate={open}
                onClose={onReturnToResults ?? close}
                closeLabel={onReturnToResults ? 'Volver a resultados' : undefined}
                onPracticeTopic={onPracticeTopic ? (targetTopic) => void practice(targetTopic) : undefined}
                onPracticeSection={onPracticeTopic && isC1TopicCurriculum(curriculum) ? (targetTopic,section)=>void practice(targetTopic,section):undefined}
                practicePending={practicePending}
                practiceError={practiceError}
                goldContinuation={goldContinuation}
              />
            </Suspense>
            </AppErrorBoundary>,
            portalTarget,
          )
        : null}
    </div>
  );
}
