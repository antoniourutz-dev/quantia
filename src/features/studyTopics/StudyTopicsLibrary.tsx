import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import StudyReaderPending from './StudyReaderPending';
import type {GoldReaderContext} from '../../lib/goldJourneyApi';
import { createPortal } from 'react-dom';
import { AudioTopicButton } from '../audio/AudioProvider';
import { ArrowDown, ArrowUpRight, BookOpen, Check, ClipboardList, Clock3, Loader2, RotateCcw, Search } from 'lucide-react';
import './studyEditorial.css';
import type { ReaderLocation } from './StudyTopicReader';
import type { ManualPracticeSelection } from './manualPracticeBridge';
import { isC1TopicCurriculum } from '../../lib/c1TopicPractice';
import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { useViewMemoryState, useViewScroll } from '../authenticatedShell/viewContinuity';

const StudyTopicReader = lazy(() => import('./StudyTopicReader'));
import { listStudyProgress, listStudyTopics } from './studyTopicsApi';
import { docState, topicState, type TopicState } from './progress';
import { formatStudyHash, parseStudyHash } from './route';
import {
  DOCUMENT_KIND_LABEL,
  STUDY_WORDS_PER_MINUTE,
  formatMinutes,
  readingMinutes,
  type StudyProgress,
  type StudyTopicSummary,
  type StudyDocumentSummary,
} from './types';

interface Props {
  curriculum: string;
  userId: string;
  onPracticeTopic?: (topic: StudyTopicSummary, section?:ManualPracticeSelection) => void | Promise<void>;
  onReturnToResults?: () => void;
  goldContinuation?: (manual:GoldReaderContext)=>ReactNode;
}

const LAST_KEY = 'quantia.studyReader.last.v1';
const REVIEW_AFTER_DAYS = 7;

type Filter = 'todos' | 'curso' | 'pendientes' | 'estudiados';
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

