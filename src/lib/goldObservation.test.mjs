import {describe,it,expect} from 'vitest';
import {emptyObservation,normalizeObservation,addObservationSupport,addObservationSelection,clearObservationSelection,submitObservationSelection,isObservationScope} from './goldObservation.mjs';
const a='2026-12-07T10:00:00.000Z',b='2026-12-07T10:01:00.000Z';
describe('client observation: untrusted, not objective evidence',()=>{
 it('starts without inventing a response',()=>{expect(emptyObservation().firstSelection).toBe(null);expect(emptyObservation().submittedSelection).toBe(null);});
 it('preserves canonical first selection after changing and submitting',()=>{
   let o=addObservationSelection(emptyObservation(),'b',a);
   o=addObservationSelection(o,'d',b);
   o=submitObservationSelection(o,'d',b);
   expect(o.firstSelection).toEqual({option:'b',at:a});expect(o.submittedSelection).toEqual({option:'d',at:b});expect(o.selectionChanged).toBe(true);
 });
 it('preserves a cleared first selection without recording a final answer',()=>{
   let o=clearObservationSelection(addObservationSelection(emptyObservation(),'a',a));
   expect(o.firstSelection.option).toBe('a');expect(o.clearedAfterSelection).toBe(true);expect(o.submittedSelection).toBe(null);
 });
 it('does not turn a resumed submission into a first response',()=>{
   const o=submitObservationSelection(emptyObservation(),'c',b);expect(o.firstSelection).toBe(null);expect(o.submittedSelection.option).toBe('c');
 });
 it('records only known support signals and does not add later ones before the first selection',()=>{
   let o=addObservationSupport(emptyObservation(),['saved_note_opened','saved_note_opened','arbitrary']);
   o=addObservationSelection(o,'b',a,['saved_marks_visible']);
   o=addObservationSupport(o,['mistake_review']);
   expect(o.supportSignals).toEqual(['saved_marks_visible','saved_note_opened']);
 });
 it('removes all unsupported fields including asserted novelty and proof',()=>{
   const o=normalizeObservation({...emptyObservation(),confirmed:true,novelty:'verified_unseen',assistance:'none',purpose:'transfer',revisionId:'forged',supportSignals:['arbitrary']});
   expect(o).toEqual(emptyObservation());
 });
 it('rejects invalid selection dates and noncanonical options',()=>{
   for(const [option,date] of [['B',a],['e',a],['a','bad'],['a','2026-02-30T12:00:00.000Z']])expect(addObservationSelection(emptyObservation(),option,date).firstSelection).toBe(null);
 });
 it('does not reconstruct a legacy observation or a missing queue record',()=>{
   expect(normalizeObservation(undefined)).toBe(null);expect(addObservationSelection(null,'a',a)).toBe(null);
 });
 it('limits the pilot to C1 test and correction surfaces',()=>{
   expect(isObservationScope('gv_adm_c1_2026','test')).toBe(true);
   expect(isObservationScope('gv_adm_c1_2026','mistake-review')).toBe(true);
   expect(isObservationScope('gv_adm_c1_2026','study')).toBe(false);
   expect(isObservationScope('other','test')).toBe(false);
 });
 it('is idempotent on repeated selection and submission',()=>{
   const o=submitObservationSelection(addObservationSelection(emptyObservation(),'a',a),'a',a);
   expect(submitObservationSelection(o,'a',a)).toEqual(o);
   expect(addObservationSelection(o,'a',a)).toEqual(o);
 });
});
