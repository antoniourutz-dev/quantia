import {describe,it,expect} from 'vitest';
import type {Question} from '../../types';
import {questionsForManualSection} from './manualPracticeBridge';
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
