import {describe,it,expect,vi} from 'vitest';
import {GoldLearningContinuity} from './goldLearningContinuity';
import type {GoldJourney} from './goldJourneyApi';
const j:GoldJourney={id:'j',kind:'focus',phase:'reading',focus_question_id:1,family:'GF-T01-test',topic_number:1,manual_version_id:'v',manual_anchor:'T01-E01-R001',question_ids:[1],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null,objective_label:'Objetivo'};
describe('GOLD authenticated-shell continuity',()=>{
 it('preserves the current itinerary across surfaces, retaining its exact published label',()=>{
  const c=new GoldLearningContinuity();c.remember(j);c.remember({...j,phase:'ready',objective_label:undefined});
  expect(c.snapshot()).toMatchObject({id:'j',phase:'ready',objective_label:'Objetivo'});
 });
 it('does not reuse a label from a different anchor or version',()=>{
  const c=new GoldLearningContinuity();c.remember(j);
  expect(c.remember({...j,manual_anchor:'T01-E01-R002',objective_label:undefined})?.objective_label).toBeUndefined();
 });
 it('isolates controller scopes and rejects obsolete updates after clear',()=>{
  const c=new GoldLearningContinuity(),other=new GoldLearningContinuity(),g=c.generation();c.remember(j,g);c.clear();
  expect(c.remember(j,g)).toBeNull();expect(c.snapshot()).toBeNull();expect(other.snapshot()).toBeNull();
 });
 it('coalesces repeated module preparation',async()=>{
  const c=new GoldLearningContinuity(),load=vi.fn().mockResolvedValue({});
  await Promise.all([c.prepare('manual',load),c.prepare('manual',load)]);await c.prepare('manual',load);expect(load).toHaveBeenCalledTimes(1);
 });
 it('retries failed imports instead of keeping a rejected promise',async()=>{
  const c=new GoldLearningContinuity(),load=vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({});
  await expect(c.prepare('practice',load)).rejects.toThrow('offline');await expect(c.prepare('practice',load)).resolves.toBeUndefined();expect(load).toHaveBeenCalledTimes(2);
 });
});

describe('GL-TEMA-03 study preference continuity',()=>{
 it('retains the chosen topic across controller refresh and resets to the integral route explicitly',()=>{
  const c=new GoldLearningContinuity();localStorage.clear();
  try{
   expect(c.studyTopic('u1')).toBeNull();
   expect(c.selectStudyTopic('u1',30)).toBe(true);
   c.remember(j);c.clear();
   expect(c.studyTopic('u1')).toBe(30);
   expect(new GoldLearningContinuity().studyTopic('u1')).toBe(30);
   expect(c.studyTopic('u2')).toBeNull();
   expect(c.selectStudyTopic('u1',35)).toBe(false);
   expect(c.studyTopic('u1')).toBe(30);
   expect(c.selectStudyTopic('u1',null)).toBe(true);
   expect(new GoldLearningContinuity().studyTopic('u1')).toBeNull();
  }finally{localStorage.clear();}
 });
});

describe('GL-TEMA-04 detail preference',()=>{
 it('migrates the former numeric preference and isolates saved detail per account',()=>{
   const key='kuantia.gold-learning.scope.v1:gv_adm_c1_2026:u1';localStorage.clear();
   try{
     localStorage.setItem(key,'30');
     const c=new GoldLearningContinuity();expect(c.studySelection('u1')).toEqual({topicNumber:30});
     const selection={topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'};
     expect(c.selectStudySelection('u1',selection)).toBe(true);
     c.clear();expect(new GoldLearningContinuity().studySelection('u1')).toEqual(selection);
     expect(c.studySelection('u2')).toEqual({topicNumber:null});
     expect(c.selectStudySelection('u1',{...selection,anchor:'T11-E01-R002'})).toBe(false);
     expect(c.studySelection('u1')).toEqual(selection);
     c.selectStudyTopic('u1',11);expect(new GoldLearningContinuity().studySelection('u1')).toEqual({topicNumber:11});
   }finally{localStorage.clear();}
 });
});

describe('GL-TEMA-06 review preference',()=>{
 it('preserves global review and an explicitly entered valid exam date without altering the journey',()=>{
   localStorage.clear();
   try{
     const c=new GoldLearningContinuity(),selection={topicNumber:null,reviewOnly:true as const,examDay:'2027-01-15'};
     c.remember(j);expect(c.selectStudySelection('u1',selection)).toBe(true);
     expect(c.snapshot()).toEqual(j);expect(new GoldLearningContinuity().studySelection('u1')).toEqual(selection);
     expect(c.selectStudySelection('u1',{...selection,examDay:'2027-02-30'})).toBe(false);
     expect(c.studySelection('u2')).toEqual({topicNumber:null});
     c.clear();expect(c.studySelection('u1')).toEqual(selection);
   }finally{localStorage.clear();}
 });
});
