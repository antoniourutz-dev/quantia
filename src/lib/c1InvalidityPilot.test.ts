import {describe,it,expect} from 'vitest';
import {invalidityFocuses,selectInvalidityFocus} from './c1InvalidityPilot';
const now=Date.parse('2026-11-30T12:00:00Z');
const questions=invalidityFocuses.map(f=>({id:f.questionId,correctAnswer:'b',studyLawReference:f.expectedReference}));
const event=(questionId:string,isCorrect:boolean,at=now-1000)=>({questionId,isCorrect,answeredAt:new Date(at).toISOString()});
describe('C1 invalidity pilot',()=>{
 it('offers the most recent unresolved linked error only',()=>{
  expect(selectInvalidityFocus(questions,[event('7602',false,now-3000),event('7636',false)],now)?.questionId).toBe('7636');
 });
 it('does not infer a difficulty from a correct or unanswered question',()=>{
  expect(selectInvalidityFocus(questions,[event('7636',true)],now)).toBeNull();
  expect(selectInvalidityFocus(questions,[],now)).toBeNull();
 });
 it('does not recommend an error followed by a correct answer',()=>{
  expect(selectInvalidityFocus(questions,[event('7636',false,now-2000),event('7636',true)],now)).toBeNull();
 });
 it('fails closed on missing questions, changed source, or absent correct answer',()=>{
  expect(selectInvalidityFocus([], [event('7636',false)],now)).toBeNull();
  expect(selectInvalidityFocus([{...questions[0],studyLawReference:'Ley 39/2015 art. 30'}],[event('7636',false)],now)).toBeNull();
  expect(selectInvalidityFocus([{...questions[0],correctAnswer:null}],[event('7636',false)],now)).toBeNull();
 });
 it('ignores future and invalid dates, and resolves a timestamp tie conservatively',()=>{
  expect(selectInvalidityFocus(questions,[event('7636',false,now+1000),{questionId:'7636',isCorrect:false,answeredAt:'bad'}],now)).toBeNull();
  expect(selectInvalidityFocus(questions,[event('7636',true),event('7636',false)],now)).toBeNull();
 });
 it('keeps focus IDs distinct and application options structurally valid',()=>{
  expect(new Set(invalidityFocuses.map(x=>x.questionId)).size).toBe(invalidityFocuses.length);
  for(const f of invalidityFocuses){expect(f.criteria.length).toBeGreaterThan(0);expect(f.units.length).toBeGreaterThan(0);expect(f.application.options[f.application.correct]).toBeTruthy();}
 });
});
