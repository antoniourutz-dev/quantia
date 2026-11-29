import {describe,it,expect} from 'vitest';
import {filterPersistablePractice,hasPrivatePreviewQuestions} from './privatePractice';
import type {ActivePracticeSession,Question,TestAnswer} from '../types';
const q=(id:string)=>({id} as Question);
const a=(questionId:string)=>({questionId,isCorrect:true} as TestAnswer);
describe('private topic practice',()=>{
 it('retains own progress and excludes every private preview row from sync',()=>{
  const session={questions:[q('42'),q('external-preview:abc')]} as ActivePracticeSession;
  expect(hasPrivatePreviewQuestions(session.questions)).toBe(true);
  const filtered=filterPersistablePractice(session,[a('42'),a('external-preview:abc'),a('unknown')]);
  expect(filtered.session.questions.map(q=>q.id)).toEqual(['42']);
  expect(filtered.answers.map(a=>a.questionId)).toEqual(['42']);
 });
 it('allows an entirely private session without persistable questions',()=>{
  const session={questions:[q('external-preview:abc')]} as ActivePracticeSession;
  expect(filterPersistablePractice(session,[a('external-preview:abc')]).answers).toEqual([]);
  expect(filterPersistablePractice(session,[]).session.questions).toEqual([]);
 });
});
