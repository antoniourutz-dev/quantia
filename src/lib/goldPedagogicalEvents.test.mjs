import {describe,it,expect} from 'vitest';
import {parsePedagogicalObservationBatch as parse} from './goldPedagogicalEvents.mjs';
const e={eventId:'2a000000-0000-4000-8000-000000000001',sessionId:'session:1',surface:'test',kind:'question_exposed',questionId:'42'};
const version='30000000-0000-4000-8000-000000000001';
const bad=event=>expect(parse([event])).toEqual({ok:false,reason:'invalid_event'});
describe('APRENDIZAJE-02.7 client observation contract',()=>{
 it('accepts a minimal exposure without adding evidence flags',()=>expect(parse([e])).toEqual({ok:true,events:[e]}));
 it('rejects client supplied owner, authorization or evidence fields',()=>{
  for(const key of ['userId','curriculum','origin','receivedAt','confirmed','novelty','assistance','isCorrect','purpose','objectiveId','independenceKey','gapVerified','retentionAnchorAt','policyVersion','sourceVersionId','revisionId'])bad({...e,[key]:'spoof'});
 });
 it('rejects content and personal free text',()=>{for(const key of ['text','question','solution','notes','chat','email','payload'])bad({...e,[key]:'data'});});
 it('requires valid bounded opaque identifiers',()=>{
  for(const extra of [{eventId:'bad'},{eventId:e.eventId+'\n'},{sessionId:''},{sessionId:'id\n'},{sessionId:'x'.repeat(201)},{questionId:'a b'},{questionId:null},{attemptId:'bad'}])bad({...e,...extra});
 });
 it('requires a canonical question identity for attempt-bound and question events',()=>{
  const {questionId,...noQuestion}=e;
  bad(noQuestion);bad({...noQuestion,kind:'review_started',attemptId:version});
 });
 it('accepts canonical selected option only on first answer or answer change',()=>{
  for(const kind of ['first_answer','answer_changed']){
   bad({...e,kind});bad({...e,kind,selectedOption:'A'});bad({...e,kind,selectedOption:'e'});
   expect(parse([{...e,kind,selectedOption:'b'}]).ok).toBe(true);
  }
  bad({...e,selectedOption:'a'});
 });
 it('requires both manual version and anchor for study events',()=>{
  const manual={eventId:e.eventId,sessionId:'s',surface:'study',kind:'manual_section_viewed'};
  bad(manual);bad({...manual,manualVersionId:version});bad({...manual,manualAnchor:'T30-E01-R001'});
  expect(parse([{...manual,manualVersionId:version,manualAnchor:'T30-E01-R001'}]).ok).toBe(true);
 });
 it('requires tutor scope but never stores tutor text',()=>{
  const tutor={eventId:e.eventId,sessionId:'s',surface:'tutor',kind:'tutor_assistance'};
  bad(tutor);
  expect(parse([{...tutor,questionId:'42'}]).ok).toBe(true);
  expect(parse([{...tutor,manualVersionId:version,manualAnchor:'T30-E01-R001'}]).ok).toBe(true);
 });
 it('keeps canonical UTC timestamps explicitly client-reported',()=>{
  expect(parse([{...e,clientOccurredAt:'2026-12-07T10:00:00.000Z'}]).ok).toBe(true);
  for(const clientOccurredAt of ['2026-02-30T00:00:00.000Z','2026-12-07','not-a-date','2026-12-07T10:00:00+01:00'])bad({...e,clientOccurredAt});
 });
 it('deduplicates exact retries and rejects conflicting UUID payloads',()=>{
  expect(parse([e,{...e,eventId:e.eventId.toUpperCase()}])).toEqual({ok:true,events:[e]});
  expect(parse([e,{...e,questionId:'43'}])).toEqual({ok:false,reason:'conflicting_event_id'});
 });
 it('bounds batch size and rejects malformed payloads atomically',()=>{
  for(const raw of [null,{},[],Array.from({length:101},()=>e)])expect(parse(raw)).toEqual({ok:false,reason:'invalid_batch'});
  expect(parse([e,{...e,kind:'invented'}])).toEqual({ok:false,reason:'invalid_event'});
 });
 it('rejects unknown kinds and surfaces',()=>{bad({...e,kind:'unknown'});bad({...e,surface:'unknown'});});
});