export default function StudyTopicsLibrary({ curriculum, userId, onPracticeTopic, onReturnToResults, goldContinuation }: Props) {
  const compact = isC1TopicCurriculum(curriculum);
  const [topics, setTopics] = useState<StudyTopicSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const [query, setQuery] = useViewMemoryState('catalog:query', '');
  const [filter, setFilter] = useViewMemoryState<Filter>('catalog:filter', 'todos');
  const [progressReady, setProgressReady] = useState(false);
  const [progressUnavailable, setProgressUnavailable] = useState(false);
  const [location, setLocation] = useState<ReaderLocation | null>(null);
  const [last, setLast] = useState<ReaderLocation | null>(() => readLast(userId));
  /** Si abrimos el lector añadiendo una entrada al historial (Atrás debe cerrarlo). */
  const pushedRef = useRef(false);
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

  /** Abre (o cambia de documento dentro del lector) y lo refleja en la dirección. */
  const open = (next: ReaderLocation) => {
    setPracticeError(null);
    const hash = hashFor(next);
    if (hash) {
      const url = `${window.location.pathname}${window.location.search}${hash}`;
      if (location) window.history.replaceState(window.history.state, '', url);
      else {
        window.history.pushState({ quantiaReader: true }, '', url);
        pushedRef.current = true;
      }
    }
    setLocation(next);
    remember(next);
  };

  const close = () => {
    setPracticeError(null);
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back(); // popstate cierra el lector
      return;
    }
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    setLocation(null);
    refreshProgress();
  };

  // La dirección manda: al cargar con #temario/…, con Atrás/Adelante o desde «Mis notas».
  useLayoutEffect(() => {
    if (!topics) return;
    const sync = () => {
      const route = parseStudyHash(window.location.hash);
      const topic = route ? topics.find((t) => t.topicNumber === route.topicNumber) : null;
      if (route && topic) {
        const kind = topic.documents.some((d) => d.kind === route.kind) ? route.kind : topic.documents[0].kind;
        const next = { code: topic.code, kind, anchor: route.anchor, annotationId: route.annotationId };
        setLocation(next);
        remember(next);
      } else {
        pushedRef.current = false;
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

  const filtered = useMemo(() => {
    if (!topics) return [];
    const q = normalize(query.trim());
    return topics.filter((t) => {
      const st = states[t.id];
      if (filter === 'curso' && !(st?.started && !st.done)) return false;
      if (filter === 'pendientes' && st?.started) return false;
      if (filter === 'estudiados' && !st?.done) return false;
      if (!q) return true;
      const displayTitle = shortStudyTopicTitle(curriculum, t.topicNumber, t.title);
      return [t.title, displayTitle].some(title => normalize(`tema ${t.topicNumber} ${title}`).includes(q));
    });
  }, [topics, query, filter, states, curriculum]);

  const catalogReady = Boolean(topics && !error && progressReady && !location && !parseStudyHash(window.location.hash));
  const catalogRef = useViewScroll('study-topics', catalogReady);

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

  if (!topics || (!progressReady && !parseStudyHash(window.location.hash))) {
    if(parseStudyHash(window.location.hash))return <StudyReaderPending/>;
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

  const activeTopic = location ? (topics.find((t) => t.code === location.code) ?? null) : null;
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
  const remaining = Math.round((totalWords - readWords) / STUDY_WORDS_PER_MINUTE);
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
    <div ref={catalogRef} data-qt-ready-view={catalogReady ? 'study-topics' : undefined} className={compact ? 'q-study-library' : 'space-y-4'}>
      {progressUnavailable && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No se ha podido comprobar el progreso de lectura. Puedes consultar los materiales; los estados de estudio pueden no estar actualizados. <button type="button" className="font-semibold underline" onClick={refreshProgress}>Reintentar</button></p>}
      {compact ? <section className="q-study-hero" aria-label="Tu recorrido de estudio">
        <div className="q-study-hero-intro">
          <p className="q-study-kicker"><span aria-hidden="true" /> Administrativo C1 · Gobierno Vasco</p>
          <h2>Tu temario, en orden.</h2>
          <p className="q-study-hero-copy">Estudia el tema, repasa lo esencial y comprueba qué sabes.</p>
          <div className="q-study-meter">
            <div className="q-study-meter-label"><span><strong>{counts.estudiados} / {topics.length}</strong> temas estudiados</span><span>{studyPercent} % leído</span></div>
            <div role="progressbar" aria-label="Lectura del temario" aria-valuenow={studyPercent} className="q-study-meter-track">
              <span style={{ width: `${studyPercent}%` }} />
            </div>
          </div>
        </div>
        <div className="q-study-next">
          <p className="q-study-next-label"><BookOpen size={15} aria-hidden="true" /> {lastTopic && resumeAt ? 'Retoma tu estudio' : 'Por dónde empezar'}</p>
          <p className="q-study-next-title">{shortStudyTopicTitle(curriculum, nextTopic.topicNumber, nextTopic.title)}</p>
          <p className="q-study-next-meta">Tema {nextTopic.topicNumber} · {DOCUMENT_KIND_LABEL[nextDocumentKind]}</p>
          <button type="button" className="q-study-next-button" onClick={() => open(nextLocation)}>
            {lastTopic && resumeAt ? 'Continuar estudiando' : 'Empezar a estudiar'}<ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
      </section> : <section className="q-panel q-card-pad">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-600">
              <b className="text-slate-900">
                {counts.estudiados} de {topics.length}
              </b>{' '}
              temas estudiados · <b className="text-slate-900">{Math.round(overall * 100)} %</b> leído
              <span className="hidden sm:inline"> · quedan unas {formatMinutes(remaining)} de lectura</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.round(overall * 100)}%` }} />
            </div>
          </div>
          {lastTopic && resumeAt ? (
            <button
              type="button"
              onClick={() => open({ ...resumeAt, anchor: null })}
              className="q-button q-button--primary inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-sm"
            >
              <BookOpen size={16} aria-hidden="true" />
              Seguir: Tema {lastTopic.topicNumber} · {DOCUMENT_KIND_LABEL[resumeAt.kind]}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => open({ code: firstPending.code, kind: firstPending.documents[0].kind, anchor: null })}
              className="q-button q-button--primary inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-sm"
            >
              <BookOpen size={16} aria-hidden="true" />
              Empezar por el tema {firstPending.topicNumber}
            </button>
          )}
        </div>
        {toReview.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-700">
              <RotateCcw size={14} aria-hidden="true" /> Para repasar hoy:
            </span>
            {toReview.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => open({ code: t.code, kind: t.documents.find((d) => d.kind === 'repaso')?.kind ?? t.documents[0].kind, anchor: null })}
                className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                Tema {t.topicNumber} · repaso exprés
              </button>
            ))}
          </div>
        ) : null}
      </section>}

      {compact && toReview.length > 0 && <div className="q-study-review-row">
        <span><RotateCcw size={15} aria-hidden="true" /> Para repasar</span>
        {toReview.map(topic => <button key={topic.id} type="button" onClick={() => open({ code: topic.code, kind: topic.documents.find(doc => doc.kind === 'repaso')?.kind ?? topic.documents[0].kind, anchor: null })}>
          Tema {topic.topicNumber} · {shortStudyTopicTitle(curriculum, topic.topicNumber, topic.title)}
        </button>)}
      </div>}

      {compact && <div className="q-study-catalog-head">
        <div><p className="q-study-kicker">Biblioteca de estudio</p><h2>Todos los temas</h2></div>
        <span aria-live="polite">{filtered.length} {filtered.length === 1 ? 'tema' : 'temas'}</span>
      </div>}
      <div className={compact ? 'q-study-tools' : 'flex flex-col gap-2 sm:flex-row sm:items-center'}>
        <label className="relative block flex-1">
          <span className="sr-only">Buscar tema</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por número o título"
            className="q-control w-full py-2.5 pl-9 pr-3 text-base sm:text-sm"
          />
        </label>
        <div className="q-nav-group grid grid-cols-4 gap-1 p-1 sm:flex" role="group" aria-label="Filtrar temas">
          {FILTERS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`q-choice flex shrink-0 flex-col items-center justify-center px-1 py-1 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-1 sm:px-2.5 sm:py-1.5 sm:text-[13px] ${
                filter === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label} <span className={filter === id ? 'text-white/90' : 'text-slate-600'}>{counts[id]}</span>
            </button>
          ))}
        </div>
      </div>

      {practiceError && !location && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{practiceError}</p>}
      <ul className={compact ? 'q-study-grid' : 'grid gap-3 md:grid-cols-2'}>
        {filtered.map((topic) => {
          const st = states[topic.id];
          const pct = st?.done ? 100 : Math.round((st?.read ?? 0) * 100);
          const resume =
            last?.code === topic.code
              ? last.kind
              : (topic.documents.find((d) => !docState(progress[d.id], d.current?.id).done)?.kind ?? topic.documents[0].kind);
          if (compact) {
            const title = shortStudyTopicTitle(curriculum, topic.topicNumber, topic.title);
            const manual = topic.documents.find(doc => doc.kind === 'manual') ?? topic.documents[0];
            const repaso = topic.documents.find(doc => doc.kind === 'repaso' && doc.id !== manual.id);
            const more = topic.documents.filter(doc => doc.id !== manual.id && doc.id !== repaso?.id);
            const manualState = docState(progress[manual.id], manual.current?.id);
            const openMaterial = (kind: StudyDocumentSummary['kind']) => open({ code: topic.code, kind, anchor: null });
            const updated = (doc: StudyDocumentSummary) => {
              const prior = progress[doc.id];
              return Boolean(prior && doc.current && prior.versionId !== doc.current.id && (prior.progress > 0 || prior.completedAt));
            };
            const materialClass = 'inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100';
            return (
              <li key={topic.id} data-testid={`study-topic-card-${topic.topicNumber}`} className="q-study-card" data-study-state={st?.done ? 'done' : st?.started ? 'started' : 'new'}>
                <div className="q-study-card-copy">
                <div className="q-study-card-meta">
                  <span className="q-study-card-code">Tema {String(topic.topicNumber).padStart(2, '0')}</span>
                  <span className="q-study-state"><span aria-hidden="true" />{st?.done ? 'Estudiado' : st?.started ? `${pct} % leído` : 'Sin empezar'}</span>
                </div>
                <h2 className="q-study-card-title">{title}</h2>
                {(updated(manual) || (manual.current?.wordCount ?? 0) > 0) && <p className="q-study-card-time">
                  <Clock3 size={14} aria-hidden="true" />
                  {manual.current?.wordCount ? `Manual · ${formatMinutes(readingMinutes(manual.current.wordCount))}` : 'Manual'}
                  {updated(manual) ? ' · Actualizado' : ''}
                </p>}
                </div>
                <div className="q-study-card-end">
                <div className="q-study-card-actions">
                  <button type="button" data-testid={`study-topic-material-${topic.topicNumber}-${manual.kind}`}
                    onClick={() => openMaterial(manual.kind)}
                    aria-label={`${manualState.read > 0 && !manualState.done ? 'Continuar' : 'Estudiar'} Tema ${topic.topicNumber}: ${title}`}
                    className="q-study-primary">
                    {manualState.read > 0 && !manualState.done ? 'Continuar' : 'Estudiar'} <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                  {repaso && <button type="button" data-testid={`study-topic-material-${topic.topicNumber}-repaso`} onClick={() => openMaterial('repaso')}
                    aria-label={`Repasar Tema ${topic.topicNumber}: ${title}`} className="q-study-secondary">
                    Repasar{updated(repaso) && <span className="text-xs text-amber-800">· Actualizado</span>}
                  </button>}
                  {onPracticeTopic && <button type="button" data-testid={`study-topic-practice-${topic.topicNumber}`} disabled={practicePending} onClick={() => void practice(topic)}
                    aria-label={`Practicar Tema ${topic.topicNumber}: ${title}`} className="q-study-secondary" >Practicar</button>}
                </div>
                <details className="q-study-card-extra">
                  <summary>Más materiales<ArrowDown size={14} aria-hidden="true" /></summary>
                  <div className="flex flex-wrap items-center gap-1">
                    {more.map(doc => <button key={doc.id} type="button" data-testid={`study-topic-material-${topic.topicNumber}-${doc.kind}`}
                      onClick={() => openMaterial(doc.kind)} className={materialClass}>
                      {DOCUMENT_KIND_LABEL[doc.kind]}{updated(doc) && <span className="text-xs text-amber-800">· Actualizado</span>}
                    </button>)}
                    <AudioTopicButton topicId={topic.id} />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600"><strong>Enunciado oficial:</strong> {topic.title}</p>
                </details>
                </div>
              </li>
            );
          }
          return (
            <li key={topic.id} className="q-panel q-card-pad flex flex-col">
              <button
                type="button"
                onClick={() => open({ code: topic.code, kind: resume, anchor: null })}
                className="flex flex-1 items-start gap-3 text-left"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-black ${
                    st?.done ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {st?.done ? <Check size={18} aria-label="Estudiado" /> : topic.topicNumber}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                    Tema {topic.topicNumber} · {formatMinutes(readingMinutes(st?.totalWords ?? 0))}
                  </span>
                  <span className="mt-0.5 block text-[15px] font-bold leading-snug text-slate-900 line-clamp-3">
                    {topic.title}
                  </span>
                </span>
              </button>
              <div className="mt-3 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div
                    className={`h-full rounded-full ${st?.done ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right text-xs font-bold text-slate-500">{pct} %</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {topic.documents.map((doc) => {
                  const done = docState(progress[doc.id], doc.current?.id).done;
                  const prior = progress[doc.id];
                  const needsReview = Boolean(prior && doc.current && prior.versionId !== doc.current.id && (prior.progress > 0 || prior.completedAt));
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      data-testid={`study-topic-material-${topic.topicNumber}-${doc.kind}`}
                      onClick={() => open({ code: topic.code, kind: doc.kind, anchor: null })}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        done ? 'bg-emerald-50 text-emerald-700' : doc.kind === 'eskema' ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {done ? '✓ ' : ''}
                      {DOCUMENT_KIND_LABEL[doc.kind]}
                      {needsReview && <span className="ml-1 text-amber-800">· Actualizado</span>}
                    </button>
                  );
                })}
                <AudioTopicButton topicId={topic.id} />
                {onPracticeTopic ? (
                  <button
                    type="button"
                    data-testid={`study-topic-practice-${topic.topicNumber}`}
                    disabled={practicePending}
                    onClick={() => void practice(topic)}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-black text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <ClipboardList size={12} aria-hidden="true" />
                    Test del tema
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {filtered.length === 0 ? (
        <p className="text-sm text-slate-500">
          {query ? `Ningún tema coincide con «${query}».` : 'No hay temas en este filtro.'}
        </p>
      ) : null}

      {activeTopic && location
        ? createPortal(
            <Suspense
              fallback={<StudyReaderPending/>}
            >
              <StudyTopicReader
                key={`${activeTopic.code}:${location.kind}`}
                curriculum={curriculum}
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
            </Suspense>,
            window.document.body,
          )
        : null}
    </div>
  );
}
