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
