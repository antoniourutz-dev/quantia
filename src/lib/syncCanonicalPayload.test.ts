import {describe,it,expect} from 'vitest';
import {parseSyncPracticeSessionPayload} from '../../supabase/functions/_shared/syncPracticePayload';
import {isExactRecordedReplay} from '../../supabase/functions/_shared/syncAttemptDeduplication';
const a={question_id:'1',answered_at:'2026-01-01T10:00:00Z',selected_option:'c',correct_option:'a',is_correct:false,changed_answer:true,changed_from_correct:true};
const parse=(attempt:Record<string,unknown>)=>parseSyncPracticeSessionPayload({curriculum:'gv_adm_c1_2026',session:{id:'s',mode:'random',title:'QA',startedAt:'2026-01-01T09:00:00Z'},attempts:[attempt]});
describe('canonical sync evidence',()=>{
 it('preserves true and false change evidence and unknown legacy values',()=>{
  for(const flag of [true,false,null]){const r=parse({...a,changed_from_correct:flag});expect(r.ok).toBe(true);if(r.ok)expect(r.value.attempts[0].changed_from_correct).toBe(flag)}
 });
 it('rejects missing and malformed correct keys rather than assuming a',()=>{for(const key of [null,undefined,'e',''])expect(parse({...a,correct_option:key}).ok).toBe(false)});
 it('distinguishes unanswered from malformed selection',()=>{expect(parse({...a,selected_option:null}).ok).toBe(true);expect(parse({...a,selected_option:'x'}).ok).toBe(false)});
 it('rejects inconsistent or non-boolean answer change telemetry',()=>{expect(parse({...a,changed_answer:false}).ok).toBe(false);expect(parse({...a,changed_from_correct:'false'}).ok).toBe(false)});
 it('rejects altered recorded telemetry but allows unknown legacy telemetry',()=>{
  expect(isExactRecordedReplay([{...a,changed_from_correct:false}],[a],{score:0,total:1})).toBe(false);
  expect(isExactRecordedReplay([a],[{...a,changed_from_correct:null}],{score:0,total:1})).toBe(true);
 });
});
