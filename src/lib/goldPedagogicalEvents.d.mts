export type PedagogicalEventKind='question_exposed'|'first_answer'|'answer_changed'|'hint_opened'|'solution_viewed'|'manual_section_viewed'|'tutor_assistance'|'review_started';
export type PedagogicalSurface='test'|'question-bank'|'mistake-review'|'study'|'tutor'|'case'|'assessment';
export interface PedagogicalObservation {
 eventId:string;sessionId:string;surface:PedagogicalSurface;kind:PedagogicalEventKind;
 attemptId?:string;questionId?:string;manualVersionId?:string;manualAnchor?:string;
 selectedOption?:'a'|'b'|'c'|'d';legacyActivityEventId?:string;clientOccurredAt?:string;
}
export type PedagogicalObservationBatchResult=
 | {ok:true;events:PedagogicalObservation[]}
 | {ok:false;reason:'invalid_batch'|'invalid_event'|'conflicting_event_id'};
export const PEDAGOGICAL_EVENT_CONTRACT:Readonly<{version:string;maxBatch:number;kinds:readonly PedagogicalEventKind[];surfaces:readonly PedagogicalSurface[]}>;
export function parsePedagogicalObservationBatch(raw:unknown):PedagogicalObservationBatchResult;
