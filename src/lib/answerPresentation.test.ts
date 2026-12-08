import { describe, expect, it } from 'vitest';
import type { OptionKey, Question } from '../types';
import { answerOrder, ANSWER_ORDER_VERSION } from './answerOrder';
import { createPilotAnswerPresentation, createAnswerPresentation, hasRecordedSource, presentSessionOptions, readAnswerPresentation, restoreAnswerPresentation } from './answerPresentation';

const q: Question = {
  id: 'q1', number: 1, text: '¿Qué institución ejerce la función indicada?',
  options: [{id:'a',text:'Comisión Europea'}, {id:'b',text:'Consejo de la Unión Europea'},
    {id:'c',text:'Consejo Europeo'}, {id:'d',text:'Tribunal de Justicia'}],
  correctAnswer: 'b', explanation: 'El Consejo comparte la función legislativa.',
  syllabus:'specific', category:null, questionScope:'specific',
};
const canonical: OptionKey[] = ['a','b','c','d'];
const ids = (entries: ReturnType<typeof presentSessionOptions>) => entries.map(e => e.option.id);

describe('recorded answer presentation', () => {
  it('records and restores every permutation without changing scoring or source indices', () => {
    const original = JSON.stringify(q);
    const orders = new Set<string>();
    for (let i=0; i<120; i++) {
      const snapshot = createAnswerPresentation([q], 'session-'+i);
      const restored = restoreAnswerPresentation([q], 'different-seed', JSON.parse(JSON.stringify(snapshot)), false);
      expect(restored).toEqual(snapshot);
      expect(snapshot.version).toBe(ANSWER_ORDER_VERSION);
      expect(snapshot.provenance).toBe('recorded');
      const entries = presentSessionOptions(q, 'different-seed', restored);
      expect(ids(entries)).toEqual(snapshot.entries[q.id].order);
      expect(entries.map(entry=>entry.label)).toEqual(canonical);
      for (const entry of entries) {
        expect(entry.option).toBe(q.options[entry.originalIndex]);
        expect(entry.option.id === q.correctAnswer).toBe(entry.originalIndex===1);
      }
      orders.add(ids(entries).join(''));
    }
    expect(orders.size).toBe(24);
    expect(JSON.stringify(q)).toBe(original);
  });

  it('reconstructs legacy sessions using v1 without claiming recorded provenance', () => {
    const legacy = {...q, explanation:'B es correcta porque el Consejo comparte la función legislativa.'};
    const seed = Array.from({length:120},(_,i)=>'legacy-'+i).find(value=>answerOrder(legacy,value,1).join('')!=='abcd')!;
    expect(seed).toBeDefined();
    const snapshot = restoreAnswerPresentation([legacy],seed,undefined,true);
    expect(snapshot.version).toBe(1);
    expect(snapshot.provenance).toBe('reconstructed');
    expect(ids(presentSessionOptions(legacy,seed,snapshot))).toEqual(answerOrder(legacy,seed,1));
    expect(ids(presentSessionOptions(legacy,seed))).toEqual(answerOrder(legacy,seed,1));
    expect(answerOrder(legacy,seed,2)).toEqual(canonical);
    expect(createAnswerPresentation([legacy],seed).entries[legacy.id].order).toEqual(canonical);
  });

  it('does not reuse permutations after source changes or on protected questions', () => {
    const snapshot = createAnswerPresentation([q], 'session-1');
    expect(hasRecordedSource(q,snapshot)).toBe(true);
    for (const changed of [{...q,explanation:'Nueva explicación.'},{...q,correctAnswer:'a' as const},
      {...q,options:q.options.map(o=>({...o,text:o.text+' actualizado'}))},
      {...q,auditIncident:true}, {...q,practiceSource:'official' as const}]) {
      expect(hasRecordedSource(changed,snapshot)).toBe(false);
      expect(ids(presentSessionOptions(changed,'session-1',snapshot))).toEqual(canonical);
    }
    const official = {...q,practiceSource:'official' as const};
    const protectedSnapshot = createAnswerPresentation([official],'session-1');
    protectedSnapshot.entries[q.id].order=['d','a','c','b'];
    expect(ids(presentSessionOptions(official,'session-1',protectedSnapshot))).toEqual(canonical);
  });

  it.each([null, {}, {version:99,provenance:'recorded',entries:{}},
    {version:2,provenance:'recorded',entries:{q1:{order:['a','a','c','d'],sourceKey:'1:a'}}},
    {version:2,provenance:'recorded',entries:{q1:{order:['x'],sourceKey:'1:a'}}}])
    ('rejects malformed snapshots and retains canonical order: %j', bad => {
      expect(readAnswerPresentation(bad)).toBeNull();
      const snapshot=restoreAnswerPresentation([q],'session-1',bad,true);
      expect(snapshot.provenance).toBe('reconstructed');
      expect(ids(presentSessionOptions(q,'session-1',snapshot))).toEqual(canonical);
    });
});

it('pilot unlocks only explanation-dependent questions and freezes the exact order',()=>{
 const original={...q,explanation:'B es correcta'};
 const official={...original,id:'official',practiceSource:'official' as const};
 const dependent={...original,id:'dependent',options:[...original.options.slice(0,3),{id:'d' as const,text:'Todas las anteriores'}]};
 const approved=new Map([original,official,dependent].map(x=>[x.id,{explanation:'El Consejo comparte la función legislativa.'}]));
 const results=new Set<string>();
 for(let i=0;i<1000;i++){
   const snap=createPilotAnswerPresentation([original,official,dependent],'pilot-'+i,approved);
   expect(snap.version).toBe(3);
   expect(hasRecordedSource(original,snap)).toBe(true);
   expect(snap.entries.official.order).toEqual(canonical);
   expect(snap.entries.dependent.order).toEqual(canonical);
   expect(presentSessionOptions(original,'different',snap).map(x=>x.option.id)).toEqual(snap.entries[original.id].order);
   results.add(snap.entries[original.id].order.join(''));
 }
 expect(results.size).toBe(24);
 expect(createPilotAnswerPresentation([original],'pilot',new Map()).entries[original.id].order).toEqual(canonical);
});
