import {describe,it,expect} from 'vitest';
import {goldJourneySteps} from './goldJourneyPresentation';
import {goldManualHeading} from './goldCoachPlan';
import type {GoldJourney} from './goldJourneyApi';
import type {GoldCoachPlan} from './goldCoachPlan';
const reading:GoldJourney={id:'j',kind:'focus',phase:'reading',focus_question_id:1,family:'GF-T01-TEST',topic_number:1,manual_version_id:'v',manual_anchor:'T01-E01-R001',question_ids:[1],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
describe('GOLD presentation is derived from real journey state',()=>{
 it('shows a proposed itinerary with reading as the next step',()=>{
  const steps=goldJourneySteps(null,{kind:'study'} as GoldCoachPlan,'coach');expect(steps.map(s=>s.status)).toEqual(['done','current','pending','pending','pending']);
 });
 it('does not imply reading has happened when opening a manual',()=>{
  const steps=goldJourneySteps(reading,null,'manual');expect(steps[1].status).toBe('current');
 });
 it('distinguishes confirmed reading from explicit deferral',()=>{
  const ready={...reading,phase:'ready' as const};
  expect(goldJourneySteps({...ready,reviewed_at:'2026-12-04'},null,'coach')[1].status).toBe('done');
  expect(goldJourneySteps({...ready,deferred_at:'2026-12-04'},null,'coach')[1].status).toBe('skipped');
 });
 it('does not show verification complete before confirmed results',()=>{
  const p={...reading,phase:'practicing' as const};expect(goldJourneySteps(p,null,'results')[3].status).toBe('current');
 });
 it('shows reinforcement rather than consolidation when the first round fails',()=>{
  const f={...reading,phase:'feedback' as const,correct_count:0,revisit_after:'2026-12-05'};expect(goldJourneySteps(f,null,'results')[4]).toMatchObject({status:'current',detail:'Nuevo refuerzo'});
 });
 it('shows a planned review only for a focused intervention with a confirmed date',()=>{
  const f={...reading,phase:'feedback' as const,correct_count:1,revisit_after:'2026-12-11'};expect(goldJourneySteps(f,null,'results')[4].status).toBe('scheduled');
  expect(goldJourneySteps({...f,kind:'mixed'},null,'results')[4].status).toBe('pending');
 });
 it('does not show a fictitious itinerary for empty or invalidated plans',()=>{
  expect(goldJourneySteps(null,{kind:'waiting'} as GoldCoachPlan,'coach')).toEqual([]);expect(goldJourneySteps({...reading,phase:'invalidated'},null,'coach')).toEqual([]);
 });
 it('extracts only the exact anchored heading and strips simple markup',()=>{
  const body='### Otro apartado <a id="T01-E01-R002"></a>\n### **La Constitución** <a id="T01-E01-R001"></a>';
  expect(goldManualHeading(body,'T01-E01-R001')).toBe('La Constitución');expect(goldManualHeading(body,'T01-E01-R003')).toBeNull();
  expect(goldManualHeading('### La Constitución `R001` <a id="T01-E01-R001"></a>','T01-E01-R001')).toBe('La Constitución');
 });
});
