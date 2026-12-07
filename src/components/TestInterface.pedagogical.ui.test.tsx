import {beforeEach,describe,expect,it,vi} from 'vitest';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import TestInterface from './TestInterface';
import type {Question} from '../types';
import type {PedagogicalObservation} from '../lib/goldPedagogicalEvents.mjs';
import type {PedagogicalCaptureContext} from '../lib/goldTestPedagogicalCapture.mjs';
import {recordQuestionAnswer,recordQuestionView} from '../lib/questionActivity';

vi.mock('../lib/questionActivity',async()=>({
 ...(await vi.importActual<typeof import('../lib/questionActivity')>('../lib/questionActivity')),
 recordQuestionView:vi.fn(),recordQuestionAnswer:vi.fn(),
}));
vi.mock('../lib/practicalCases',async()=>({
 ...(await vi.importActual<typeof import('../lib/practicalCases')>('../lib/practicalCases')),
 getQuestionCase:vi.fn(async()=>null),
}));
vi.mock('../hooks/useStudyAnnotations',()=>({
 useStudyAnnotations:()=>({highlightsMap:{},notesMap:{q1:'Nota de estudio privada'},addHighlight:vi.fn(),removeHighlight:vi.fn()}),
}));

const q:Question={id:'q1',number:1,text:'Pregunta piloto',options:[
 {id:'a',text:'Primera opción'},{id:'b',text:'Segunda opción'},{id:'c',text:'Tercera opción'},{id:'d',text:'Cuarta opción'}
],correctAnswer:'b',explanation:'Explicación de prueba.',syllabus:'specific',category:'Ley 39/2015',questionScope:'specific'};
const questions=[q];
const context={userId:'synthetic-user',curriculum:'gv_adm_c1_2026',sessionId:'synthetic-session'};
const setup=()=>{
 const events:PedagogicalObservation[]=[];
 const record=vi.fn((ctx:PedagogicalCaptureContext,e:PedagogicalObservation)=>{expect(ctx).toEqual(context);events.push(e);});
 return {events,record,sink:{record},onFinish:vi.fn()};
};
const choose=async(key:string)=>{
 const text=q.options.find(o=>o.id===key)!.text;
 const button=await screen.findByRole('button',{name:new RegExp(text)});
 await waitFor(()=>expect(button).toBeEnabled());
 fireEvent.click(button);
};

describe('TestInterface pedagogical shadow capture (no real service)',()=>{
 beforeEach(()=>{window.sessionStorage.clear();window.scrollTo=vi.fn();vi.clearAllMocks();});
 it('captures exposure, first choice and revealed key while preserving the original score and activity',async()=>{
  const {events,sink,onFinish}=setup();
  render(<TestInterface questions={questions} mode="standard" activityContext={context}
    pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  await choose('b');
  await waitFor(()=>expect(events.map(e=>e.kind)).toEqual(['question_exposed','first_answer','solution_viewed']));
  expect(events[1].selectedOption).toBe('b');
  expect(events.some(e=>'isCorrect' in e||'novelty' in e)).toBe(false);
  expect(recordQuestionView).toHaveBeenCalled();
  expect(recordQuestionAnswer).toHaveBeenCalledWith(expect.objectContaining({isCorrect:true}));
  fireEvent.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:1,answers:[expect.objectContaining({questionId:'q1',selectedOption:'b',correctOption:'b',isCorrect:true})]}));
 });
 it('captures an opened note as possible assistance without sending the note text',async()=>{
  const {events,sink,onFinish}=setup();
  render(<TestInterface questions={questions} mode="standard" activityContext={context}
    supportMode={{showMarks:false,showNotes:true}} pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:/Ver nota/i}));
  await choose('b');
  await waitFor(()=>expect(events.map(e=>e.kind)).toEqual(['question_exposed','hint_opened','first_answer','solution_viewed']));
  expect(JSON.stringify(events)).not.toContain('Nota de estudio privada');
 });
 it('observes mock exam first choice, change and clearing/reselection without revealing the solution or changing final marks',async()=>{
  const {events,sink,onFinish}=setup();
  render(<TestInterface questions={questions} mode="simulacro" activityContext={context}
    pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  await choose('a');await choose('b');
  fireEvent.click(screen.getByRole('button',{name:/Borrar respuesta/i}));
  await choose('b');
  expect(events.map(e=>e.kind)).toEqual(['question_exposed','first_answer','answer_changed','answer_changed']);
  expect(events.filter(e=>e.selectedOption).map(e=>e.selectedOption)).toEqual(['a','b','b']);
  expect(recordQuestionAnswer).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
  expect(recordQuestionAnswer).toHaveBeenCalledWith(expect.objectContaining({isCorrect:true}));
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:1,answers:[expect.objectContaining({selectedOption:'b',isCorrect:true})]}));
 });
 it('does not send in local-only preview or on another curriculum',async()=>{
  const {record,sink,onFinish}=setup();
  const view=render(<TestInterface questions={questions} mode="standard" activityContext={context}
    localOnly pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  await choose('b');expect(record).not.toHaveBeenCalled();view.unmount();
  render(<TestInterface questions={questions} mode="standard" activityContext={{...context,curriculum:'another'}}
    pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  await choose('b');expect(record).not.toHaveBeenCalled();
 });
 it('keeps test scoring functional when the injected observation sink throws',async()=>{
  const onFinish=vi.fn();const sink={record:()=>{throw Error('observation unavailable')}};
  render(<TestInterface questions={questions} mode="standard" activityContext={context}
    pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
  await choose('b');fireEvent.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:1}));
 });
 it('does not capture official or audit-incident questions',async()=>{
  const {record,sink,onFinish}=setup();
  for(const question of [{...q,practiceSource:'official' as const},{...q,auditIncident:true}]){
   const view=render(<TestInterface questions={[question]} mode="standard" activityContext={context}
     pedagogicalObservationSink={sink} onFinish={onFinish} onCancel={vi.fn()}/>);
   await choose('b');expect(record).not.toHaveBeenCalled();view.unmount();
  }
 });
});
