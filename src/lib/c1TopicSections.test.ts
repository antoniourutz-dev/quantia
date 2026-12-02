import {describe,it,expect} from 'vitest';
import {groupC1TopicQuestions,groupC1TopicStudySections,c1EditorialSectionChoices} from './c1TopicSections';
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
 it('covers the 67 reviewed topic 2 questions without changing identifiers',()=>{
  const ids=[5769,5770,5771,5772,5773,5774,5775,5776,5777,5778,5779,5780,5781,5782,5783,5784,5785,5786,5787,5788,7405,7406,7407,7409,7410,7411,7412,7413,7414,7415,7416,7417,7418,7419,7420,7421,7422,7423,7424,7425,7426,7427,7428,7429,7431,7432,8142,8143,8144,8145,8146,8147,8234,8235,8236,8237,8238,8239,8240,8241,8242,8243,8244,8245,8246,8247,8248].map(String);
  const groups=groupC1TopicQuestions(2,ids.map(id=>q(id,'')));
  expect(groups.map(g=>[g.id,g.questions.length])).toEqual([
   ['ce-territory-general',11],['ce-territory-local',4],['ce-territory-access',7],['ce-territory-statute',10],
   ['ce-territory-autonomous',2],['ce-territory-state',9],['ce-territory-transfer',3],['ce-territory-institutions',6],
   ['ce-territory-control',10],['ce-territory-finance',5]
  ]);
  expect(groups.flatMap(g=>g.questions.map(x=>x.id)).sort()).toEqual([...ids].sort());
 });
 it('classifies narrow new topic 2 references while retaining ambiguous questions',()=>{
  const groups=groupC1TopicQuestions(2,[q('new1','CE art. 151.1'),q('new2','CE 145.2'),q('new3','CE 148.2;151.1'),q('new4','Ley 39/2015 art. 149'),q('new1','CE 151')]);
  expect(groups.map(g=>[g.id,g.questions.length])).toEqual([['ce-territory-access',1],['ce-territory-control',1],['unclassified',2]]);
 });

});

describe('Constitution learning units',()=>{
 it('distinguishes substantive rights instead of grouping all 96 in one unit',()=>{
  const questions=[q('a','CE 14','2.1'),q('b','CE 17.2','2.4'),q('c','CE 20.1','2.7'),q('d','CE 24.1','2.11'),q('e','CE 27.1','2.14'),q('f','CE 43.1','3.2')];
  const groups=groupC1TopicStudySections(1,questions);
  expect(groups.map(g=>g.id)).toEqual(['ce-02-equality','ce-03-personal','ce-04-expression','ce-05-participation','ce-06-education','ce-08-social']);
  expect(groups.map(g=>g.manualAnchor)).toEqual(['T01-E01-R003','T01-E01-R004','T01-E01-R005','T01-E01-R006','T01-E01-R007','T01-E01-R009']);
  expect(groups.flatMap(g=>g.questions.map(q=>q.id))).toEqual(questions.map(q=>q.id));
 });
 it('offers the same current classification when adding a question',()=>{
  const choices=c1EditorialSectionChoices(1);
  expect(choices.length).toBe(12);
  const choice=choices.find(c=>c.id==='ce-06-education')!;
  expect(groupC1TopicStudySections(1,[q('new','CE 27.1',choice.key)])[0].id).toBe(choice.id);
 });
});
