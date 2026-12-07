import {describe,it,expect} from 'vitest';
import {buildObjectiveEvidence} from './goldObjectiveEvidence.mjs';
const DAY=86400000,now=Date.parse('2026-12-07T12:00:00Z');
const def={id:'objective',sourceVersionId:'v1',status:'approved'};
const q=(id,operation='reconocimiento',extra={})=>({id,objectiveId:def.id,sourceVersionId:'v1',revisionId:'r1',independenceKey:id,operation,linkStatus:'approved_primary_full',eligible:true,reserved:false,inCase:false,assessment:false,...extra});
const a=(id,session,days,extra={})=>({questionId:id,sessionId:session,answeredAt:new Date(now-days*DAY).toISOString(),isCorrect:true,confirmed:true,sourceVersionId:'v1',revisionId:'r1',firstResponse:true,assistance:'none',novelty:'verified_unseen',purpose:'practice',...extra});
const build=(items,events=[],defs=[def])=>buildObjectiveEvidence(defs,items,events,now)[0];
const state=(items,events,key='recognition')=>build(items,events).dimensions[key].state;
describe('APRENDIZAJE-02.6 objective evidence',()=>{
 it('distinguishes unavailable dimension from unobserved evidence',()=>{
  const r=build([q('a')]);expect(r.dimensions.recognition.state).toBe('unobserved');expect(r.dimensions.transfer.state).toBe('not_assessable');expect(r.dimensions.retention.state).toBe('not_assessable');
 });
 it('does not use candidate or reserved objective definitions',()=>{
  for(const status of ['candidate','reserved'])expect(build([q('a')],[a('a','s',0)],[{...def,status}]).eligibleQuestions).toBe(0);
 });
 it('excludes staged, partial, secondary, case and restricted question links',()=>{
  const items=[q('a'),q('b','contraste',{linkStatus:'staged'}),q('c','contraste',{linkStatus:'partial'}),q('d','contraste',{linkStatus:'secondary_full'}),q('e','contraste',{reserved:true}),q('f','contraste',{inCase:true}),q('g','contraste',{assessment:true}),q('h','contraste',{eligible:false})];
  expect(build(items,items.map(x=>a(x.id,x.id,0))).eligibleQuestions).toBe(1);
 });
 it('rejects stale version, revised question and unconfirmed or future activity',()=>{
  for(const extra of [{sourceVersionId:'old'},{revisionId:'old'},{confirmed:false},{firstResponse:false},{answeredAt:new Date(now+DAY).toISOString()}])expect(state([q('a')],[a('a','s',0,extra)])).toBe('unobserved');
 });
 it('keeps assistance or unknown exposure as practice, not proof',()=>{
  for(const extra of [{assistance:'used'},{assistance:'unknown'},{novelty:'unknown'},{novelty:'seen'}])expect(state([q('a')],[a('a','s',0,extra)])).toBe('practice_only');
 });
 it('does not give repeated success more independent units',()=>{
  const r=build([q('a')],[a('a','s1',4),a('a','s2',2),a('a','s3',0)]).dimensions.recognition;
  expect(r.state).toBe('initial_evidence');expect(r.independentProofUnits).toBe(1);
 });
 it('does not confirm using two units from the same session',()=>{
  expect(state([q('a'),q('b')],[a('a','same',3),a('b','same',2)])).toBe('initial_evidence');
 });
 it('confirms independent first unaided retrievals in distinct sessions',()=>{
  expect(state([q('a'),q('b')],[a('a','s1',3),a('b','s2',2)])).toBe('supported');
 });
 it('does not treat redundant items as independent',()=>{
  expect(state([q('a'),q('b','reconocimiento',{independenceKey:'a'})],[a('a','s1',3),a('b','s2',2)])).toBe('initial_evidence');
 });
 it('deduplicates exact events and rejects contradictory first response records',()=>{
  const e=a('a','s',1);expect(build([q('a')],[e,e]).dimensions.recognition.independentProofUnits).toBe(1);
  for(const events of [[e,{...e,isCorrect:false}],[{...e,isCorrect:false},e]])expect(state([q('a')],events)).toBe('needs_review');
 });
 it('keeps an unresolved error after assisted correction',()=>{
  const r=build([q('a')],[a('a','s1',3,{isCorrect:false}),a('a','s2',1,{assistance:'used',novelty:'seen'})]);
  expect(r.dimensions.recognition.state).toBe('needs_review');expect(r.reviewRequired).toBe(true);
 });
 it('later errors reopen confirmed evidence; known correction does not restore proof',()=>{
  const items=[q('a'),q('b')],events=[a('a','s1',4),a('b','s2',3),a('b','s3',2,{isCorrect:false,novelty:'seen'})];
  expect(state(items,events)).toBe('needs_review');
  expect(state(items,[...events,a('b','s4',1,{novelty:'seen'})])).toBe('initial_evidence');
 });
 it('treats a wrong simultaneous observation as unresolved',()=>{
  const items=[q('a'),q('b','reconocimiento',{independenceKey:'a'})];
  for(const events of [[a('a','s1',0),a('b','s2',0,{isCorrect:false})],[a('b','s2',0,{isCorrect:false}),a('a','s1',0)]])expect(build(items,events).reviewRequired).toBe(true);
 });
 it('does not confuse successful application practice with transfer',()=>{
  const r=build([q('a'),q('b','aplicacion')],[a('a','s1',2),a('b','s2',0)]);
  expect(r.dimensions.applicationPractice.state).toBe('initial_evidence');expect(r.dimensions.transfer.state).toBe('unobserved');
 });
 it('requires a prior independent practice in a distinct session for transfer',()=>{
  const items=[q('a'),q('b','aplicacion')],probe=a('b','s2',0,{purpose:'transfer'});
  expect(state(items,[probe],'transfer')).toBe('unobserved');
  expect(state(items,[a('a','s2',1),probe],'transfer')).toBe('unobserved');
  expect(state(items,[a('a','s1',1),probe],'transfer')).toBe('initial_evidence');
 });
 it('rejects unknown, assisted or previously seen transfer probes',()=>{
  const items=[q('a'),q('b','aplicacion')],base=a('a','s1',3);
  for(const extra of [{novelty:'unknown'},{assistance:'used'},{novelty:'seen'}])expect(state(items,[base,a('b','s2',0,{purpose:'transfer',...extra})],'transfer')).toBe('unobserved');
  expect(state(items,[base,a('b','seen',2),a('b','s2',0,{purpose:'transfer'})],'transfer')).toBe('unobserved');
 });
 it('rejects contradictory novelty across two objectives',()=>{
  const second={...def,id:'other'};
  const items=[q('a'),q('b','aplicacion',{independenceKey:'shared'}),q('c','reconocimiento',{objectiveId:'other',independenceKey:'shared'})];
  const r=build(items,[a('a','s1',4),a('c','s2',2),a('b','s3',0,{purpose:'transfer'})],[def,second]);
  expect(r.dimensions.transfer.state).toBe('unobserved');
 });
 it('supports two independent novel transfer probes in separate sessions',()=>{
  const items=[q('a'),q('b','aplicacion'),q('c','aplicacion')];
  expect(state(items,[a('a','s1',4),a('b','s2',2,{purpose:'transfer'}),a('c','s3',0,{purpose:'transfer'})],'transfer')).toBe('supported');
 });
 it('requires a verified retention interval of at least seven actual days',()=>{
  const items=[q('a'),q('b')],base=a('a','s1',7),probe=a('b','s2',0,{purpose:'retention',gapVerified:true,retentionAnchorAt:base.answeredAt});
  const r=build(items,[base,probe]).dimensions.retention;
  expect(r.state).toBe('initial_evidence');expect(r.maxVerifiedGapDays).toBe(7);
  const recent=a('a','s1',6.9);
  expect(state(items,[recent,{...probe,retentionAnchorAt:recent.answeredAt}],'retention')).toBe('unobserved');
  expect(state(items,[base,{...probe,gapVerified:false}],'retention')).toBe('unobserved');
 });
 it('rejects retention when the snapshot contradicts the study gap',()=>{
  const items=[q('a'),q('b'),q('c')],base=a('a','s1',10),probe=a('b','s2',0,{purpose:'retention',gapVerified:true,retentionAnchorAt:base.answeredAt});
  expect(state(items,[base,a('c','s3',3),probe],'retention')).toBe('unobserved');
 });
 it('requires distinct fresh units and sessions for retention',()=>{
  const base=a('a','s1',14),probe=a('b','s2',0,{purpose:'retention',gapVerified:true,retentionAnchorAt:base.answeredAt});
  expect(state([q('a'),q('b')],[base,{...probe,sessionId:'s1'}],'retention')).toBe('unobserved');
  expect(state([q('a'),q('b','reconocimiento',{independenceKey:'a'})],[base,probe],'retention')).toBe('not_assessable');
 });
 it('supports two separate retention probes including a fourteen-day gap',()=>{
  const items=[q('a'),q('b'),q('c')],base=a('a','s1',21),p=a('b','s2',14,{purpose:'retention',gapVerified:true,retentionAnchorAt:base.answeredAt}),later=a('c','s3',0,{purpose:'retention',gapVerified:true,retentionAnchorAt:p.answeredAt});
  const r=build(items,[later,base,p]).dimensions.retention;
  expect(r.state).toBe('supported');expect(r.maxVerifiedGapDays).toBe(14);
 });
 it('fails closed on ambiguous question identity and objective definitions',()=>{
  expect(build([q('a'),q('a','contraste')],[a('a','s',0)]).eligibleQuestions).toBe(0);
  expect(buildObjectiveEvidence([def,def],[q('a')],[],now)).toEqual([]);
 });
 it('keeps dimensions separate rather than averaging strength',()=>{
  const r=build([q('a'),q('b'),q('c','contraste')],[a('a','s1',2),a('b','s2',1),a('c','s3',0,{isCorrect:false})]);
  expect(r.dimensions.recognition.state).toBe('supported');expect(r.dimensions.discrimination.state).toBe('needs_review');expect(r.reviewRequired).toBe(true);
 });
});

