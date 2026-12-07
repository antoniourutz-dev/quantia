import type { Question } from '../types';
import type { PracticeMode } from '../types';
import { supabase } from './supabaseClient';
import {emptyObservation,normalizeObservation,addObservationSupport,addObservationSelection,clearObservationSelection,submitObservationSelection,isObservationScope,type ClientLearningObservation,type ObservationSupport} from './goldObservation.mjs';

const STORAGE_PREFIX = 'quantia.question_activity.v1';
const MAX_EVENTS = 20000;
const SYNC_BATCH_SIZE = 100;
const SYNC_DELAY_MS = 500;
const ACTIVE_VIEW_RETENTION_MS = 24 * 60 * 60 * 1000;
// Deliberately off unless the reviewed schema and pilot are ready. No runtime mastery credit.
const observationEnabled = () => import.meta.env.VITE_GOLD_OBSERVATION_SHADOW === 'true';

export type QuestionActivityEvent = {
  eventId: string;
  sessionId: string;
  surface: 'test' | 'mistake-review' | 'study' | 'question-bank' | 'legacy-local';
  mode: PracticeMode | 'study' | 'question-bank' | null;
  questionId: string;
  questionNumber: number | null;
  scope: Question['syllabus'];
  text: string;
  viewedAt: string;
  answeredAt: string | null;
  isCorrect: boolean | null;
  pending: boolean;
  learningObservation?: ClientLearningObservation;
};

export type ActivityContext = { userId: string; curriculum: string };
type ViewInput = ActivityContext & {
  eventId: string;
  sessionId: string;
  surface: QuestionActivityEvent['surface'];
  mode: QuestionActivityEvent['mode'];
  question: Question;
};

const scheduledSyncs = new Map<string, ReturnType<typeof setTimeout>>();
const runningSyncs = new Map<string, Promise<void>>();

const storageKey = ({ userId, curriculum }: ActivityContext) =>
  `${STORAGE_PREFIX}:${encodeURIComponent(userId)}:${encodeURIComponent(curriculum)}`;

const readEvents = (context: ActivityContext): QuestionActivityEvent[] => {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey(context)) ?? '[]') as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const raw = item as Partial<QuestionActivityEvent>;
      if (!raw.eventId || !raw.questionId || !raw.sessionId || !raw.viewedAt) return [];
      if (raw.scope !== 'common' && raw.scope !== 'specific') return [];
      return [{
        eventId: raw.eventId,
        sessionId: raw.sessionId,
        surface: raw.surface ?? 'legacy-local',
        mode: raw.mode ?? null,
        questionId: raw.questionId,
        questionNumber: typeof raw.questionNumber === 'number' ? raw.questionNumber : null,
        scope: raw.scope,
        text: raw.text ?? '',
        viewedAt: raw.viewedAt,
        answeredAt: raw.answeredAt ?? (raw.isCorrect == null ? null : raw.viewedAt),
        isCorrect: typeof raw.isCorrect === 'boolean' ? raw.isCorrect : null,
        pending: raw.pending !== false,
        ...(normalizeObservation(raw.learningObservation) ? {learningObservation:normalizeObservation(raw.learningObservation)!} : {}),
      } satisfies QuestionActivityEvent];
    });
  } catch {
    return [];
  }
};

const toCloudRow = (context: ActivityContext, event: QuestionActivityEvent, includeObservation=observationEnabled()) => ({
  event_id: event.eventId,
  user_id: context.userId,
  curriculum: context.curriculum,
  session_id: event.sessionId,
  surface: event.surface,
  mode: event.mode,
  question_id: event.questionId,
  question_number: event.questionNumber,
  question_scope: event.scope,
  viewed_at: event.viewedAt,
  answered_at: event.answeredAt,
  is_correct: event.isCorrect,
  ...(includeObservation&&event.learningObservation?{learning_observation_v1:event.learningObservation}:{}),
});

