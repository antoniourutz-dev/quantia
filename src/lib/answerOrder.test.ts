import { describe, expect, it } from 'vitest';
import type { OptionKey, Question } from '../types';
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

describe('QA-ALEATORIEDAD-002 regression protection', () => {
  const permutations = (values: readonly OptionKey[]): OptionKey[][] =>
    values.length === 0 ? [[]] : values.flatMap((value, index) =>
      permutations(values.filter((_, i) => i !== index)).map(rest => [value, ...rest]));
  const orders = permutations(['a', 'b', 'c', 'd']);
  const original = ['a','b','c','d'];

  it.each([
    ['5650', 'A es incorrecta: la prohibición de discriminación por sexo vincula también al legislador.'],
    ['5699', 'C es correcta porque la coordinación permite armonizar actuaciones.'],
    ['4154', 'C es correcta según el art. 1.3 CE. A atribuye una oficialidad.'],
    ['4163', 'B es correcta. A identifica al Pueblo Vasco.'],
    ['5776', 'A es la Cámara de representación territorial. B pertenece al Poder Judicial.'],
    ['audit', 'Clave registrada B. La protección se exige para actividad privada.'],
    ['markdown', '**C** es correcta.'],
    ['lowercase', 'b es incorrecta.'],
    ['parentheses', 'La alternativa procedente (c) coincide con el texto.'],
    ['dash', 'c — explicación.'],
    ['numeric', 'Respuesta 3.'],
    ['basque', 'B zuzena da.'],
    ['basque-lowercase', 'c da zuzena.'],
    ['collective', 'Las dos restantes son falsas.'],
  ])('preserves all permutations for positional explanation %s', (id, explanation) => {
    const question: Question = {...q, id, explanation};
    expect(canShuffleAnswers(question)).toBe(false);
    for (const order of orders) {
      expect(presentOptions(question, 'session', order).map(x=>x.option.id)).toEqual(original);
    }
  });

  it.each(['Las dos restantes', 'Respuesta 2', 'C es correcta', 'Aurreko guztiak'])(
    'checks question statements as well as options: %s', text => {
      expect(canShuffleAnswers({...q, text})).toBe(false);
      expect(canShuffleAnswers({...q, options: q.options.map((o,i)=>i===3?{...o,text}:o)})).toBe(false);
    });

  it('retains all 24 permutations, canonical scoring and source for an independent question', () => {
    const snapshot = JSON.stringify(q);
    expect(orders).toHaveLength(24);
    for (const order of orders) {
      const presented = presentOptions(q, 'session', order);
      expect(presented.map(x=>x.option.id)).toEqual(order);
      expect(presented.map(x=>x.label)).toEqual(original);
      for (const entry of presented) {
        expect(entry.option).toBe(q.options[entry.originalIndex]);
        expect(entry.option.id === q.correctAnswer).toBe(entry.originalIndex === 1);
      }
    }
    expect(JSON.stringify(q)).toBe(snapshot);
  });
});