describe('Probe repair and simultaneous evidence',()=>{
 it('reopens transfer evidence after a later mistake on an already-tested unit',()=>{
  const items=[q('a'),q('b','aplicacion'),q('c','aplicacion')],base=[a('a','s1',5),a('b','s2',4,{purpose:'transfer'}),a('c','s3',3,{purpose:'transfer'})];
  const failed=[...base,a('b','s4',2,{isCorrect:false,novelty:'seen'})];
  expect(state(items,failed,'transfer')).toBe('needs_review');
  expect(state(items,[...failed,a('b','s5',1,{novelty:'seen'})],'transfer')).toBe('initial_evidence');
 });
 it('reopens retention evidence after a later wrong retrieval',()=>{
  const items=[q('a'),q('b'),q('c')],base=a('a','s1',25),p=a('b','s2',18,{purpose:'retention',gapVerified:true,retentionAnchorAt:base.answeredAt}),later=a('c','s3',4,{purpose:'retention',gapVerified:true,retentionAnchorAt:p.answeredAt});
  expect(state(items,[base,p,later,a('c','s4',0,{isCorrect:false,novelty:'seen'})],'retention')).toBe('needs_review');
 });
 it('simultaneous events in separate sessions do not provide two independent moments',()=>{
  expect(state([q('a'),q('b')],[a('a','s1',1),a('b','s2',1)])).toBe('initial_evidence');
 });
});
