import {beforeEach,expect,it} from 'vitest';
import {attemptKey,readAttempt,writeAttempt,forgetAttempt,type SimulacroAttempt} from './simulacroAttempt';
const k=attemptKey('ana','c1');
const now=Date.now();
const exam:SimulacroAttempt={id:'a',ids:['1','2'],startedAt:now,deadline:now+180000,
  choices:[null,null],penaltyRule:'quarter',scope:null,flags:[],index:0};
beforeEach(()=>localStorage.clear());
it('aisla alumno y oposición y conserva el plazo hasta el cierre',()=>{
  expect(writeAttempt(k,exam,null)).toBe(true);
  expect(readAttempt(attemptKey('ana','c2'))).toBeNull();
  expect(readAttempt(attemptKey('otro','c1'))).toBeNull();
  expect(readAttempt(k,now+190000)?.deadline).toBe(exam.deadline);
  expect(readAttempt(k,now+7*3600000)).toBeNull();
});
it('un intento antiguo no sobrescribe ni borra el nuevo',()=>{
  writeAttempt(k,exam,null);
  writeAttempt(k,{...exam,id:'b'},'a');
  expect(writeAttempt(k,exam,'a')).toBe(false);forgetAttempt(k,'a');
  expect(readAttempt(k)?.id).toBe('b');
});
it.each([{ids:['1','1']},{index:8},{choices:[null]},{flags:['x']},{deadline:now+900000},{choices:[{},null]}])('ignora datos incompatibles sin borrar el original',bad=>{
  const raw=JSON.stringify({...exam,...bad});localStorage.setItem(k,raw);
  expect(readAttempt(k)).toBeNull();expect(localStorage.getItem(k)).toBe(raw);
});

it('preserves the new presentation seed and reads old attempts without a seed',()=>{
  expect(writeAttempt(k,exam,null)).toBe(true);
  expect(readAttempt(k)?.answerOrderSeed).toBeUndefined();
  expect(writeAttempt(k,{...exam,answerOrderSeed:'new-session'},'a')).toBe(true);
  expect(readAttempt(k)?.answerOrderSeed).toBe('new-session');
});

it('preserves selected answers when the optional presentation snapshot is corrupted',()=>{
  const choices=[{selectedOption:'b',answeredAt:new Date(now).toISOString(),responseTimeMs:100,timeToFirstSelectionMs:100,changedAnswer:false},null];
  localStorage.setItem(k,JSON.stringify({...exam,choices,answerPresentation:{version:99}}));
  const recovered=readAttempt(k);
  expect(recovered?.choices).toEqual(choices);
  expect(recovered?.answerPresentation).toBeNull();
});

import {canResumeAttempt,packChoice,packLegacyChoice,restoreAnswers} from './simulacroAttempt';
import {createAnswerPresentation} from './answerPresentation';
import type {Question,TestAnswer} from '../types';
const question=(id:string):Question=>({id,number:null,text:'Pregunta',options:[{id:'a',text:'Uno'},{id:'b',text:'Dos'},{id:'c',text:'Tres'},{id:'d',text:'Cuatro'}],correctAnswer:'b',explanation:'Dos',syllabus:'specific',category:null,questionScope:'specific'});
const qs=[question('1'),question('2')];
const selected:TestAnswer={questionId:'1',selectedOption:'b',correctOption:'b',isCorrect:true,answeredAt:new Date(now).toISOString(),responseTimeMs:100,timeToFirstSelectionMs:100,changedAnswer:false};
const recorded=()=>({...exam,answerPresentation:createAnswerPresentation(qs,'seed'),choices:[packChoice(selected),null]});
it('records the selection without exposing grading and restores only after source verification',()=>{
  const saved=recorded(); expect(canResumeAttempt(saved,qs)).toBe(true);
  expect(restoreAnswers(saved,qs)[0]).toMatchObject(selected);
  expect(saved.choices[0]).toMatchObject({questionId:'1',selectedOption:'b'});
  expect(JSON.stringify(saved)).not.toMatch(/correctOption|correctAnswer|isCorrect/);
  expect(writeAttempt(k,saved,null)).toBe(true);
  expect(localStorage.getItem(k)).not.toMatch(/correctOption|correctAnswer|isCorrect/);
});
it('blocks changed keys, text and options while leaving the stored draft untouched',()=>{
  const saved=recorded();writeAttempt(k,saved,null);
  for(const changed of [{...qs[0],correctAnswer:'a' as const},{...qs[0],text:'Modified'},{...qs[0],options:[...qs[0].options].reverse()}]){
    expect(canResumeAttempt(saved,[changed,qs[1]])).toBe(false);
    expect(()=>restoreAnswers(saved,[changed,qs[1]])).toThrow();
  }
  expect(readAttempt(k)?.choices).toEqual(saved.choices);
});
it('does not regrade already answered legacy drafts without recorded evidence',()=>{
  const legacy={...exam,choices:[packChoice(selected),null]};
  expect(canResumeAttempt(legacy,qs)).toBe(false);
  expect(canResumeAttempt(exam,qs)).toBe(true);
});
it('rejects reordered questions or inconsistent stored grading',()=>{
  expect(canResumeAttempt(recorded(),[qs[1],qs[0]])).toBe(false);
  expect(canResumeAttempt({...recorded(),choices:[{...packChoice(selected)!,isCorrect:false},null]},qs)).toBe(false);
});

it('validates older explicit grade evidence before stripping it from a new draft',()=>{
  const legacy={...recorded(),choices:[packLegacyChoice(selected),null]};
  expect(canResumeAttempt(legacy,qs)).toBe(true);
  expect(canResumeAttempt({...legacy,choices:[packLegacyChoice({...selected,isCorrect:false}),null]},qs)).toBe(false);
  expect(writeAttempt(k,legacy,null)).toBe(true);
  expect(localStorage.getItem(k)).not.toMatch(/correctOption|correctAnswer|isCorrect/);
  expect(restoreAnswers(readAttempt(k)!,qs)[0]).toMatchObject(selected);
});
