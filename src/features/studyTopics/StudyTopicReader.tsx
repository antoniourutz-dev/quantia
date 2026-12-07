import { usePedagogicalReporter,usePedagogicalSurfaceSession } from '../../hooks/pedagogicalObservationContext';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {GoldReaderContext} from '../../lib/goldJourneyApi';
import {hasGoldManualAnchor} from '../../lib/goldCoachPlan';
import {goldReaderHeading,locateGoldReaderHeading} from './goldReaderAnchor';
import StudyReaderPending from './StudyReaderPending';
import {preserveReaderPosition} from './readerPosition';
import { AudioTopicButton } from '../audio/AudioProvider';
import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { isC1TopicCurriculum } from '../../lib/c1TopicPractice';
import InlineManualPractice from './InlineManualPractice';
import {
  ArrowLeft,
  ArrowUpRight,
  BookA,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  Layers,
  List,
  Search,
  MessageSquarePlus,
  NotebookPen,
  StickyNote,
  Trash2,
  Type,
  X,
  PanelLeftClose,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import {
  MARK_CATEGORIES,
  MARK_CATEGORY,
  groupBySection,
  loadMarkFilter,
  markKey,
  matchesMarkFilter,
  saveMarkFilter,
  type MarkFilterKey,
} from './marks';
import { parseGlossary, lookupGlossary, type Glossary } from './glossary';
import GlossaryPanel from './GlossaryPanel';
import MarkdownBody from './MarkdownBody';
import StudyAtlas from './StudyAtlas';
import { parseStudyAtlas, type StudyAtlasData } from './atlas';
import {
  applyMarks,
  BLOCK_ATTR,
  clearMarks,
  findQuote,
  MARK_ATTR,
  rangeToSpans,
  sectionOfBlock,
  spansText,
} from './annotationDom';
import { readToc, resolveStudyLink, type TocEntry } from './markdown';
import ManualPracticePanel from './ManualPracticePanel';
import type { ManualPracticeSelection } from './manualPracticeBridge';
import { attachSolutions, buildStudentViewContext, splitSolutions, toStudentView } from './studentView';
import { docState } from './progress';
import { findInText, markdownToPlainText, snippetAround } from './search';
import RepasoCards, { parseRepasoCards } from './RepasoCards';
import {
  createStudyAnnotation,
  deleteStudyAnnotation,
  getStudyVersionBody,
  getStudyAtlasPayload,
  listStudyAnnotations,
  listStudyProgress,
  saveStudyProgress,
  updateStudyAnnotation,
} from './studyTopicsApi';
import {
  DOCUMENT_KIND_LABEL,
  DOCUMENT_KIND_SHORT,
  formatMinutes,
  readingMinutes,
  type AnnotationColor,
  type AnnotationSpan,
  type StudyAnnotation,
  type StudyDocumentKind,
  type StudyProgress,
  type StudyTopicSummary,
} from './types';
import { useReaderPrefs, FONT_SIZES } from './readerPrefs';
import { ColumnResizeHandle, SIDE_PANEL_COLUMN, TOC_COLUMN, useColumnWidth } from './resizableColumn';
import './studyReader.css';
import './studyEditorial.css';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { clearProgressDraft, progressDraftKey, readProgressDraft, writeProgressDraft } from './progressDraft';

export interface ReaderLocation {
  code: string;
  kind: StudyDocumentKind;
  anchor: string | null;
  /** Subrayado o nota al que saltar al abrir. */
  annotationId?: string | null;
  /** Resultado de búsqueda: texto y número de aparición en el documento. */
  find?: { q: string; n: number } | null;
}

interface Props {
  curriculum?: string;
  embedded?: boolean;
  topic: StudyTopicSummary;
  topics: StudyTopicSummary[];
  kind: StudyDocumentKind;
  anchor: string | null;
  annotationId?: string | null;
  find?: { q: string; n: number } | null;
  userId: string;
  onNavigate: (location: ReaderLocation) => void;
  onClose: () => void;
  closeLabel?: string;
  onPracticeTopic?: (topic: StudyTopicSummary) => void;
  onPracticeSection?: (topic: StudyTopicSummary, selection:ManualPracticeSelection) => void;
  practicePending?: boolean;
  practiceError?: string | null;
  goldContinuation?: (manual:GoldReaderContext)=>ReactNode;
}

type SelectionState = {
  spans: AnnotationSpan[];
  quote: string;
  rect: DOMRect;
} | null;
type OpenAnnotation = {
  id: string;
  rect: DOMRect | null;
  editingNote: boolean;
} | null;

const WIDE_QUERY = '(min-width: 1800px)';
/** Barra de selección: seis colores con su nombre, nota y copiar. */
const TOOLBAR_WIDTH = 392; // en el móvil se ajusta a la pantalla (max-w)
const plainGlossaryText = (md: string) =>
  md.replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const TOC_HIDDEN_KEY = 'quantia.study.tocHidden';
const isDesktop = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(min-width: 1024px)').matches);
const isWide = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(WIDE_QUERY).matches);
const isTouch = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

type SearchHit = {
  kind: StudyDocumentKind;
  n: number;
  before: string;
  match: string;
  after: string;
};

