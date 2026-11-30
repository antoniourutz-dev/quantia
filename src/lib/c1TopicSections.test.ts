import {describe,it,expect} from 'vitest';
import {groupC1TopicQuestions} from './c1TopicSections';
import type {Question} from '../types';
const q=(id:string,ref:string,key:string|null=null):Question=>({id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific',studyLawReference:ref,studySectionKey:key});
describe('C1 study sections',()=>{
 it('groups constitutional rights by explicit legal references, not outdated anchors',()=>{
 const groups=groupC1TopicQuestions(1,[q('a','Constitución Española: 17.2','4.3'),q('b','53.2'),q('c','55'),q('d','CE 27.1'),q('e','Constitución Española: 53.2; 30.2')]);
 expect(groups.map(g=>[g.id,g.questions.map(x=>x.id)])).toEqual([['ce-personal',['a']],['ce-social',['d']],['ce-guarantees',['b']],['ce-suspension',['c']],['unclassified',['e']]]);
 });
 it('keeps cross-range references and duplicates out of arbitrary subgroups',()=>{
 const groups=groupC1TopicQuestions(30,[q('1','Ley 39/2015 art. 24.1'),q('1','Ley 39/2015 art. 24.1'),q('2','Ley 39/2015 art. 34-52'),q('3','Ley 39/2015 art. 48.1-3')]);
 expect(groups.map(g=>[g.id,g.questions.length])).toEqual([['lpac-silence',1],['lpac-invalid',1],['unclassified',1]]);
 });
 it('retains unclassified and editorial source groups for other topics',()=>{
 expect(groupC1TopicQuestions(4,[q('a','','2.3'),q('b','','2.4'),q('c','')]).map(g=>[g.id,g.questions.length])).toEqual([['editorial:2',2],['unclassified',1]]);
 });
});