const eventVersion = (event: QuestionActivityEvent) =>
  `${event.isCorrect ?? 'unanswered'}:${event.answeredAt ?? ''}:${JSON.stringify(event.learningObservation??null)}`;

const compactDurableEvents = (events: QuestionActivityEvent[], now = Date.now()) => {
  const activeViewCutoff = now - ACTIVE_VIEW_RETENTION_MS;
  return events.filter((event) => {
    if (event.pending) return true;
    if (event.isCorrect != null) return false;
    const viewedAt = Date.parse(event.viewedAt);
    return Number.isFinite(viewedAt) && viewedAt >= activeViewCutoff;
  });
};

export const syncQuestionActivity = async (context: ActivityContext): Promise<void> => {
  const key = storageKey(context);
  const running = runningSyncs.get(key);
  if (running) return running;

  const sync = (async () => {
    const stored = readEvents(context);
    const compacted = compactDurableEvents(stored);
    if (compacted.length !== stored.length) writeEvents(context, compacted);

    let pending = readEvents(context).filter((event) => event.pending).slice(0, SYNC_BATCH_SIZE);
    while (pending.length > 0) {
      const versions = new Map(pending.map((event) => [event.eventId, eventVersion(event)]));
      const includeObservation=observationEnabled()&&pending.some(event=>event.learningObservation);
      let {error}=await supabase.from('user_question_activity')
        .upsert(pending.map(event=>toCloudRow(context,event,includeObservation)),{onConflict:'event_id'});
      // A rollout with a stale PostgREST schema must not break ordinary scores.
      // Only a specific missing telemetry column is eligible for legacy retry.
      // The unpersisted shadow report is not evidence; other errors retain the queue.
      if(includeObservation&&error&&['PGRST204','42703'].includes(error.code)&&error.message.includes('learning_observation_v1')){
        ({error}=await supabase.from('user_question_activity')
          .upsert(pending.map(event=>toCloudRow(context,event,false)),{onConflict:'event_id'}));
      }
      if(error)throw error;

      const latest = readEvents(context);
      let changed = false;
      const next = latest.flatMap((event) => {
        const syncedVersion = versions.get(event.eventId);
        if (!syncedVersion || eventVersion(event) !== syncedVersion || !event.pending) return [event];
        changed = true;
        if (event.isCorrect != null) return [];
        return [{ ...event, pending: false }];
      });
      if (changed) {
        const persisted = writeEvents(context, compactDurableEvents(next));
        if (!persisted) {
          break;
        }
      }
      const nextPending = readEvents(context).filter((event) => event.pending).slice(0, SYNC_BATCH_SIZE);
      // A newer selection or support signal can arrive while the previous
      // payload is in flight. Its version was intentionally not acknowledged.
      // Continue with new work; break only if there is no progress to make.
      if (!changed && nextPending.every(event => versions.get(event.eventId) === eventVersion(event))) break;
      pending = nextPending;
    }
  })().finally(() => runningSyncs.delete(key));

  runningSyncs.set(key, sync);
  return sync;
};

const scheduleSync = (context: ActivityContext) => {
  if (typeof window === 'undefined') return;
  const key = storageKey(context);
  const current = scheduledSyncs.get(key);
  if (current) clearTimeout(current);
  scheduledSyncs.set(key, setTimeout(() => {
    scheduledSyncs.delete(key);
    void syncQuestionActivity(context).catch(() => {
      // El evento sigue pendiente en local y se reintentará más adelante.
    });
  }, SYNC_DELAY_MS));
};

const writeEvents = (context: ActivityContext, events: QuestionActivityEvent[]): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    if (events.length === 0) {
      window.localStorage.removeItem(storageKey(context));
    } else {
      window.localStorage.setItem(storageKey(context), JSON.stringify(events.slice(-MAX_EVENTS)));
    }
    window.dispatchEvent(new CustomEvent('quantia:question-activity-changed'));
    return true;
  } catch {
    // El seguimiento no debe interrumpir una sesión si el navegador bloquea el almacenamiento.
    return false;
  }
};