const formatDate = (iso: string | null) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}-${m}-${y}` : iso;
};

export default function StudyTopicReader({
  curriculum = '',
  embedded = false,
  topic,
  topics,
  kind,
  anchor,
  annotationId = null,
  find = null,
  userId,
  onNavigate,
  onClose,
  closeLabel,
  onPracticeTopic,
  onPracticeSection,
  practicePending = false,
  practiceError = null,
  goldContinuation,
}: Props) {
  const compact = isC1TopicCurriculum(curriculum);
  const displayTitle = shortStudyTopicTitle(curriculum, topic.topicNumber, topic.title);
  const readerTitle = `Tema ${topic.topicNumber}${compact ? ' · ' : '. '}${displayTitle}`;
  const document = topic.documents.find((doc) => doc.kind === kind) ?? topic.documents[0];
  const version = document.current!;
  const [prefs, setPrefs] = useReaderPrefs();
  const scrollRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const annotationDialogRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);
  const tocColumnRef = useRef<HTMLElement>(null);
  const panelColumnRef = useRef<HTMLElement>(null);
  const [tocWidth, setTocWidth] = useColumnWidth(TOC_COLUMN);
  const [panelWidth, setPanelWidth] = useColumnWidth(SIDE_PANEL_COLUMN);
  const [body, setBody] = useState<string | null>(null);
  const [observedBodyVersion,setObservedBodyVersion]=useState<string|null>(null);
  const observationSession=usePedagogicalSurfaceSession('manual');
  const report=usePedagogicalReporter(userId,curriculum,observationSession);
  const goldAnchor=goldContinuation&&document.kind==='manual'&&version.status==='published'&&anchor&&body&&hasGoldManualAnchor(body,anchor)?anchor:null;
  const locateGoldAnchor=(focus=false)=>!!(goldAnchor&&articleRef.current&&scrollRef.current&&locateGoldReaderHeading(articleRef.current,scrollRef.current,goldAnchor,focus));
  const [atlas, setAtlas] = useState<StudyAtlasData | null>(null);
  const [atlasIssue,setAtlasIssue]=useState<string|null>(null);
  const [loadAttempt,setLoadAttempt]=useState(0);
  const [metadataAttempt, setMetadataAttempt] = useState(0);
  const [annotationsLoading, setAnnotationsLoading] = useState(true);
  const [annotationsLoadError, setAnnotationsLoadError] = useState(false);
  const [progressLoadError, setProgressLoadError] = useState(false);
  const [progressSync, setProgressSync] = useState<'loading' | 'ready' | 'pending' | 'saving' | 'saved' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<StudyAnnotation[]>([]);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [progressSaveError, setProgressSaveError] = useState<string | null>(null);
  const completionLock = useRef(false);
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [activeHeading, setActiveHeading] = useState<string | null>(null);
  // Reading starts without a secondary panel at every screen size.
  const [panel, setPanel] = useState<'toc' | 'notes' | 'settings' | 'search' | 'glossary' | null>(null);
  // El índice lateral del escritorio se puede ocultar; la elección se recuerda en este navegador.
  const [tocHidden, setTocHidden] = useState(() => {
    try {
      return window.localStorage.getItem(TOC_HIDDEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleToc = () =>
    setTocHidden((hidden) => {
      try {
        window.localStorage.setItem(TOC_HIDDEN_KEY, hidden ? '0' : '1');
      } catch {
        /* sin almacenamiento: solo dura esta sesión */
      }
      return !hidden;
    });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[] | null>(null);
  const [cardsOpen, setCardsOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionState>(null);
  const [openAnnotation, setOpenAnnotation] = useState<OpenAnnotation>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [generalNoteOpen, setGeneralNoteOpen] = useState(false);
  const [desktop, setDesktop] = useState(isDesktop);
  useEffect(() => {
    const media = window.matchMedia?.('(min-width: 1024px)');
    if (!media) return;
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  // Desktop workspace is non-modal: the real app navigation stays usable.
  const readerModal = !embedded || !desktop;
  useDialogFocus(readerRef, true, readerModal);
  useDialogFocus(panelColumnRef, panel !== null, !desktop);
  useDialogFocus(annotationDialogRef, openAnnotation !== null);
  const [readRatio, setReadRatio] = useState(0);
  const [resumeBlock, setResumeBlock] = useState<string | null>(null);
  const [orphanIds, setOrphanIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Filtro de «Mis marcas» por significado (vacío = todas). Se aplica a la lista y al texto.
  const [markFilter, setMarkFilterState] = useState<Set<MarkFilterKey>>(() => loadMarkFilter());
  const setMarkFilter = (next: Set<MarkFilterKey>) => {
    setMarkFilterState(next);
    saveMarkFilter(next);
  };
  const toggleMarkFilter = (key: MarkFilterKey) => {
    const next = new Set(markFilter);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setMarkFilter(next);
  };
  // Apartados plegados en «Mis marcas» (clave documento|ancla).
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [glossary, setGlossary] = useState<Glossary | null>(null);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const backfilledRef = useRef<Set<string>>(new Set());
  const maxRatioRef = useRef(0);
  const lastBlockRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const pendingCompletionRef = useRef<boolean | undefined>(undefined);
  const progressReadyRef = useRef<string | null>(null);
  const metadataContextRef = useRef<string | null>(null);
  const progressRequestsRef = useRef(new Map<string, Promise<StudyProgress>>());
  const draftKey = progressDraftKey(userId, document.id, version.id);
  const currentDraftKeyRef = useRef(draftKey);
  currentDraftKeyRef.current = draftKey;
  const persistDraft = useCallback(() => {
    if (version.status !== 'published') return;
    writeProgressDraft(draftKey, { progress: pendingCompletionRef.current ? 1 : maxRatioRef.current, lastBlock: lastBlockRef.current,
      ...(pendingCompletionRef.current === undefined ? {} : { completed: pendingCompletionRef.current }) });
  }, [draftKey, version.status]);

  const topicIndex = topics.findIndex((t) => t.id === topic.id);
  const documentIndex = topic.documents.findIndex((d) => d.id === document.id);
  const nextDocument = topic.documents[documentIndex + 1] ?? null;
  const nextTopic = topics[topicIndex + 1] ?? null;
  const previousTopic = topics[topicIndex - 1] ?? null;

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 2600);
  }, []);

  // Only standalone/mobile reading needs the document-wide modal scroll lock.
  useEffect(() => {
    if (!readerModal) return;
    const previous = window.document.body.style.overflow;
    window.document.body.style.overflow = 'hidden';
    return () => {
      window.document.body.style.overflow = previous;
    };
  }, [readerModal]);

  // Load body, annotations of the whole topic and progress.
  useEffect(() => {
    let cancelled = false;
    setBody(null);
    setObservedBodyVersion(null);
    setAtlas(null);
    setAtlasIssue(null);
    setLoadError(null);
    setProgressSaveError(null);
    setSelection(null);
    setOpenAnnotation(null);
    // Los códigos internos (R001, E01, PLAZO) se traducen para el alumno con el manual y los errores del tema.
    const bodyRequests = new Map<string, ReturnType<typeof getStudyVersionBody>>();
    const loadBody = (id: string) => {
      let request = bodyRequests.get(id);
      if (!request) {
        request = getStudyVersionBody(id);
        bodyRequests.set(id, request);
      }
      return request;
    };
    const bodyOf = (k: StudyDocumentKind) => {
      const v = topic.documents.find((d) => d.kind === k)?.current;
      return v ? loadBody(v.id).catch(() => null) : Promise.resolve(null);
    };
    // En el cuaderno, cada ejercicio lleva su solución plegada («Ver solución»).
    const solucionesBody = document.kind === 'cuaderno' ? bodyOf('soluciones') : Promise.resolve(null);
    Promise.all([loadBody(version.id), bodyOf('manual'), bodyOf('errores'), solucionesBody, document.kind === 'eskema' ? getStudyAtlasPayload(version.id).then(payload=>({payload,failed:false})).catch(()=>({payload:null,failed:true})) : Promise.resolve({payload:null,failed:false})])
      .then(([value, manualMd, erroresMd, solucionesMd, atlasPayload]) => {
        if (cancelled) return;
        const context = buildStudentViewContext(topic.code, manualMd, erroresMd);
        let view = toStudentView(value, context, document.kind);
        if (solucionesMd)
          view = attachSolutions(view, splitSolutions(toStudentView(solucionesMd, context, 'soluciones')));
        const parsed = document.kind === 'eskema' ? parseStudyAtlas(atlasPayload.payload, { topicId: topic.id, topicCode: topic.code }) : null;
        const valid=parsed&&parsed.atlas_version===version.version?parsed:null;
        setAtlas(valid);
        if(document.kind==='eskema'&&!valid)setAtlasIssue(atlasPayload.failed?'No se ha podido cargar el contenido visual.':atlasPayload.payload===null?'Este documento no contiene un atlas visual.':'El atlas visual no corresponde a esta versión del documento.');
        setBody(view);
        setObservedBodyVersion(version.id);
      })
      .catch((error: Error) => !cancelled && setLoadError(error.message));
    return () => { cancelled = true; };
  }, [version.id, topic.id, loadAttempt]);

  // Loading failures are distinct from an empty collection. Retry metadata independently.
  useEffect(() => {
    let cancelled = false;
    if (metadataContextRef.current !== draftKey) {
      metadataContextRef.current = draftKey;
      maxRatioRef.current = 0;
      lastBlockRef.current = null;
      dirtyRef.current = false;
      pendingCompletionRef.current = undefined;
      setAnnotations([]);
    }
    progressReadyRef.current = null;
    setProgressSync('loading');
    setAnnotationsLoading(true);
    setAnnotationsLoadError(false);
    setProgressLoadError(false);
    const ids = topic.documents.map((d) => d.id);
    listStudyAnnotations(ids)
      .then((rows) => { if (!cancelled) setAnnotations(rows); })
      .catch(() => { if (!cancelled) setAnnotationsLoadError(true); })
      .finally(() => { if (!cancelled) setAnnotationsLoading(false); });
    listStudyProgress(ids)
      .then((rows) => {
        if (cancelled) return;
        const map: Record<string, StudyProgress> = {};
        rows.forEach((row) => (map[row.documentId] = row));
        setProgress(map);
        const mine = map[document.id];
        if (mine && mine.versionId === version.id) {
          maxRatioRef.current = Math.max(maxRatioRef.current, mine.progress);
          if (!dirtyRef.current && lastBlockRef.current === null) lastBlockRef.current = mine.lastBlock;
          if (!anchor && mine.lastBlock && mine.progress > 0.03 && !mine.completedAt) setResumeBlock(mine.lastBlock);
        }
        const draft = readProgressDraft(draftKey);
        if (draft) {
          const draftIsAhead = draft.progress >= (mine?.versionId === version.id ? mine.progress : 0);
          maxRatioRef.current = Math.max(maxRatioRef.current, draft.progress);
          if (draftIsAhead) lastBlockRef.current = draft.lastBlock;
          pendingCompletionRef.current = draft.completed;
          dirtyRef.current = true;
          if (!anchor && draftIsAhead && draft.lastBlock) setResumeBlock(draft.lastBlock);
        }
        progressReadyRef.current = draftKey;
        setProgressSync(dirtyRef.current ? 'pending' : 'ready');
      })
      .catch(() => { if (!cancelled) { setProgressLoadError(true); setProgressSync('error'); } });
    return () => {
      cancelled = true;
    };
  }, [draftKey, topic.id, metadataAttempt]);

  // Glosario del tema (abreviaturas y términos), si lo tiene.
  useEffect(() => {
    let cancelled = false;
    setGlossary(null);
    const glossaryVersion = topic.glossary?.current;
    if (glossaryVersion)
      getStudyVersionBody(glossaryVersion.id)
        .then((md) => !cancelled && setGlossary(parseGlossary(md)))
        .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [topic.id, topic.glossary?.current?.id]);

  // Save reading progress (debounced and on leave).
  const flushProgress = useCallback(
    async (completed?: boolean) => {
      const active = progressRequestsRef.current.get(draftKey);
      if (active) {
        try { await active; } catch { /* The draft remains available for retry. */ }
        if (completed === undefined || currentDraftKeyRef.current !== draftKey) return undefined;
      }
      if (progressReadyRef.current !== draftKey || currentDraftKeyRef.current !== draftKey) return undefined;
      if (version.status !== 'published' || (!dirtyRef.current && completed === undefined)) return undefined;
      if (completed !== undefined) pendingCompletionRef.current = completed;
      const snapshot = { progress: pendingCompletionRef.current ? 1 : maxRatioRef.current,
        lastBlock: lastBlockRef.current,
        ...(pendingCompletionRef.current === undefined ? {} : { completed: pendingCompletionRef.current }) };
      writeProgressDraft(draftKey, snapshot);
      dirtyRef.current = false;
      setProgressSync('saving');
      const request = saveStudyProgress(userId, { documentId: document.id, versionId: version.id, ...snapshot });
      progressRequestsRef.current.set(draftKey, request);
      try {
        const saved = await request;
        clearProgressDraft(draftKey, snapshot);
        if (currentDraftKeyRef.current === draftKey) {
          if (saved) setProgress(current => ({ ...current, [saved.documentId]: saved }));
          setProgressSaveError(null);
          if (!dirtyRef.current) pendingCompletionRef.current = undefined;
          setProgressSync(dirtyRef.current ? 'pending' : 'saved');
        }
        return saved;
      } catch (error) {
        if (currentDraftKeyRef.current === draftKey) {
          dirtyRef.current = true;
          setProgressSync('error');
        }
        if (completed !== undefined) throw error;
        return undefined;
      } finally {
        progressRequestsRef.current.delete(draftKey);
      }
    },
    [document.id, version.id, version.status, userId, draftKey],
  );
  useEffect(() => {
    const timer = window.setInterval(() => void flushProgress(), 4000);
    return () => {
      window.clearInterval(timer);
      void flushProgress();
    };
  }, [flushProgress]);
  useEffect(() => {
    const retry = () => { void flushProgress(); };
    const beforeLeave = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current && !progressRequestsRef.current.has(draftKey)) return;
      persistDraft();
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('online', retry);
    window.addEventListener('beforeunload', beforeLeave);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('beforeunload', beforeLeave);
    };
  }, [flushProgress, persistDraft, draftKey]);

  // Resolve the contents before paint; its columns can change the text geometry.
  useLayoutEffect(()=>{
    if(articleRef.current&&body!==null)setToc(readToc(articleRef.current));
  },[body]);
  // Align the target before paint, including the contents-column layout update.
  useLayoutEffect(() => {
    const root = articleRef.current;
    if (!root || body === null) return;
    const container = scrollRef.current;
    if(goldAnchor&&container){
      const target=goldReaderHeading(root,goldAnchor);
      if(!target)return;
      locateGoldReaderHeading(root,container,goldAnchor);
      target.classList.add('sr-heading-flash');
      const timer=window.setTimeout(()=>target.classList.remove('sr-heading-flash'),1400);
      return ()=>{window.clearTimeout(timer);target.classList.remove('sr-heading-flash');};
    }
    if (anchor) {
      const target = root.querySelector<HTMLElement>(`[id="${CSS.escape(anchor)}"]`);
      if (target) {
        target.scrollIntoView({ block: 'start' });
        target.classList.add('sr-heading-flash');
        window.setTimeout(() => target.classList.remove('sr-heading-flash'), 1400);
      }
    } else if (container) {
      container.scrollTop = 0;
    }
  }, [body, anchor, goldAnchor, toc.length]);

  useLayoutEffect(()=>{
    if(!goldAnchor||!articleRef.current||!scrollRef.current)return;
    return preserveReaderPosition(articleRef.current,scrollRef.current);
  },[body,goldAnchor]);

  useEffect(() => {
    const root = articleRef.current;
    const container = scrollRef.current;
    if (!root || !container || body === null) return;
    const headings = Array.from(root.querySelectorAll<HTMLElement>('h2[id], h3[id]'));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveHeading(visible[0].target.id);
      },
      { root: container, rootMargin: '-80px 0px -70% 0px' },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [body]);

  // Only actual visible headings of the currently loaded published manual.
  // No draft, downloaded document, prefetched body, note or search text.
  useEffect(()=>{
    const root=articleRef.current;
    if(!report||document.kind!=='manual'||version.status!=='published'||observedBodyVersion!==version.id||body===null||loadError||!root||typeof IntersectionObserver==='undefined')return;
    const observed=new Set<string>();
    const observer=new IntersectionObserver(entries=>{
      if(window.document.visibilityState==='hidden')return;
      for(const entry of entries){
        const heading=entry.target as HTMLElement;
        if(!entry.isIntersecting||!heading.id||observed.has(heading.id)||!root.contains(heading))continue;
        observed.add(heading.id);
        report({kind:'manual_section_viewed',surface:'study',manualVersionId:version.id,manualAnchor:heading.id});
      }
    });
    root.querySelectorAll('h2[id],h3[id]').forEach(heading=>observer.observe(heading));
    return ()=>observer.disconnect();
  },[report,document.kind,version.status,version.id,observedBodyVersion,body,loadError]);

  // Scroll: progress bar, furthest point read, first visible block.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || body === null) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let changed = false;
        const max = container.scrollHeight - container.clientHeight;
        const ratio = max > 0 ? Math.min(1, container.scrollTop / max) : 1;
        setReadRatio(ratio);
        if (ratio > maxRatioRef.current + 0.005) {
          maxRatioRef.current = ratio;
          dirtyRef.current = true;
          changed = true;
        }
        const top = container.getBoundingClientRect().top + 90;
        const blocks = articleRef.current?.querySelectorAll<HTMLElement>(`[${BLOCK_ATTR}]`) ?? [];
        for (const block of Array.from(blocks)) {
          if (block.getBoundingClientRect().bottom > top) {
            const id = block.getAttribute(BLOCK_ATTR);
            if (id && id !== lastBlockRef.current) {
              lastBlockRef.current = id;
              dirtyRef.current = true;
              changed = true;
            }
            break;
          }
        }
        if (changed) {
          persistDraft();
          setProgressSync(state => state === 'saving' || state === 'error' ? state : 'pending');
        }
        setSelection(null);
        setOpenAnnotation((current) => (current && !current.editingNote ? null : current));
      });
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', onScroll);
    };
  }, [body, persistDraft]);

  const documentAnnotations = useMemo(
    () => annotations.filter((a) => a.documentId === document.id),
    [annotations, document.id],
  );

  // Paint highlights. Older-version annotations are re-anchored by their quote.
  useLayoutEffect(() => {
    const root = articleRef.current;
    if (!root || body === null) return;
    clearMarks(root);
    const orphans = new Set<string>();
    const missingSection: Array<{ id: string; anchor: string; title: string }> = [];
    const requests = documentAnnotations
      .filter((a) => a.kind !== 'bookmark')
      .map((a) => {
        let spans = a.spans;
        if (a.versionId !== version.id) spans = a.quote ? findQuote(root, a.quote, a.anchorBlock) : [];
        if (a.kind === 'highlight' && spans.length === 0) orphans.add(a.id);
        if (!a.sectionAnchor && a.kind === 'highlight' && spans.length > 0 && !backfilledRef.current.has(a.id)) {
          const section = sectionOfBlock(root, spans[0].b);
          if (section) missingSection.push({ id: a.id, ...section });
        }
        return {
          id: a.id,
          spans: a.kind === 'highlight' && matchesMarkFilter(a, markFilter) ? spans : [],
          className: `sr-hl-${a.color ?? 'yellow'}${a.note ? ' sr-has-note' : ''}`,
          title: [MARK_CATEGORY[a.color ?? 'yellow']?.label, a.note].filter(Boolean).join(' · ') || undefined,
        };
      });
    applyMarks(root, requests);
    setOrphanIds(orphans);
    // Las marcas hechas antes de guardar el apartado lo reciben ahora, sin que el alumno haga nada.
    for (const item of missingSection) {
      backfilledRef.current.add(item.id);
      updateStudyAnnotation(item.id, {
        sectionAnchor: item.anchor,
        sectionTitle: item.title.slice(0, 600),
      })
        .then((updated) => setAnnotations((current) => current.map((a) => (a.id === updated.id ? updated : a))))
        .catch(() => undefined);
    }
  }, [documentAnnotations, body, version.id, markFilter]);

  // Abrir en un subrayado (desde «Mis notas y subrayados») o en un resultado de búsqueda.
  const jumpedRef = useRef(false);
  useEffect(() => {
    if (body === null || jumpedRef.current) return;
    const root = articleRef.current;
    if (!root) return;
    if (annotationId) {
      const target = annotations.find((a) => a.id === annotationId);
      if (!target) return; // espera a que lleguen los subrayados
      jumpedRef.current = true;
      window.setTimeout(() => scrollToBlock(target.anchorBlock ?? target.spans[0]?.b ?? null, target.id), 80);
    } else if (find?.q) {
      jumpedRef.current = true;
      window.setTimeout(() => revealMatch(find.q, find.n), 80);
    }
  }, [body, annotations, annotationId, find]);

  // Text selection → floating toolbar.
  useEffect(() => {
    const onSelectionChange = () => {
      const root = articleRef.current;
      const sel = window.getSelection();
      if (!root || !sel || sel.rangeCount === 0 || sel.isCollapsed) {
        setSelection(null);
        return;
      }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) {
        setSelection(null);
        return;
      }
      const spans = rangeToSpans(root, range);
      const quote = spansText(root, spans).slice(0, 8000);
      if (spans.length === 0 || !quote.trim()) {
        setSelection(null);
        return;
      }
      setOpenAnnotation(null);
      setSelection({ spans, quote, rect: range.getBoundingClientRect() });
    };
    let timer = 0;
    const debounced = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onSelectionChange, 120);
    };
    window.document.addEventListener('selectionchange', debounced);
    return () => {
      window.clearTimeout(timer);
      window.document.removeEventListener('selectionchange', debounced);
    };
  }, []);

  // Teclado (escritorio): ← → cambia de documento, J/K salta de apartado, / busca, Esc cierra.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (cardsOpen) return;
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || (embedded && desktop && target && !readerRef.current?.contains(target))) return;
      const typing = target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
      if (event.key === 'Escape') {
        if (openAnnotation) setOpenAnnotation(null);
        else if (selection) {
          window.getSelection()?.removeAllRanges();
          setSelection(null);
        } else if (panel) setPanel(null);
        else if (!typing) onClose();
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        const step = event.key === 'ArrowRight' ? 1 : -1;
        const next = topic.documents[documentIndex + step];
        if (next) {
          event.preventDefault();
          onNavigate({ code: topic.code, kind: next.kind, anchor: null });
        }
      } else if (event.key === 'j' || event.key === 'k') {
        const container = scrollRef.current;
        const root = articleRef.current;
        if (!container || !root) return;
        const top = container.getBoundingClientRect().top;
        const headings = Array.from(root.querySelectorAll<HTMLElement>('h2[id], h3[id]'));
        const offsets = headings.map((h) => h.getBoundingClientRect().top - top);
        const target =
          event.key === 'j'
            ? headings[offsets.findIndex((o) => o > 100)]
            : headings[
                offsets
                  .map((o, i) => (o < -10 ? i : -1))
                  .filter((i) => i >= 0)
                  .pop() ?? -1
              ];
        target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } else if (event.key === '/') {
        event.preventDefault();
        setPanel('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openAnnotation, panel, selection, cardsOpen, documentIndex, topic, onNavigate, onClose, embedded, desktop]);

  // Que la pestaña del documento abierto se vea en el móvil aunque la fila no quepa.
  useEffect(() => {
    tabsRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [document.id]);

  /** Lleva al alumno a la aparición número `n` de `query` en el documento abierto. */
  const revealMatch = useCallback((query: string, n: number) => {
    const root = articleRef.current;
    if (!root) return;
    const walker = window.document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.parentElement?.closest('details') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes: Text[] = [];
    let text = '';
    const starts: number[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      starts.push(text.length);
      nodes.push(node as Text);
      text += node.nodeValue ?? '';
    }
    const hits = findInText(text, query);
    const hit = hits[n] ?? hits[0];
    if (!hit) return;
    let idx = 0;
    while (idx + 1 < starts.length && starts[idx + 1] <= hit.start) idx += 1;
    const block =
      (nodes[idx]?.parentElement?.closest(`[${BLOCK_ATTR}]`) as HTMLElement | null) ?? nodes[idx]?.parentElement;
    if (!block) return;
    block.scrollIntoView({ block: 'center', behavior: 'smooth' });
    block.classList.add('sr-find-flash');
    window.setTimeout(() => block.classList.remove('sr-find-flash'), 1800);
  }, []);

  // Búsqueda en los cinco documentos del tema.
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchHits(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      Promise.all(
        topic.documents.map((doc) =>
          doc.current
            ? getStudyVersionBody(doc.current.id)
                .then((md) => ({
                  kind: doc.kind,
                  text: markdownToPlainText(md),
                }))
                .catch(() => null)
            : Promise.resolve(null),
        ),
      ).then((docs) => {
        if (cancelled) return;
        const hits: SearchHit[] = [];
        for (const doc of docs) {
          if (!doc) continue;
          findInText(doc.text, q)
            .slice(0, 30)
            .forEach((m, n) =>
              hits.push({
                kind: doc.kind,
                n,
                ...snippetAround(doc.text, m.start, m.end),
              }),
            );
        }
        setSearchHits(hits);
      });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, topic]);

  const openHit = (hit: SearchHit) => {
    setPanel(null);
    if (hit.kind === document.kind) revealMatch(searchQuery.trim(), hit.n);
    else
      onNavigate({
        code: topic.code,
        kind: hit.kind,
        anchor: null,
        find: { q: searchQuery.trim(), n: hit.n },
      });
  };

  const filterLabel = [...markFilter].map((key) => (key === 'note' ? 'Notas' : MARK_CATEGORY[key].label)).join(', ');

  /** Hoja imprimible (o PDF) con los subrayados y notas del tema (respeta el filtro). */
  const exportAnnotations = () => {
    const escape = (value: string) =>
      value.replace(
        /[&<>"']/g,
        (c) =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          })[c] ?? c,
      );
    const sections = topic.documents
      .map((doc) => {
        const items = annotations.filter((a) => a.documentId === doc.id && matchesMarkFilter(a, markFilter));
        if (!items.length) return '';
        const groups = groupBySection(items, doc.id === document.id ? toc.map((t) => t.id) : []);
        const rows = groups
          .map(
            (group) =>
              `<h3>${escape(group.title)}</h3><ul>${group.items
                .map(
                  (a) =>
                    `<li class="${a.kind === 'note' ? 'note' : (a.color ?? 'yellow')}"><span class="cat">${escape(
                      a.kind === 'note' ? 'Nota' : MARK_CATEGORY[a.color ?? 'yellow'].label,
                    )}</span>${a.quote ? `<q>${escape(a.quote)}</q>` : ''}${
                      a.note ? `<p>${escape(a.note).replace(/\n/g, '<br>')}</p>` : ''
                    }</li>`,
                )
                .join('')}</ul>`,
          )
          .join('');
        return `<h2>${escape(DOCUMENT_KIND_LABEL[doc.kind])}</h2>${rows}`;
      })
      .join('');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mis subrayados · Tema ${topic.topicNumber}</title>
<style>body{font:15px/1.55 Georgia,serif;color:#1e293b;max-width:46em;margin:2em auto;padding:0 1.5em}h1{font:800 1.5em/1.2 system-ui,sans-serif}h2{font:700 1.1em system-ui,sans-serif;margin-top:1.8em;border-bottom:1px solid #cbd5e1}ul{list-style:none;padding:0}li{margin:.8em 0;padding-left:.8em;border-left:4px solid #facc15}li.green{border-color:#4ade80}li.blue{border-color:#60a5fa}li.pink{border-color:#f87171}li.orange{border-color:#fb923c}li.purple{border-color:#a78bfa}li.note{border-color:#6366f1}h3{font:700 .95em system-ui,sans-serif;margin:1.2em 0 .2em;color:#334155}.cat{display:block;font:700 .7em system-ui,sans-serif;text-transform:uppercase;letter-spacing:.05em;color:#64748b}q{quotes:'«' '»'}li p{margin:.3em 0 0;color:#475569;font-family:system-ui,sans-serif;font-size:.92em}</style></head>
<body><h1>Tema ${topic.topicNumber}. ${escape(topic.title)}</h1><p>Mis marcas${
      markFilter.size ? ` (solo: ${escape(filterLabel)})` : ''
    } · ${new Date().toLocaleDateString('es-ES')}</p>${
      sections || '<p>Todavía no hay subrayados en este tema.</p>'
    }</body></html>`;
    const win = window.open('', '_blank');
    if (!win) {
      showToast('Permite las ventanas emergentes para exportar.');
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 300);
  };

  const addHighlight = async (color: AnnotationColor, withNote: boolean) => {
    if (!selection || busy) return;
    setBusy(true);
    try {
      const root = articleRef.current;
      const section = root ? sectionOfBlock(root, selection.spans[0]?.b ?? null) : null;
      const created = await createStudyAnnotation({
        documentId: document.id,
        versionId: version.id,
        kind: 'highlight',
        color,
        spans: selection.spans,
        anchorBlock: selection.spans[0]?.b ?? null,
        quote: selection.quote,
        note: null,
        sectionAnchor: section?.anchor ?? null,
        sectionTitle: section?.title.slice(0, 600) ?? null,
      });
      // Si el filtro oculta este color, quitarlo del filtro para que el alumno vea lo que acaba de marcar.
      if (markFilter.size > 0 && !markFilter.has(color)) setMarkFilter(new Set([...markFilter, color]));
      setAnnotations((current) => [...current, created]);
      window.getSelection()?.removeAllRanges();
      const rect = selection.rect;
      setSelection(null);
      if (withNote) {
        setNoteDraft('');
        setOpenAnnotation({ id: created.id, rect, editingNote: true });
      }
    } catch {
      showToast('No se ha podido guardar el subrayado. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const patchAnnotation = async (id: string, patch: Partial<Pick<StudyAnnotation, 'color' | 'note'>>) => {
    try {
      const updated = await updateStudyAnnotation(id, patch);
      setAnnotations((current) => current.map((a) => (a.id === id ? updated : a)));
      return true;
    } catch {
      showToast('No se ha podido guardar el cambio.');
      return false;
    }
  };

  const removeAnnotation = async (id: string) => {
    try {
      await deleteStudyAnnotation(id);
      setAnnotations((current) => current.filter((a) => a.id !== id));
      setOpenAnnotation(null);
    } catch {
      showToast('No se ha podido borrar.');
    }
  };

  const addGeneralNote = async () => {
    const text = noteDraft.trim();
    if (!text) return;
    const root = articleRef.current;
    const heading =
      activeHeading && root ? root.querySelector<HTMLElement>(`[id="${CSS.escape(activeHeading)}"]`) : null;
    try {
      const created = await createStudyAnnotation({
        documentId: document.id,
        versionId: version.id,
        kind: 'note',
        color: null,
        spans: [],
        anchorBlock: heading?.getAttribute(BLOCK_ATTR) ?? null,
        quote: heading?.textContent?.trim() ?? null,
        note: text,
        sectionAnchor: heading?.id ?? null,
        sectionTitle: heading?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 600) ?? null,
      });
      if (markFilter.size > 0 && !markFilter.has('note')) setMarkFilter(new Set([...markFilter, 'note']));
      setAnnotations((current) => [...current, created]);
      setNoteDraft('');
      setGeneralNoteOpen(false);
      showToast('Nota guardada');
    } catch {
      showToast('No se ha podido guardar la nota.');
    }
  };

  const scrollToBlock = useCallback((blockId: string | null, annotationId?: string) => {
    const root = articleRef.current;
    if (!root || !blockId) return;
    const target =
      (annotationId && root.querySelector<HTMLElement>(`mark[${MARK_ATTR}="${annotationId}"]`)) ||
      root.querySelector<HTMLElement>(`[${BLOCK_ATTR}="${blockId}"]`);
    if (!target) return;
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const marks = annotationId ? Array.from(root.querySelectorAll(`mark[${MARK_ATTR}="${annotationId}"]`)) : [];
    marks.forEach((m) => m.classList.add('sr-flash'));
    window.setTimeout(() => marks.forEach((m) => m.classList.remove('sr-flash')), 1600);
  }, []);

  const goToAnnotation = (annotation: StudyAnnotation) => {
    // En pantallas muy anchas el panel se queda abierto junto al texto.
    setPanel(isWide() ? panel : null);
    if (annotation.documentId !== document.id) {
      const doc = topic.documents.find((d) => d.id === annotation.documentId);
      if (doc)
        onNavigate({
          code: topic.code,
          kind: doc.kind,
          anchor: null,
          annotationId: annotation.id,
        });
      return;
    }
    // Si el filtro la oculta en el texto, se vuelve a pintar para poder verla.
    if (!matchesMarkFilter(annotation, markFilter)) setMarkFilter(new Set([...markFilter, markKey(annotation)]));
    window.setTimeout(() => scrollToBlock(annotation.anchorBlock ?? annotation.spans[0]?.b ?? null, annotation.id), 60);
  };

  const onArticleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const element = event.target as HTMLElement;
    const link = element.closest('a[data-study-link]') as HTMLAnchorElement | null;
    if (link) {
      event.preventDefault();
      const target = resolveStudyLink(link.getAttribute('href'));
      if (target.type === 'anchor') {
        const heading = articleRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(target.anchor)}"]`);
        heading?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } else if (target.type === 'document') {
        if (topics.some((t) => t.code === target.code))
          onNavigate({
            code: target.code,
            kind: target.kind,
            anchor: target.anchor,
          });
      }
      return;
    }
    const mark = element.closest(`mark[${MARK_ATTR}]`) as HTMLElement | null;
    if (mark && window.getSelection()?.isCollapsed !== false) {
      const id = mark.getAttribute(MARK_ATTR) as string;
      const annotation = annotations.find((a) => a.id === id);
      setNoteDraft(annotation?.note ?? '');
      setOpenAnnotation({
        id,
        rect: mark.getBoundingClientRect(),
        editingNote: false,
      });
    }
  };

  const toggleCompleted = async () => {
    if (completionLock.current || version.status !== 'published') return;
    completionLock.current = true;
    setSavingCompletion(true);
    setProgressSaveError(null);
    const isDone = Boolean(progress[document.id]?.completedAt && progress[document.id]?.versionId === version.id);
    try {
      const saved = await flushProgress(!isDone);
      if (!saved) throw new Error('No se ha confirmado el guardado.');
      maxRatioRef.current = Math.max(maxRatioRef.current, saved.progress);
      setProgress((current) => ({ ...current, [saved.documentId]: saved }));
      showToast(saved.completedAt ? 'Marcado como estudiado' : 'Marcado como pendiente');
    } catch {
      setProgressSaveError('No se ha podido guardar el cambio. Tu estado anterior se conserva. Inténtalo de nuevo.');
    } finally {
      completionLock.current = false;
      setSavingCompletion(false);
    }
  };

  const isCompleted = Boolean(progress[document.id]?.completedAt && progress[document.id]?.versionId === version.id);
  const priorProgress = progress[document.id];
  const needsVersionReview = Boolean(priorProgress && priorProgress.versionId !== version.id && (priorProgress.progress > 0 || priorProgress.completedAt));
  const openAnn = openAnnotation ? (annotations.find((a) => a.id === openAnnotation.id) ?? null) : null;
  const topicAnnotations = annotations;
  const selectionGlossary = selection ? lookupGlossary(glossary, selection.quote) : null;
  const notesCount = topicAnnotations.length;

  /** Posición de lectura de una marca en el documento abierto (número del bloque). */
  const blockOrder = (a: StudyAnnotation) => {
    const id = a.versionId === version.id ? (a.spans[0]?.b ?? a.anchorBlock) : a.anchorBlock;
    const n = Number((id ?? '').replace(/^b/, ''));
    return Number.isFinite(n) && n > 0 ? n : Number.MAX_SAFE_INTEGER;
  };

  const toolbarStyle = (rect: DOMRect | null, width = 300): React.CSSProperties => {
    // Sin posición (o en pantallas táctiles): abajo, lejos del menú Copiar del propio teléfono.
    if (!rect)
      return {
        left: '50%',
        bottom: 'calc(20px + env(safe-area-inset-bottom))',
        transform: 'translateX(-50%)',
        width: width === 300 ? undefined : width,
      };
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2));
    const height = width === 300 ? 48 : 64;
    const above = rect.top > height + 90;
    const top = above ? rect.top - height - 10 : rect.bottom + 10;
    return {
      left,
      top: Math.max(8, Math.min(window.innerHeight - 72, top)),
      width,
    };
  };

  const jumpToHeading = (id: string) => {
    setPanel(null);
    const heading = articleRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  };

  const mainHeadings = toc.filter(entry => entry.level === 2);
  const numberedHeadings = mainHeadings.filter(entry => /^\s*\d+[.)]\s/.test(entry.text));
  const outline = numberedHeadings.length ? numberedHeadings : mainHeadings;
  const outlineLinks = (entries: TocEntry[]) => <ul className="q-reader-outline-list">{entries.map(entry =>
    <li key={entry.id}><a href={`#${entry.id}`} onClick={event => { event.preventDefault(); jumpToHeading(entry.id); }}>
      <span>{entry.text}</span><ArrowUpRight size={14} aria-hidden="true" />
    </a></li>
  )}</ul>;

  const tocList = (
    <nav aria-label="Índice del documento" className="space-y-0.5 text-sm">
      {toc.length === 0 ? <p className="px-2 text-[color:var(--sr-muted)]">Sin apartados</p> : null}
      {toc.map((entry) => (
        <a
          key={entry.id}
          href={`#${entry.id}`}
          onClick={(event) => {
            event.preventDefault();
            setPanel(null);
            articleRef.current
              ?.querySelector<HTMLElement>(`[id="${CSS.escape(entry.id)}"]`)
              ?.scrollIntoView({ block: 'start' });
          }}
          className={`block rounded-lg px-2 py-1.5 leading-snug transition-colors ${entry.level === 3 ? 'pl-5 text-[13px]' : 'font-semibold'} ${
            activeHeading === entry.id
              ? 'bg-[color:var(--sr-surface)] text-[color:var(--sr-accent)]'
              : 'text-[color:var(--sr-muted)] hover:text-[color:var(--sr-text)]'
          }`}
        >
          {entry.text}
        </a>
      ))}
    </nav>
  );

  const toggleCollapsed = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // «Mis marcas» del tema: por documento y, dentro, por apartado, en el orden de lectura.
  const markSections = topic.documents
    .map((doc) => {
      const items = topicAnnotations.filter(
        (a) => a.documentId === doc.id && a.kind !== 'bookmark' && matchesMarkFilter(a, markFilter),
      );
      const ordered = doc.id === document.id ? [...items].sort((a, b) => blockOrder(a) - blockOrder(b)) : items;
      return {
        doc,
        total: items.length,
        groups: groupBySection(ordered, doc.id === document.id ? toc.map((t) => t.id) : []),
      };
    })
    .filter((entry) => entry.total > 0);

  const goToSection = (kind: StudyDocumentKind, sectionAnchor: string) => {
    setPanel(isWide() ? panel : null);
    if (kind !== document.kind) {
      onNavigate({ code: topic.code, kind, anchor: sectionAnchor });
      return;
    }
    window.setTimeout(() => {
      const heading = articleRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(sectionAnchor)}"]`);
      heading?.scrollIntoView({ block: 'start' });
    }, 80);
  };

  const notesList = (
    <div className="space-y-3">
      <div className="rounded-xl border border-[color:var(--sr-border)] p-3">
        {generalNoteOpen ? (
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[color:var(--sr-muted)]" htmlFor="sr-general-note">
              Nota en «{toc.find((t) => t.id === activeHeading)?.text ?? DOCUMENT_KIND_LABEL[document.kind]}»
            </label>
            <textarea
              id="sr-general-note"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={4}
              maxLength={20000}
              className="w-full rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2 text-sm text-[color:var(--sr-text)]"
              placeholder="Escribe tu nota…"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGeneralNoteOpen(false)}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[color:var(--sr-muted)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={addGeneralNote}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-bold text-white"
              >
                Guardar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setNoteDraft('');
              setGeneralNoteOpen(true);
            }}
            className="flex w-full items-center gap-2 text-sm font-bold text-[color:var(--sr-accent)]"
          >
            <MessageSquarePlus size={16} aria-hidden="true" /> Añadir nota en este apartado
          </button>
        )}
      </div>
      {notesCount > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">Ver solo</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar marcas por significado">
            <button
              type="button"
              onClick={() => setMarkFilter(new Set())}
              aria-pressed={markFilter.size === 0}
              className={`rounded-full border px-2.5 py-1 text-xs font-bold ${
                markFilter.size === 0
                  ? 'border-[color:var(--sr-accent)] text-[color:var(--sr-accent)]'
                  : 'border-[color:var(--sr-border)] text-[color:var(--sr-muted)]'
              }`}
            >
              Todas · {notesCount}
            </button>
            {[
              ...MARK_CATEGORIES.map((c) => ({
                key: c.color as MarkFilterKey,
                label: c.label,
                swatch: c.swatch,
                hint: c.hint,
              })),
              {
                key: 'note' as MarkFilterKey,
                label: 'Notas',
                swatch: '',
                hint: 'Notas sueltas en un apartado',
              },
            ]
              .map((item) => ({
                ...item,
                count: topicAnnotations.filter((a) => markKey(a) === item.key).length,
              }))
              .filter((item) => item.count > 0 || markFilter.has(item.key))
              .map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleMarkFilter(item.key)}
                  aria-pressed={markFilter.has(item.key)}
                  title={item.hint}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                    markFilter.has(item.key)
                      ? 'border-[color:var(--sr-accent)] bg-[color:var(--sr-surface)] text-[color:var(--sr-text)]'
                      : 'border-[color:var(--sr-border)] text-[color:var(--sr-muted)]'
                  }`}
                >
                  {item.swatch ? (
                    <span className={`h-2.5 w-2.5 rounded-full ${item.swatch}`} aria-hidden="true" />
                  ) : (
                    <StickyNote size={12} aria-hidden="true" />
                  )}
                  {item.label} · {item.count}
                </button>
              ))}
          </div>
          {markFilter.size > 0 ? (
            <p className="text-[12px] text-[color:var(--sr-muted)]">
              En el texto solo se pintan las marcas elegidas. Toca «Todas» para verlas otra vez.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={exportAnnotations}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-[color:var(--sr-muted)] hover:bg-[color:var(--sr-surface)] hover:text-[color:var(--sr-text)]"
            >
              <Download size={14} aria-hidden="true" /> Exportar
            </button>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setCollapsed(new Set())}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[color:var(--sr-muted)] hover:bg-[color:var(--sr-surface)]"
              title="Desplegar todo"
            >
              <ChevronsUpDown size={14} aria-hidden="true" /> Desplegar
            </button>
            <button
              type="button"
              onClick={() => setCollapsed(new Set(markSections.flatMap((d) => [`d:${d.doc.id}`])))}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[color:var(--sr-muted)] hover:bg-[color:var(--sr-surface)]"
              title="Plegar todo"
            >
              <ChevronsDownUp size={14} aria-hidden="true" /> Plegar
            </button>
          </div>
        </div>
      ) : null}
      {annotationsLoading ? <p role="status" className="text-sm text-[color:var(--sr-muted)]">Cargando tus marcas…</p> : annotationsLoadError ? (
        <p className="text-sm text-[color:var(--sr-muted)]">No se han podido cargar tus marcas. Puedes reintentarlo desde la barra del lector.</p>
      ) : notesCount === 0 ? (
        <p className="text-sm text-[color:var(--sr-muted)]">
          Selecciona texto y elige qué es: clave, lo fallo, plazos y cifras, normas, ideas u otros. Aquí verás todo lo
          que marques en este tema, por apartados.
        </p>
      ) : notesCount > 0 && markSections.length === 0 ? (
        <p className="text-sm text-[color:var(--sr-muted)]">No hay marcas de ese tipo en este tema.</p>
      ) : null}
      {markSections.map(({ doc, total, groups }) => {
        const docKey = `d:${doc.id}`;
        const docOpen = !collapsed.has(docKey);
        return (
          <section key={doc.id} className="rounded-xl border border-[color:var(--sr-border)]">
            <button
              type="button"
              onClick={() => toggleCollapsed(docKey)}
              aria-expanded={docOpen}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]"
            >
              <ChevronRight
                size={14}
                className={`shrink-0 transition-transform ${docOpen ? 'rotate-90' : ''}`}
                aria-hidden="true"
              />
              <span className="flex-1">{DOCUMENT_KIND_LABEL[doc.kind]}</span>
              <span>{total}</span>
            </button>
            {docOpen ? (
              <div className="space-y-1 px-2 pb-2">
                {groups.map((group) => {
                  const key = `s:${doc.id}|${group.anchor}`;
                  const open = !collapsed.has(key);
                  return (
                    <div key={key}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(key)}
                          aria-expanded={open}
                          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[13px] font-bold text-[color:var(--sr-text)] hover:bg-[color:var(--sr-surface)]"
                        >
                          <ChevronRight
                            size={13}
                            className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2 min-w-0 flex-1" title={group.title}>
                            {group.title}
                          </span>
                          <span className="shrink-0 text-[11px] font-bold text-[color:var(--sr-muted)]">
                            {group.items.length}
                          </span>
                        </button>
                        {group.anchor ? (
                          <button
                            type="button"
                            onClick={() => goToSection(doc.kind, group.anchor)}
                            className="shrink-0 rounded-lg px-1.5 py-1 text-[11px] font-bold text-[color:var(--sr-accent)] hover:bg-[color:var(--sr-surface)]"
                            title="Ir al apartado"
                          >
                            Ir
                          </button>
                        ) : null}
                      </div>
                      {open ? (
                        <ul className="mt-1 space-y-1.5 pl-5">
                          {group.items.map((a) => (
                            <li key={a.id}>
                              <button
                                type="button"
                                onClick={() => goToAnnotation(a)}
                                className="w-full rounded-xl border border-[color:var(--sr-border)] p-2 text-left hover:bg-[color:var(--sr-surface)]"
                              >
                                <span className="flex items-start gap-2">
                                  {a.kind === 'note' ? (
                                    <StickyNote
                                      size={14}
                                      className="mt-0.5 shrink-0 text-[color:var(--sr-accent)]"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <span
                                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${MARK_CATEGORY[a.color ?? 'yellow'].swatch}`}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="min-w-0">
                                    <span className="block text-[10.5px] font-black uppercase tracking-wide text-[color:var(--sr-muted)]">
                                      {a.kind === 'note' ? 'Nota' : MARK_CATEGORY[a.color ?? 'yellow'].label}
                                    </span>
                                    {a.quote && a.kind !== 'note' ? (
                                      <span className="line-clamp-3 text-[13px] leading-snug text-[color:var(--sr-text)]">
                                        «{a.quote}»
                                      </span>
                                    ) : null}
                                    {a.note ? (
                                      <span className="mt-0.5 block whitespace-pre-wrap text-[13px] text-[color:var(--sr-muted)]">
                                        {a.note}
                                      </span>
                                    ) : null}
                                    {orphanIds.has(a.id) && a.documentId === document.id ? (
                                      <span className="mt-1 block text-[11px] font-semibold text-amber-600">
                                        De una versión anterior: este texto ya no está igual en la versión actual.
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );

  const glossaryPanel = (
    <GlossaryPanel
      glossary={glossary}
      loading={Boolean(topic.glossary?.current) && glossary === null}
      query={glossaryQuery}
      onQueryChange={setGlossaryQuery}
      onOpenLink={(href) => {
        const target = resolveStudyLink(href);
        if (target.type === 'document' && target.code === topic.code) {
          setPanel(isWide() ? panel : null);
          if (target.kind === document.kind && target.anchor) {
            const anchorId = target.anchor;
            // Tras cerrar el panel (cambia el ancho del texto), para que el salto no se quede corto.
            window.setTimeout(() => {
              const found = articleRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(anchorId)}"]`);
              const heading = (found?.closest('h2, h3, h4') as HTMLElement | null) ?? found;
              heading?.scrollIntoView({ block: 'start' });
              heading?.classList.add('sr-heading-flash');
              window.setTimeout(() => heading?.classList.remove('sr-heading-flash'), 1400);
            }, 80);
          } else
            onNavigate({
              code: target.code,
              kind: target.kind,
              anchor: target.anchor,
            });
        } else if (target.type === 'document' && topics.some((t) => t.code === target.code)) {
          onNavigate({
            code: target.code,
            kind: target.kind,
            anchor: target.anchor,
          });
        }
      }}
    />
  );

  const settingsPanel = (
    <div className="space-y-5 text-sm">
      <div>
        <p className="mb-2 text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">Tamaño de letra</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Letra más pequeña"
            disabled={prefs.size === 0}
            onClick={() => setPrefs({ ...prefs, size: Math.max(0, prefs.size - 1) })}
            className="h-10 w-10 rounded-xl border border-[color:var(--sr-border)] text-sm font-bold disabled:opacity-40"
          >
            A−
          </button>
          <span className="flex-1 text-center font-semibold">{FONT_SIZES[prefs.size]} px</span>
          <button
            type="button"
            aria-label="Letra más grande"
            disabled={prefs.size === FONT_SIZES.length - 1}
            onClick={() =>
              setPrefs({
                ...prefs,
                size: Math.min(FONT_SIZES.length - 1, prefs.size + 1),
              })
            }
            className="h-10 w-10 rounded-xl border border-[color:var(--sr-border)] text-lg font-bold disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">Tipo de letra</p>
        <div className="grid grid-cols-2 gap-2">
          {(['serif', 'sans'] as const).map((font) => (
            <button
              key={font}
              type="button"
              aria-pressed={prefs.font === font}
              onClick={() => setPrefs({ ...prefs, font })}
              className={`rounded-xl border px-3 py-2 ${prefs.font === font ? 'border-[color:var(--sr-accent)] font-bold text-[color:var(--sr-accent)]' : 'border-[color:var(--sr-border)]'}`}
              style={{
                fontFamily: font === 'serif' ? 'Georgia, serif' : 'Inter, system-ui, sans-serif',
              }}
            >
              {font === 'serif' ? 'Clásica' : 'Moderna'}
            </button>
          ))}
        </div>
      </div>
      <div className="hidden lg:block">
        <p className="mb-2 text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">Ancho del texto</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['normal', 'Normal'],
              ['amplio', 'Amplio'],
              ['completo', 'Completo'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={prefs.width === id}
              onClick={() => setPrefs({ ...prefs, width: id })}
              className={`rounded-xl border px-2 py-2 ${prefs.width === id ? 'border-[color:var(--sr-accent)] font-bold text-[color:var(--sr-accent)]' : 'border-[color:var(--sr-border)]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">Fondo</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['light', 'Claro', '#ffffff', '#1e293b'],
              ['sepia', 'Sepia', '#f7f2e7', '#3b3226'],
              ['dark', 'Oscuro', '#0f172a', '#e2e8f0'],
            ] as const
          ).map(([id, label, bg, fg]) => (
            <button
              key={id}
              type="button"
              aria-pressed={prefs.theme === id}
              onClick={() => setPrefs({ ...prefs, theme: id })}
              className={`rounded-xl border-2 px-2 py-2 font-semibold ${prefs.theme === id ? 'border-indigo-500' : 'border-transparent'}`}
              style={{ background: bg, color: fg }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const searchPanel = (
    <div className="space-y-3">
      <label className="block">
        <span className="sr-only">Buscar en este tema</span>
        <input
          type="search"
          autoFocus
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar en los cinco documentos del tema"
          className="w-full rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] px-3 py-2.5 text-base text-[color:var(--sr-text)] outline-none focus:border-[color:var(--sr-accent)]"
        />
      </label>
      {searchHits === null ? (
        <p className="text-sm text-[color:var(--sr-muted)]">
          Escribe al menos dos letras. No distingue tildes ni mayúsculas.
        </p>
      ) : searchHits.length === 0 ? (
        <p className="text-sm text-[color:var(--sr-muted)]">Sin resultados en este tema.</p>
      ) : (
        topic.documents.map((doc) => {
          const hits = searchHits.filter((h) => h.kind === doc.kind);
          if (!hits.length) return null;
          return (
            <section key={doc.id}>
              <h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">
                {DOCUMENT_KIND_LABEL[doc.kind]} · {hits.length}
                {hits.length >= 30 ? '+' : ''}
              </h3>
              <ul className="space-y-1.5">
                {hits.map((hit) => (
                  <li key={`${hit.kind}-${hit.n}`}>
                    <button
                      type="button"
                      onClick={() => openHit(hit)}
                      className="w-full rounded-xl border border-[color:var(--sr-border)] p-2.5 text-left text-[13px] leading-snug hover:bg-[color:var(--sr-surface)]"
                    >
                      {hit.before}
                      <mark className="rounded bg-yellow-200 px-0.5 text-slate-900">{hit.match}</mark>
                      {hit.after}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );

  const remainingMinutes = (() => {
    const total = readingMinutes(version.wordCount || 0);
    const state = docState(progress[document.id], version.id);
    return state.done ? 0 : Math.max(0, Math.round(total * (1 - Math.max(state.read, readRatio))));
  })();
  const repasoCards = useMemo(
    () => (document.kind === 'repaso' && body ? parseRepasoCards(body) : []),
    [document.kind, body],
  );
  const PANEL_TITLE = {
    toc: 'Índice',
    notes: 'Mis marcas',
    glossary: 'Glosario del tema',
    settings: 'Ajustes de lectura',
    search: 'Buscar en el tema',
  } as const;

  return (
    <div
      className={`study-reader flex flex-col ${embedded ? 'q-integrated-reader relative h-full min-h-0 min-w-0' : 'fixed inset-0 z-[60]'}${compact ? ' q-reader-editorial' : ''}`}
      ref={readerRef}
      tabIndex={-1}
      data-theme={prefs.theme}
      data-font={prefs.font}
      data-width={prefs.width}
      style={{ ['--sr-font-size' as string]: `${FONT_SIZES[prefs.size]}px` }}
      role={readerModal ? "dialog" : "region"}
      aria-modal={readerModal ? true : undefined}
      aria-label={readerTitle}
      aria-busy={body===null&&!loadError}
    >
      {goldContinuation&&anchor&&body===null&&!loadError&&<StudyReaderPending embedded={embedded}/>}
      {/* Barra superior */}
      <header
        className="study-reader-chrome z-20 border-b border-[color:var(--sr-border)]"
        style={{ background: 'var(--sr-bg)' }}
      >
        <div
          className="flex w-full items-center gap-1 px-2 pt-1.5 sm:gap-2 sm:px-5 sm:pt-2"
          style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2 text-sm font-bold hover:bg-[color:var(--sr-surface)]"
            aria-label={closeLabel ?? "Volver al temario"}
            title={`${closeLabel ?? "Volver al temario"} (Esc)`}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            <span className="hidden sm:inline">{closeLabel ? "Resultados" : "Temario"}</span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-[color:var(--sr-accent)]">
              Tema {topic.topicNumber}
              {remainingMinutes > 0 ? (
                <span className="ml-2 hidden font-bold normal-case tracking-normal text-[color:var(--sr-muted)] sm:inline">
                  · te quedan {formatMinutes(remainingMinutes)}
                </span>
              ) : null}
            </p>
            <p className="truncate text-sm font-bold sm:text-[15px]" title={displayTitle}>
              {displayTitle}
            </p>
          </div>
          <AudioTopicButton topicId={topic.id} compact />
          {onPracticeTopic ? (
            <button
              type="button"
              data-testid="study-reader-practice-topic"
              disabled={practicePending}
              aria-busy={practicePending}
              onClick={() => onPracticeTopic(topic)}
              aria-label={`Practicar preguntas del Tema ${topic.topicNumber}`}
              title={`Practicar 15 preguntas del Tema ${topic.topicNumber}`}
              className="inline-flex h-10 min-w-[2.35rem] shrink-0 flex-col items-center justify-center rounded-xl bg-indigo-600 px-1.5 text-white shadow-xs transition hover:bg-indigo-700 sm:min-w-[2.75rem] sm:flex-row sm:gap-1.5 sm:px-3"
            >
              <ClipboardList size={16} aria-hidden="true" />
              <span className="text-[10px] font-bold leading-none sm:text-xs sm:font-black">{practicePending ? "Preparando…" : "Test"}</span>
            </button>
          ) : null}
          {(
            [
              ['search', 'Buscar', Search, 'Buscar en el tema (/)', ''],
              ['toc', 'Índice', List, 'Mostrar u ocultar el índice', ''],
              ['notes', 'Marcas', NotebookPen, 'Mis marcas: subrayados y notas', ''],
              ['settings', 'Letra', Type, 'Ajustes de lectura', ''],
            ] as const
          ).map(([id, label, Icon, title, extra]) => (
            <button
              key={id}
              type="button"
              onClick={() => (id === 'toc' && isDesktop() ? toggleToc() : setPanel(panel === id ? null : id))}
              aria-label={title}
              aria-pressed={id === 'toc' && isDesktop() ? !tocHidden : panel === id}
              title={title}
              className={`relative inline-flex h-10 min-w-[2.35rem] shrink-0 flex-col items-center justify-center rounded-xl px-1 sm:min-w-[2.75rem] sm:flex-row sm:gap-1.5 sm:px-2.5 ${extra} ${
                panel === id
                  ? 'bg-[color:var(--sr-surface)] text-[color:var(--sr-accent)]'
                  : id === 'toc' && !tocHidden
                    ? 'hover:bg-[color:var(--sr-surface)] lg:bg-[color:var(--sr-surface)] lg:text-[color:var(--sr-accent)]'
                    : 'hover:bg-[color:var(--sr-surface)]'
              }`}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="text-[11px] font-bold leading-none sm:hidden">{label}</span>
              {id === 'notes' ? <span className="hidden text-sm font-bold sm:inline">Mis marcas</span> : null}
              {id === 'notes' && notesCount > 0 ? (
                <span className="absolute right-0.5 top-0.5 rounded-full bg-indigo-600 px-1.5 text-[10px] font-black text-white sm:static">
                  {notesCount}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {practiceError && <p role="alert" className="px-4 py-2 text-sm font-semibold text-rose-700">{practiceError}</p>}
        <div className="relative" data-manual-practice-host>
          <div
            ref={tabsRef}
            className="flex w-full gap-1 overflow-x-auto px-2 pb-2 pt-1 [scrollbar-width:none] sm:px-5 sm:pt-1.5 [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Partes del tema"
          >
            {topic.documents.map((doc) => {
              const selected = doc.id === document.id;
              const done = docState(progress[doc.id], doc.current?.id).done;
              return (
                <Fragment key={doc.id}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() =>
                    !selected &&
                    onNavigate({
                      code: topic.code,
                      kind: doc.kind,
                      anchor: null,
                    })
                  }
                  className={`relative shrink-0 rounded-full px-2.5 py-1.5 text-[12.5px] font-bold transition-colors sm:px-3.5 sm:text-[13px] ${
                    selected
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[color:var(--sr-surface)] text-[color:var(--sr-muted)] hover:text-[color:var(--sr-text)]'
                  }`}
                >
                  <span className="sm:hidden">{DOCUMENT_KIND_SHORT[doc.kind]}</span>
                  <span className="hidden sm:inline">{DOCUMENT_KIND_LABEL[doc.kind]}</span>
                  {done ? <Check size={13} className="ml-1 inline" aria-label="estudiado" /> : null}
                </button>
                {doc.kind==='manual'&&(onPracticeSection && document.kind==='manual' && version.status==='published' && <ManualPracticePanel topic={topic} versionId={version.id} version={version.version} toc={toc} activeHeading={activeHeading} userId={userId} pending={practicePending} manualRead={Math.max(docState(progress[document.id],version.id).read,readRatio)} onPractice={selection=>onPracticeSection(topic,selection)}/>)}
                </Fragment>
              );
            })}
            {topic.glossary?.current ? (
              <button
                type="button"
                onClick={() => setPanel(panel === 'glossary' ? null : 'glossary')}
                aria-pressed={panel === 'glossary'}
                title="Abreviaturas y términos del tema"
                className={`ml-1 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12.5px] font-bold transition-colors sm:px-3.5 sm:text-[13px] ${
                  panel === 'glossary'
                    ? 'border-[color:var(--sr-accent)] text-[color:var(--sr-accent)]'
                    : 'border-[color:var(--sr-border)] text-[color:var(--sr-muted)] hover:text-[color:var(--sr-text)]'
                }`}
              >
                <BookA size={14} aria-hidden="true" /> Glosario
              </button>
            ) : null}
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:hidden"
            style={{
              background: 'linear-gradient(to right, transparent, var(--sr-bg))',
            }}
            aria-hidden="true"
          />
        </div>
        <div className="study-reader-chrome flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[color:var(--sr-border)] px-4 py-1 text-xs text-[color:var(--sr-muted)]">
          <span role="status" aria-live="polite" data-testid="study-progress-sync">
            {version.status !== 'published' ? 'Vista previa: sin guardado de progreso' : {
              loading: 'Comprobando progreso…', ready: 'Progreso al día', pending: 'Progreso pendiente de sincronizar',
              saving: 'Guardando progreso…', saved: 'Progreso guardado', error: 'Progreso sin sincronizar',
            }[progressSync]}
          </span>
          {progressSync === 'error' && !progressLoadError && <button type="button" className="font-bold text-[color:var(--sr-accent)] underline" onClick={() => void flushProgress()}>Reintentar guardado</button>}
          {(progressLoadError || annotationsLoadError) && <>
            <span role="alert">{progressLoadError ? 'No se ha podido recuperar el progreso.' : 'No se han podido cargar tus marcas.'}</span>
            <button type="button" className="font-bold text-[color:var(--sr-accent)] underline" onClick={() => setMetadataAttempt(value => value + 1)}>Reintentar sincronización</button>
          </>}
        </div>
        <div className="h-0.5 w-full bg-transparent" aria-hidden="true">
          <div
            className="h-full bg-indigo-500 transition-[width] duration-150"
            style={{ width: `${Math.round(readRatio * 100)}%` }}
          />
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Índice lateral (escritorio) */}
        <aside
          ref={tocColumnRef}
          className={`study-reader-chrome hidden shrink-0 overflow-y-auto border-r border-[color:var(--sr-border)] px-3 py-5 ${
            tocWidth === null ? 'w-[280px] xl:w-[320px] 2xl:w-[360px]' : 'w-[var(--sr-toc-w)]'
          } ${tocHidden ? '' : 'lg:block'}`}
          style={tocWidth === null ? undefined : ({ '--sr-toc-w': `${tocWidth}px` } as React.CSSProperties)}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <p className="text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]">
              {DOCUMENT_KIND_LABEL[document.kind]}
            </p>
            <button
              type="button"
              onClick={toggleToc}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[color:var(--sr-muted)] hover:bg-[color:var(--sr-surface)] hover:text-[color:var(--sr-accent)]"
              title="Ocultar el índice"
            >
              <PanelLeftClose size={14} aria-hidden="true" />
              Ocultar
            </button>
          </div>
          {tocList}
        </aside>
        {tocHidden ? null : (
          <ColumnResizeHandle
            side="right"
            label="Anchura del índice"
            width={tocWidth}
            spec={TOC_COLUMN}
            columnRef={tocColumnRef}
            onChange={setTocWidth}
          />
        )}

        <div ref={scrollRef} data-study-reader-scroll="true" className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="study-column mx-auto w-full px-4 pb-28 pt-6 sm:px-8 sm:pt-10 lg:px-12 2xl:px-16">
            {resumeBlock ? (
              <div className="study-reader-chrome mb-6 flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
                <span>Lo dejaste a medias. ¿Sigues por donde ibas?</span>
                <span className="flex shrink-0 gap-2">
                  <button type="button" className="font-bold" onClick={() => setResumeBlock(null)}>
                    No
                  </button>
                  <button
                    type="button"
                    className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white"
                    onClick={() => {
                      scrollToBlock(resumeBlock);
                      setResumeBlock(null);
                    }}
                  >
                    Continuar
                  </button>
                </span>
              </div>
            ) : null}

            {compact ? <div className="q-reader-cover">
              <p className="q-study-kicker"><BookOpenCheck size={14} aria-hidden="true" /> Administrativo C1 · Gobierno Vasco</p>
              <h1>{readerTitle}</h1>
              <p className="q-reader-cover-meta">
                <span>{DOCUMENT_KIND_LABEL[document.kind]}</span>
                {version.wordCount ? <span>{formatMinutes(readingMinutes(version.wordCount))} de estudio</span> : null}
                {version.versionDate ? <span>Actualizado el {formatDate(version.versionDate)}</span> : null}
              </p>
            </div> : <>
              <p className="study-reader-chrome text-xs font-semibold text-[color:var(--sr-muted)]">
                {DOCUMENT_KIND_LABEL[document.kind]}
                {version.wordCount ? ` · ${formatMinutes(readingMinutes(version.wordCount))} de estudio` : ''}
                {version.versionDate ? ` · Actualizado el ${formatDate(version.versionDate)}` : ''}
              </p>
              <h1 className="mt-1 break-words font-[Inter,system-ui,sans-serif] text-lg font-black leading-tight tracking-tight sm:text-[2rem]">
                {readerTitle}
              </h1>
            </>}
            {compact && <section aria-label="Qué entra en el examen" className="study-reader-chrome q-reader-overview">
              <div className="q-reader-overview-head">
                <h2>Qué entra en el examen</h2>
                {document.kind === 'manual' && outline.length > 0 && <span>{outline.length} apartados</span>}
              </div>
              {document.kind === 'manual' && outline.length > 0 && <>
                <nav aria-label="Apartados principales">{outlineLinks(outline.slice(0, 4))}
                  {outline.length > 4 && <details><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Ver todos los apartados</summary>{outlineLinks(outline.slice(4))}</details>}
                </nav>
              </>}
              <details className="border-t border-[color:var(--sr-border)]">
                <summary className="q-reader-official">Enunciado oficial completo</summary>
                <p className="pb-2 text-sm leading-relaxed">{topic.title}</p>
              </details>
            </section>}
            {document.kind === 'manual' && (version.normativeNote || version.sourcesNote) ? (
              <details className="study-reader-chrome group mt-4 rounded-2xl border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] text-[13px] leading-relaxed sm:mt-5">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 font-bold text-[color:var(--sr-muted)] [&::-webkit-details-marker]:hidden">
                  <ChevronRight size={15} className="transition-transform group-open:rotate-90" aria-hidden="true" />
                  Normativa y fuentes
                </summary>
                <dl className="grid gap-2 px-4 pb-4">
                  {version.normativeNote ? (
                    <div>
                      <dt className="font-black text-[color:var(--sr-muted)]">Normativa de referencia</dt>
                      <dd>{version.normativeNote}</dd>
                    </div>
                  ) : null}
                  {version.sourcesNote ? (
                    <div>
                      <dt className="font-black text-[color:var(--sr-muted)]">Fuentes</dt>
                      <dd>{version.sourcesNote}</dd>
                    </div>
                  ) : null}
                </dl>
              </details>
            ) : null}
            {repasoCards.length >= 4 ? (
              <button
                type="button"
                onClick={() => setCardsOpen(true)}
                className="study-reader-chrome mt-5 flex w-full items-center gap-3 rounded-2xl border border-[color:var(--sr-accent)] bg-[color:var(--sr-surface)] px-4 py-3 text-left text-[color:var(--sr-accent)]"
              >
                <Layers size={20} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-black">
                    Practicar las {repasoCards.length} reglas en tarjetas
                  </span>
                  <span className="block text-xs">Ves el nombre de la regla, la recuerdas y compruebas.</span>
                </span>
              </button>
            ) : null}

            {needsVersionReview && version.status === 'published' && (
              <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Versión actualizada. Habías leído el {Math.round((priorProgress?.progress ?? 0) * 100)} % de una versión anterior. Tu historial se conserva; revisa el material actualizado.
              </p>
            )}
            {loadError ? (
              <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                No se ha podido cargar el documento. {loadError}
                <button
                  type="button"
                  className="ml-2 font-bold underline"
                  onClick={() => setLoadAttempt(value => value + 1)}
                >
                  Reintentar
                </button>
              </div>
            ) : body === null ? (
              <div className="mt-8 space-y-3" aria-busy="true" aria-label="Cargando">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-4 animate-pulse rounded bg-[color:var(--sr-surface)]"
                    style={{ width: `${70 + ((i * 13) % 30)}%` }}
                  />
                ))}
              </div>
            ) : (
              <article ref={articleRef} key={version.id} className={'study-prose mt-6 sm:mt-8'+(goldContinuation?' gold-flow-enter':'')} onClick={onArticleClick}>
                {document.kind === 'eskema' && atlas ? (
                  <StudyAtlas atlas={atlas} status={version.status} inlineMaster practicePending={practicePending} onPracticeRule={onPracticeSection && version.status==='published' && atlas.curriculum_key==='gv_adm_c1_2026' && topic.documents.some(d=>d.kind==='manual'&&d.current?.status==='published'&&d.current.id===atlas.source.version_id&&d.id===atlas.source.document_id) ? rule=>onPracticeSection(topic,{anchor:rule.anchor,title:'Art. '+rule.article,versionId:atlas.source.version_id,version:atlas.source.version,limit:10,mode:'ready'}) : undefined} manualCurrent={topic.documents.some(d => d.kind === 'manual' && d.id === atlas.source.document_id && d.current?.id === atlas.source.version_id)} onSelectSheet={id => articleRef.current?.querySelector(`[id="${id}"]`)?.scrollIntoView({block:'start', behavior:'smooth'})} onManual={anchor => onNavigate({code:topic.code,kind:'manual',anchor})} />
                ) : <>
                  {document.kind === 'eskema' && <div role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><strong>Vista de texto · simuladores no disponibles</strong><p>{atlasIssue??'El contenido visual no está disponible.'} Puedes consultar el texto mientras tanto.</p><button type="button" className="esk-control" onClick={()=>setLoadAttempt(v=>v+1)}>Volver a cargar vista interactiva</button></div>}
                  <MarkdownBody body={body} />
                  {compact && !goldAnchor && document.kind === 'manual' && version.status === 'published' && onPracticeSection && <InlineManualPractice
                    key={version.id} articleRef={articleRef} body={body} topic={topic} versionId={version.id} version={version.version}
                    pending={practicePending} onPractice={selection => onPracticeSection(topic, selection)} />}
                </>}
              </article>
            )}

            {body !== null ? (
              <footer className="study-reader-chrome mt-14 space-y-4 border-t border-[color:var(--sr-border)] pt-8">
                {progressSaveError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{progressSaveError}</p>}
                <button
                  type="button"
                  onClick={toggleCompleted}
                  disabled={savingCompletion || version.status !== 'published' || progressSync === 'loading' || progressLoadError}
                  aria-busy={savingCompletion}
                  className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-black transition-colors disabled:opacity-60 ${
                    isCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  <BookOpenCheck size={18} aria-hidden="true" />
                  {version.status !== 'published' ? 'Vista previa · sin guardado de progreso' : savingCompletion ? 'Guardando…' : isCompleted ? 'Estudiado · marcar como pendiente' : 'Marcar como estudiado'}
                </button>
                <div className="grid gap-2 sm:grid-cols-2">
                  {nextDocument ? (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          code: topic.code,
                          kind: nextDocument.kind,
                          anchor: null,
                        })
                      }
                      className="flex items-center justify-between rounded-2xl border border-[color:var(--sr-border)] px-4 py-3 text-left text-sm font-bold sm:col-span-2"
                    >
                      <span>
                        <span className="block text-xs font-semibold text-[color:var(--sr-muted)]">Siguiente</span>
                        {DOCUMENT_KIND_LABEL[nextDocument.kind]}
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  ) : null}
                  {previousTopic ? (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          code: previousTopic.code,
                          kind: 'manual',
                          anchor: null,
                        })
                      }
                      className="flex items-center gap-2 rounded-2xl border border-[color:var(--sr-border)] px-4 py-3 text-left text-sm font-bold"
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-[color:var(--sr-muted)]">Tema anterior</span>
                        <span className="block truncate">Tema {previousTopic.topicNumber}</span>
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextTopic ? (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          code: nextTopic.code,
                          kind: 'manual',
                          anchor: null,
                        })
                      }
                      className="flex items-center justify-end gap-2 rounded-2xl border border-[color:var(--sr-border)] px-4 py-3 text-right text-sm font-bold"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-[color:var(--sr-muted)]">Tema siguiente</span>
                        <span className="block truncate">Tema {nextTopic.topicNumber}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </footer>
            ) : null}
          </div>
        </div>

        {/* Panel lateral: índice (móvil), notas o ajustes */}
        {panel ? (
          <>
            <button
              type="button"
              aria-label="Cerrar panel"
              className={`study-reader-chrome fixed inset-0 z-30 lg:hidden ${panel === 'settings' ? 'bg-black/10' : 'bg-black/30'}`}
              onClick={() => setPanel(null)}
            />
            {panel === 'toc' ? null : (
              <ColumnResizeHandle
                side="left"
                label="Anchura del panel lateral"
                width={panelWidth}
                spec={SIDE_PANEL_COLUMN}
                columnRef={panelColumnRef}
                onChange={setPanelWidth}
              />
            )}
            <aside
              ref={panelColumnRef}
              tabIndex={-1}
              style={panelWidth === null ? undefined : ({ '--sr-panel-w': `${panelWidth}px` } as React.CSSProperties)}
              className={`study-reader-chrome fixed z-40 flex flex-col border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] shadow-2xl lg:static lg:z-auto lg:shrink-0 lg:border-l lg:shadow-none ${
                panelWidth === null ? 'lg:w-[340px] 2xl:w-[380px]' : 'lg:w-[var(--sr-panel-w)]'
              } ${
                panel === 'settings'
                  ? 'inset-x-0 bottom-0 max-h-[62vh] rounded-t-3xl border-t lg:max-h-none lg:rounded-none lg:border-t-0'
                  : 'inset-y-0 right-0 w-[min(380px,92vw)] border-l'
              } ${panel === 'toc' ? 'lg:hidden' : ''}`}
              aria-label={PANEL_TITLE[panel]}
            >
              <div
                className="flex items-center justify-between border-b border-[color:var(--sr-border)] px-4 py-3"
                style={panel === 'settings' ? undefined : { paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
              >
                <p className="text-sm font-black">{PANEL_TITLE[panel]}</p>
                <button
                  type="button"
                  onClick={() => setPanel(null)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[color:var(--sr-surface)]"
                  aria-label="Cerrar"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div
                className="min-h-0 flex-1 overflow-y-auto p-4"
                style={{
                  paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
                }}
              >
                {panel === 'toc'
                  ? tocList
                  : panel === 'notes'
                    ? notesList
                    : panel === 'glossary'
                      ? glossaryPanel
                      : panel === 'search'
                        ? searchPanel
                        : settingsPanel}
              </div>
            </aside>
          </>
        ) : null}
      </div>

      {/* GOLD stays in a compact bottom bar; the document remains the reading surface. */}
      {goldContinuation&&goldAnchor&&goldContinuation({
        topicNumber:topic.topicNumber,versionId:version.id,anchor:goldAnchor,
        onLocate:()=>locateGoldAnchor(true),
        hasRenderedTarget:()=>!!(articleRef.current&&goldReaderHeading(articleRef.current,goldAnchor))
      })}

      {/* Barra de selección */}
      {selection ? (
        <div
          className="study-reader-chrome fixed z-[70] flex max-w-[calc(100vw-16px)] flex-wrap items-center gap-0.5 rounded-2xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl"
          style={isTouch() ? toolbarStyle(null, TOOLBAR_WIDTH) : toolbarStyle(selection.rect, TOOLBAR_WIDTH)}
          onMouseDown={(e) => e.preventDefault()}
          role="toolbar"
          aria-label="Subrayar selección"
        >
          {selectionGlossary ? (
            <div className="w-full basis-full border-b border-slate-100 px-1.5 pb-1.5 text-[12.5px] leading-snug">
              <span className="font-black">
                {selectionGlossary.kind === 'abbr' ? selectionGlossary.entry.abbr : selectionGlossary.entry.term}
              </span>
              {': '}
              <span className="text-slate-600">
                {selectionGlossary.kind === 'abbr'
                  ? selectionGlossary.entry.meaning
                  : plainGlossaryText(selectionGlossary.entry.definition).slice(0, 220) +
                    (plainGlossaryText(selectionGlossary.entry.definition).length > 220 ? '…' : '')}
              </span>{' '}
              <button
                type="button"
                className="font-bold text-indigo-600"
                onClick={() => {
                  setGlossaryQuery(
                    selectionGlossary.kind === 'abbr' ? selectionGlossary.entry.abbr : selectionGlossary.entry.term,
                  );
                  window.getSelection()?.removeAllRanges();
                  setSelection(null);
                  setPanel('glossary');
                }}
              >
                Ver en el glosario
              </button>
            </div>
          ) : null}
          {MARK_CATEGORIES.map((category) => (
            <button
              key={category.color}
              type="button"
              disabled={busy}
              onClick={() => addHighlight(category.color, false)}
              className="flex w-[41px] flex-col items-center gap-0.5 rounded-lg py-0.5 hover:bg-slate-100 sm:w-[46px]"
              aria-label={`Subrayar como «${category.label}»`}
              title={`${category.label}: ${category.hint}`}
            >
              <span className={`h-6 w-6 rounded-full ${category.swatch}`} aria-hidden="true" />
              <span className="text-[9.5px] font-bold leading-none text-slate-600">{category.short}</span>
            </button>
          ))}
          <span className="mx-0.5 h-8 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            disabled={busy}
            onClick={() => addHighlight('yellow', true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
            aria-label="Subrayar y añadir nota"
            title="Añadir nota"
          >
            <MessageSquarePlus size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(selection.quote).then(() => showToast('Copiado'));
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
            aria-label="Copiar"
            title="Copiar"
          >
            <Copy size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Detalle de un subrayado */}
      {openAnnotation && openAnn ? (
        <div
          ref={annotationDialogRef}
          tabIndex={-1}
          className="study-reader-chrome fixed z-[70] w-[300px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-xl"
          style={isTouch() ? toolbarStyle(null) : toolbarStyle(openAnnotation.rect)}
          role="dialog"
          aria-label="Subrayado"
        >
          <div className="flex items-center gap-1">
            {MARK_CATEGORIES.map((category) => (
              <button
                key={category.color}
                type="button"
                onClick={() => patchAnnotation(openAnn.id, { color: category.color })}
                className={`h-7 w-7 rounded-full ${category.swatch} ${openAnn.color === category.color ? 'ring-2 ring-slate-500 ring-offset-1' : ''}`}
                aria-label={`Cambiar a «${category.label}»`}
                title={category.label}
                aria-pressed={openAnn.color === category.color}
              />
            ))}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => removeAnnotation(openAnn.id)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
              aria-label="Borrar subrayado"
              title="Borrar"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpenAnnotation(null)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
              aria-label="Cerrar"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-[11px] font-bold text-slate-500">
            {MARK_CATEGORY[openAnn.color ?? 'yellow'].label}
            {openAnn.sectionTitle ? <span className="font-semibold"> · {openAnn.sectionTitle}</span> : null}
          </p>
          {openAnnotation.editingNote ? (
            <div className="mt-2 space-y-2">
              <textarea
                autoFocus
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                rows={4}
                maxLength={20000}
                className="w-full rounded-lg border border-slate-200 p-2 text-sm"
                placeholder="Tu nota sobre este texto…"
                aria-label="Nota"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpenAnnotation({ ...openAnnotation, editingNote: false })}
                  className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      await patchAnnotation(openAnn.id, {
                        note: noteDraft.trim() || null,
                      })
                    )
                      setOpenAnnotation(null);
                  }}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-bold text-white"
                >
                  Guardar nota
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(openAnn.note ?? '');
                setOpenAnnotation({ ...openAnnotation, editingNote: true });
              }}
              className="mt-2 block w-full rounded-lg bg-slate-50 p-2 text-left text-sm hover:bg-slate-100"
            >
              {openAnn.note ? (
                <span className="whitespace-pre-wrap">{openAnn.note}</span>
              ) : (
                <span className="font-semibold text-indigo-600">+ Añadir nota</span>
              )}
            </button>
          )}
        </div>
      ) : null}

      {cardsOpen ? (
        <RepasoCards
          title={`Tema ${topic.topicNumber} · ${repasoCards.length} reglas`}
          cards={repasoCards}
          onClose={() => setCardsOpen(false)}
        />
      ) : null}

      {toast ? (
        <div
          className="study-reader-chrome pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4"
          role="status"
        >
          <span className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-lg">
            {toast}
          </span>
        </div>
      ) : null}
    </div>
  );
}
