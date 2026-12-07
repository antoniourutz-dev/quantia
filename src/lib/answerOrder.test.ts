import { describe, expect, it } from 'vitest';
import type { Question } from '../types';
import { answerOrder, canShuffleAnswers, presentOptions } from './answerOrder';

const q: Question = {
  id: 'q1', number: 1, text: '¿Qué institución ejerce la función indicada?',
  options: [
    {id:'a',text:'Comisión Europea'}, {id:'b',text:'Consejo de la Unión Europea'},
    {id:'c',text:'Consejo Europeo'}, {id:'d',text:'Tribunal de Justicia'}
  ],
  correctAnswer: 'b', explanation: 'El Consejo comparte la función legislativa.',
  syllabus:'specific', category:null, questionScope:'specific'
};

describe('answer order v1', () => {
  it('is deterministic per session and varies across sessions without changing the source', () => {
    const original = JSON.stringify(q);
    const orders = Array.from({length: 120}, (_, i) => answerOrder(q, 'session-' + i));
    expect(new Set(orders.map(order => order.join(''))).size).toBe(24);
    expect(answerOrder(q, 'session-1')).toEqual(orders[1]);
    expect(JSON.stringify(q)).toBe(original);
    for (const order of orders) expect([...order].sort()).toEqual(['a','b','c','d']);
  });

  it('uses display letters but keeps canonical identity, scoring and annotation indices', () => {
    const displayed = presentOptions(q, undefined, ['d','b','a','c']);
    expect(displayed.map(x => x.label)).toEqual(['a','b','c','d']);
    expect(displayed.map(x => x.originalIndex)).toEqual([3,1,0,2]);
    expect(displayed[1].option.id).toBe(q.correctAnswer);
    expect(displayed[0].option.text).toBe(q.options[3].text);
    const moved = presentOptions(q, undefined, ['b','c','d','a']);
    expect(moved[0].label).toBe('a');
    expect(moved[0].option.id).toBe('b');
  });

  it('preserves order in official, unscored and flagged questions', () => {
    for (const question of [{...q,practiceSource:'official' as const},{...q,correctAnswer:null},{...q,auditIncident:true}]) {
      expect(canShuffleAnswers(question)).toBe(false);
      expect(answerOrder(question,'attempt')).toEqual(['a','b','c','d']);
    }
  });

  it.each(['Todas las anteriores','A y C son correctas','La opción B es correcta','Ninguna de las respuestas','Aurreko guztiak','A eta C zuzenak dira','La primera respuesta','Opción (C)','La respuesta correcta es la B','Respuesta: C','La correcta es: B','La C es correcta','Las respuestas 1 y 2'])('preserves positional reference: %s', text => {
    const question = {...q, explanation:text};
    expect(canShuffleAnswers(question)).toBe(false);
    expect(answerOrder(question,'attempt')).toEqual(['a','b','c','d']);
  });

  it('allows ordinary multiple-choice stems without treating the word siguientes as a dependency', () => {
    expect(canShuffleAnswers({...q,text:'¿Cuál de las siguientes afirmaciones es correcta?'})).toBe(true);
    expect(canShuffleAnswers({...q,text:'Señale la opción correcta.'})).toBe(true);
  });

  it('never applies an externally supplied order to a protected question', () => {
    expect(presentOptions({...q,practiceSource:'official'}, 'seed', ['b','c','d','a']).map(x=>x.option.id)).toEqual(['a','b','c','d']);
  });

  it('covers every correct position across sessions without an obvious concentration', () => {
    const counts=[0,0,0,0];
    for(let i=0;i<2400;i++) counts[answerOrder(q,'training-'+i).indexOf('b')]++;
    for(const n of counts) expect(n).toBeGreaterThan(500);
    for(const n of counts) expect(n).toBeLessThan(700);
  });

  it('restores a valid stored presentation and rejects a malformed order', () => {
    expect(presentOptions(q,undefined,['c','a','d','b']).map(x=>x.option.id)).toEqual(['c','a','d','b']);
    expect(presentOptions(q,undefined,['c','c','d','b']).map(x=>x.option.id)).toEqual(['a','b','c','d']);
  });
});