const onlineContexts = new Map<string, ActivityContext>();
let onlineListenerAttached = false;

const ensureOnlineSyncListener = (context: ActivityContext) => {
  if (typeof window === 'undefined') return;
  onlineContexts.set(storageKey(context), context);
  if (onlineListenerAttached) return;
  onlineListenerAttached = true;
  window.addEventListener('online', () => {
    for (const ctx of onlineContexts.values()) {
      void syncQuestionActivity(ctx).catch(() => {
        // Retry on next online cycle or page load
      });
    }
  });
};

export const recordQuestionView = (input: ViewInput) => {
  ensureOnlineSyncListener(input);
  const events = readEvents(input);
  if (events.some((event) => event.eventId === input.eventId)) return;
  events.push({
    eventId: input.eventId,
    sessionId: input.sessionId,
    surface: input.surface,
    mode: input.mode,
    questionId: input.question.id,
    questionNumber: input.question.number,
    scope: input.question.syllabus,
    text: '',
    viewedAt: new Date().toISOString(),
    answeredAt: null,
    isCorrect: null,
    pending: true,
    ...(observationEnabled()&&isObservationScope(input.curriculum,input.surface)&&input.question.practiceSource!=='official'&&!input.question.auditIncident
      ? {learningObservation:addObservationSupport(emptyObservation(),input.surface==='mistake-review'?['mistake_review']:[])!}:{}),
  });
  writeEvents(input, events);
  scheduleSync(input);
};

type ObservationContext=ActivityContext & {eventId:string;questionId:string};
// Only mutate a matching existing occurrence. Never create an authoritative
// first response from a resume, a final score or an old row.
function updateObservation(context:ObservationContext,update:(value:ClientLearningObservation)=>ClientLearningObservation|null){
  if(!observationEnabled())return;
  const events=readEvents(context);
  const index=events.findIndex(e=>e.eventId===context.eventId&&e.questionId===context.questionId);
  const event=events[index];
  if(!event?.learningObservation||event.isCorrect!==null)return;
  const next=update(event.learningObservation);
  if(!next||JSON.stringify(next)===JSON.stringify(event.learningObservation))return;
  events[index]={...event,learningObservation:next,pending:true};
  writeEvents(context,events);scheduleSync(context);
}
export const recordQuestionSupport=(context:ObservationContext & {signals:readonly ObservationSupport[]})=>
  updateObservation(context,o=>addObservationSupport(o,context.signals));
export const recordQuestionSelection=(context:ObservationContext & {option:string;at:string;signals?:readonly ObservationSupport[]})=>
  updateObservation(context,o=>addObservationSelection(o,context.option,context.at,context.signals));
export const recordQuestionClear=(context:ObservationContext)=>updateObservation(context,clearObservationSelection);

export const recordQuestionAnswer = (
  context: ActivityContext & { eventId: string; isCorrect: boolean; selectedOption?:string; selectionAt?:string },
) => {
  const events = readEvents(context);
  const index = events.findIndex((event) => event.eventId === context.eventId);
  if (index < 0) return;
  events[index] = {
    ...events[index],
    answeredAt: new Date().toISOString(),
    isCorrect: context.isCorrect,
    ...(observationEnabled()&&events[index].learningObservation&&context.selectedOption&&context.selectionAt
      ? {learningObservation:submitObservationSelection(events[index].learningObservation,context.selectedOption,context.selectionAt)??events[index].learningObservation}:{}),
    pending: true,
  };
  writeEvents(context, events);
  scheduleSync(context);
};

export const getQuestionActivity = (context: ActivityContext) => readEvents(context);

export const getPendingQuestionActivity = (context: ActivityContext) =>
  readEvents(context).filter((event) => event.pending);
