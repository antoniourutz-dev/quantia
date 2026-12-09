import {describe,it,expect} from 'vitest';
import {isExactRecordedReplay} from '../../supabase/functions/_shared/syncAttemptDeduplication';
const a={question_id:'1',answered_at:'2026-01-01T10:00:00Z',selected_option:'a',correct_option:'a',is_correct:true,answer_presentation:{version:3,provenance:'recorded',sourceKey:'1:abcd',order:['b','a','c','d']}};
const b={...a,question_id:'2',selected_option:'b',is_correct:false};
const summary={total:2,score:1};
describe('exact recorded session replay',()=>{
 it('accepts the full immutable evidence and normalizes timestamp format',()=>expect(isExactRecordedReplay([b,{...a,answered_at:'2026-01-01T10:00:00.000Z'}],[a,b],summary)).toBe(true));
 it('rejects partial replay and inconsistent historical summaries',()=>{expect(isExactRecordedReplay([a],[a,b],summary)).toBe(false);expect(isExactRecordedReplay([a,b],[a,b],{total:1,score:1})).toBe(false)});
 it('rejects altered grading or selected answer',()=>expect(isExactRecordedReplay([{...a,selected_option:'c'},b],[a,b],summary)).toBe(false));
 it('rejects changed order or duplicate payload keys',()=>{expect(isExactRecordedReplay([{...a,answer_presentation:{...a.answer_presentation,order:['a','b','c','d']}},b],[a,b],summary)).toBe(false);expect(isExactRecordedReplay([a,a],[a,b],summary)).toBe(false)});
});
