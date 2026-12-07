import {describe,it,expect} from 'vitest';
import {createTestPedagogicalCapture,createPedagogicalObservationService} from './goldTestPedagogicalCapture.mjs';
const date='2026-12-07T10:00:00.000Z';
const ids=()=>{let n=0;return ()=> '2a000000-0000-4000-8000-'+String(++n).padStart(12,'0');};
const fixture=(extra={})=>{
 const events=[];const capture=createTestPedagogicalCapture({sessionId:'s1',emit:e=>events.push(e),uuid:ids(),now:()=>date,...extra});
 return {capture,events,kinds:()=>events.map(e=>e.kind)};
};
const ctx={userId:'owner1',curriculum:'gv_adm_c1_2026',sessionId:'s1'};
const event=(n,sessionId='s1')=>({eventId:'2a000000-0000-4000-8000-'+String(n).padStart(12,'0'),sessionId,surface:'test',kind:'question_exposed',questionId:'42'});
const drain=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};

describe('APRENDIZAJE-02.7C test capture',()=>{
 it('records the exposure, accepted first choice and automatically revealed solution in order',()=>{
  const {capture,events,kinds}=fixture();
  capture.expose('q1','test');capture.answer('q1','test','b');capture.solution('q1','test');
  expect(kinds()).toEqual(['question_exposed','first_answer','solution_viewed']);
  expect(events[1].selectedOption).toBe('b');
  expect(Object.keys(events[1]).sort()).toEqual(['eventId','sessionId','surface','kind','questionId','selectedOption','clientOccurredAt'].sort());
 });
 it('deduplicates effects, repeated selections and visible solutions',()=>{
  const {capture,kinds}=fixture();
  capture.expose('q1','test');capture.expose('q1','test');
  capture.answer('q1','test','a');capture.answer('q1','test','a');
  capture.solution('q1','test');capture.solution('q1','test');
  expect(kinds()).toEqual(['question_exposed','first_answer','solution_viewed']);
 });
 it('records a return visit without inventing another first response',()=>{
  const {capture,kinds}=fixture();
  capture.answer('q1','test','a');capture.expose('q2','test');
  capture.expose('q1','test','a');capture.solution('q1','test');
  expect(kinds()).toEqual(['question_exposed','first_answer','question_exposed','question_exposed','solution_viewed']);
 });
 it('observes changes and a reselection after clearing even to the same option',()=>{
  const {capture,events,kinds}=fixture();
  capture.answer('q1','test','a');capture.answer('q1','test','b','a');
  capture.clear('q1','test','b');capture.answer('q1','test','b');
  expect(kinds()).toEqual(['question_exposed','first_answer','answer_changed','answer_changed']);
  expect(events.filter(e=>e.selectedOption).map(e=>e.selectedOption)).toEqual(['a','b','b']);
 });
 it('omits ambiguous first responses in resumed attempts without inventing exposure history',()=>{
  const {capture,kinds}=fixture({resumed:true});
  capture.answer('q1','test','b');capture.answer('q1','test','c','b');
  expect(kinds()).toEqual(['question_exposed','answer_changed']);
 });
 it('does not turn a restored choice into a fresh response',()=>{
  const {capture,kinds}=fixture({resumed:true});
  capture.expose('q1','test','a');capture.answer('q1','test','b','a');
  expect(kinds()).toEqual(['question_exposed','answer_changed']);
 });
 it('keeps review context distinct and never calls it novel',()=>{
  const {capture,events,kinds}=fixture();
  capture.answer('q1','test','a');capture.reviewStarted();capture.answer('q1','mistake-review','b');
  expect(kinds()).toEqual(['question_exposed','first_answer','review_started','question_exposed','first_answer']);
  expect(events.slice(2).every(e=>e.surface==='mistake-review'&&!('novelty' in e))).toBe(true);
 });
 it('logs only the hint indicator, never its note or text',()=>{
  const {capture,events,kinds}=fixture();capture.hint('q1','test');capture.hint('q1','test');
  expect(kinds()).toEqual(['question_exposed','hint_opened']);
  expect(Object.keys(events[1]).sort()).toEqual(['eventId','sessionId','surface','kind','questionId','clientOccurredAt'].sort());
 });
 it('resets the visit after closing the rendered surface',()=>{
  const {capture,kinds}=fixture();capture.expose('q1','test');capture.hide();capture.expose('q1','test');
  expect(kinds()).toEqual(['question_exposed','question_exposed']);
 });
 it('does not throw when IDs, timestamps or the sink are unavailable',()=>{
  for(const extra of [{uuid:()=>{throw Error('offline')}},{uuid:()=> 'bad'},{now:()=> 'bad'},{emit:()=>{throw Error('failed')}}]){
   const {capture,events}=fixture(extra);capture.answer('q1','test','a');capture.solution('q1','test');expect(events.length).toBe(0);
  }
 });
});

describe('APRENDIZAJE-02.7C opt-in transport adapter',()=>{
 it('does not send synchronously and submits only after authorization',async()=>{
  const sent=[],checks=[];const svc=createPedagogicalObservationService({authorize:c=>{checks.push(c);return true;},send:(c,b)=>sent.push([c,b])});
  svc.record(ctx,event(1));svc.record(ctx,event(2));
  expect(sent.length).toBe(0);await drain();
  expect(checks).toEqual([ctx]);expect(sent).toEqual([[ctx,[event(1),event(2)]]]);svc.close();
 });
 it('separates owners and sessions and rejects events for another session',async()=>{
  const sent=[];const c2={...ctx,userId:'owner2',sessionId:'s2'};
  const svc=createPedagogicalObservationService({authorize:c=>c.userId==='owner2',send:(c,b)=>sent.push([c,b])});
  svc.record(ctx,event(1));svc.record(c2,event(2,'s2'));svc.record(c2,event(3));
  await drain();expect(sent).toEqual([[c2,[event(2,'s2')]]]);svc.close();
 });
 it('never sends if authorization fails or the service is closed before authorization resolves',async()=>{
  const sent=[];let resolve;
  const svc=createPedagogicalObservationService({authorize:()=>new Promise(r=>{resolve=r;}),send:(c,b)=>sent.push([c,b])});
  svc.record(ctx,event(1));await drain();svc.close();resolve(true);await drain();
  expect(sent.length).toBe(0);
 });
 it('bounds queues and batches and does not retain failed sends',async()=>{
  const sent=[];const svc=createPedagogicalObservationService({authorize:()=>true,maxPending:120,send:(c,b)=>{sent.push(b.length);throw Error('offline');}});
  for(let n=1;n<=150;n++)svc.record(ctx,event(n));
  await drain();expect(sent).toEqual([100,20]);
  await drain();expect(sent).toEqual([100,20]);svc.close();
 });
 it('rejects forged fields and conflicting UUID payloads before sending',async()=>{
  const sent=[];const svc=createPedagogicalObservationService({authorize:()=>true,send:(c,b)=>sent.push(b)});
  svc.record(ctx,{...event(1),isCorrect:true});
  svc.record(ctx,event(2));svc.record(ctx,{...event(2),questionId:'43'});await drain();expect(sent.length).toBe(0);
  svc.record(ctx,event(3));svc.record(ctx,event(3));await drain();expect(sent).toEqual([[event(3)]]);svc.close();
 });
 it('fails closed if the authorization check throws',async()=>{
  const sent=[];const svc=createPedagogicalObservationService({authorize:()=>{throw Error('denied')},send:(c,b)=>sent.push(b)});
  svc.record(ctx,event(1));await drain();expect(sent.length).toBe(0);svc.close();
 });
});
