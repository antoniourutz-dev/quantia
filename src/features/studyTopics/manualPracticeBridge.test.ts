import {describe,it,expect} from 'vitest';
import type {Question} from '../../types';
import {c1EditorialSectionChoices,validateC1EditorialAssignment} from '../../lib/c1TopicSections';
import {questionsForManualSection,questionsForManualPractice} from './manualPracticeBridge';
const q=(id:string,ref:string,key:string|null=null):Question=>({id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific',studyLawReference:ref,studySectionKey:key});
describe('manual practice bridge',()=>{
 const questions=[q('1','Constitución Española: 53.2','4.3'),q('2','53.1'),q('3','53.3'),q('4','Constitución Española: 54'),q('5','53.2; 30.2'),q('6','17.2','1.11')];
 it('uses current manual anchor and article subdivision rather than legacy numbering',()=>{
 expect(questionsForManualSection(1,'1.5','T01-E01-R011',questions).map(x=>x.id)).toEqual(['1']);
 expect(questionsForManualSection(1,'1.5','T01-E01-R010',questions).map(x=>x.id)).toEqual(['2']);
 expect(questionsForManualSection(1,'1.5','T01-E01-R004',questions).map(x=>x.id)).toEqual(['6']);
 });
 it('does not guess links for different versions, headings, or topics',()=>{
 expect(questionsForManualSection(1,'1.6','T01-E01-R011',questions)).toEqual([]);
 expect(questionsForManualSection(2,'1.5','T01-E01-R011',questions)).toEqual([]);
 expect(questionsForManualSection(1,'1.5','h-10',questions)).toEqual([]);
 });
 it('allows an exact stable editorial anchor and deduplicates IDs',()=>{
 const linked=q('x','','T02-E01-R001');
 expect(questionsForManualSection(2,'1.0','T02-E01-R001',[linked,linked]).map(x=>x.id)).toEqual(['x']);
 });
});

describe('shared study concepts',()=>{
 it('uses the full reviewed manual group only when explicitly selected',()=>{
  const questions=[q('5794','TUE 17.2'),q('5795','TUE 17.3'),q('5796','TUE 17.7'),q('5791','TUE 14.2')];
  const selection={groupId:'E04',anchor:'T03-E04-R007',title:'Comisión Europea',versionId:'v',version:'1.6',limit:20};
  expect(questionsForManualPractice(3,selection,questions).map(q=>q.id)).toEqual(['5794','5795','5796']);
  expect(questionsForManualPractice(3,{...selection,version:'1.5'},questions)).toEqual([]);
  expect(questionsForManualPractice(3,{...selection,anchor:'T03-E05-R009'},questions)).toEqual([]);
  expect(questionsForManualPractice(3,{...selection,groupId:undefined},questions)).toEqual([]);
 });
 it('requires a current explicit editorial key and source for new questions',()=>{
  const choice=c1EditorialSectionChoices(6).find(s=>s.id==='E02')!;
  expect(validateC1EditorialAssignment(6,choice.key,'DL 1/2023 art. 3')).toBeNull();
  expect(validateC1EditorialAssignment(7,choice.key,'DL 1/2023 art. 3')).not.toBeNull();
  expect(validateC1EditorialAssignment(6,choice.key,' ')).not.toBeNull();
  expect(validateC1EditorialAssignment(6,'2.1','DL 1/2023 art. 3')).not.toBeNull();
  const keys=c1EditorialSectionChoices(34);
  expect(keys.length).toBe(6);
  expect(validateC1EditorialAssignment(34,keys[0].key,'Ley 40/2015 art. 32')).toBeNull();
 });
});
