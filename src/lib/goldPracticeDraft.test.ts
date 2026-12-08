import {afterEach,describe,it,expect} from 'vitest';
import {hasGoldPracticeDraft,readGoldPracticeDraft,saveGoldPracticeDraft,clearGoldPracticeDraft} from './goldPracticeDraft';
import {createAnswerPresentation} from './answerPresentation';
import type {Question,TestAnswer} from '../types';
const q=(id:string):Question=>({id,number:null,text:'P',options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'b',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const a:TestAnswer={questionId:'1',selectedOption:'a',correctOption:'b',isCorrect:false,answeredAt:'2026-12-04T10:00:00Z',responseTimeMs:1000,timeToFirstSelectionMs:1000,changedAnswer:false};
const draft={ids:['1','2'],currentIndex:1,answerDetails:[a,null],flaggedQuestionIds:['2'],answerPresentation:createAnswerPresentation([q('1'),q('2')],'seed')};
afterEach(()=>localStorage.clear());
describe('GOLD practice drafts',()=>{
 it('restores the exact ordered block and preserves recorded grading',()=>{
  expect(saveGoldPracticeDraft('u','s',draft)).toBe(true);
  expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])).toMatchObject({currentIndex:1,selectedAnswers:['a',null],answerDetails:[{isCorrect:false,correctOption:'b'},null]});
 });
 it('isolates accounts, sessions and reordered blocks',()=>{
  saveGoldPracticeDraft('u','s',draft);expect(readGoldPracticeDraft('v','s',[q('1'),q('2')])).toBeNull();
  expect(readGoldPracticeDraft('u','x',[q('1'),q('2')])).toBeNull();expect(readGoldPracticeDraft('u','s',[q('2'),q('1')])).toBeNull();
 });
 it('rejects invalid answer IDs and supports clearing confirmed sessions',()=>{
  saveGoldPracticeDraft('u','s',{...draft,answerDetails:[{...a,questionId:'9'},null]});
  expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])).toBeNull();saveGoldPracticeDraft('u','s',draft);clearGoldPracticeDraft('u','s');expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])).toBeNull();
 });
});

it('stores the presentation seed and keeps legacy answer IDs readable',()=>{
  expect(saveGoldPracticeDraft('u','s',{...draft,answerOrderSeed:'gold-seed'})).toBe(true);
  expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])?.answerOrderSeed).toBe('gold-seed');
  saveGoldPracticeDraft('u','s',draft);
  expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])?.answerOrderSeed).toBeUndefined();
});

it('does not regrade or discard a GOLD draft when the source changes',()=>{
  saveGoldPracticeDraft('u','s',draft);
  expect(readGoldPracticeDraft('u','s',[{...q('1'),correctAnswer:'a'},q('2')])).toBeNull();
  expect(hasGoldPracticeDraft('u','s')).toBe(true);
  expect(readGoldPracticeDraft('u','s',[q('1'),q('2')])?.answerDetails[0]).toEqual(a);
});
