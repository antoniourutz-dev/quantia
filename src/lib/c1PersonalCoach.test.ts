import {describe,it,expect} from 'vitest';
import {buildC1TodayPlan,type CoachConcept,type CoachCase} from './c1PersonalCoach';
import type {Question} from '../types';
import type {ScoredActivity} from './c1CaseProgress';
const now=new Date(2026,10,30,12).getTime();
const q=(id:string):Question=>({id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const questions=Array.from({length:20},(_,i)=>q(String(i+1)));
const e=(questionId:string,isCorrect:boolean,when:number,sessionId='s'):ScoredActivity=>({questionId,isCorrect,answeredAt:new Date(when).toISOString(),sessionId});
const concepts:CoachConcept[]=[{id:'weak',topicNumber:1,title:'Garantías',questions:questions.slice(0,3),studyAnchor:'T01-E01-R011'},{id:'other',topicNumber:2,title:'Otro',questions:questions.slice(3)}];
const practical:CoachCase={case:{id:'c1',curriculum_key:'gv_adm_c1_2026',case_number:1,title:'Caso',statement:'Texto',source_title:'Propio',source_pages:[]},progress:{id:'c1',title:'Caso',caseNumber:1,questionCount:4,answeredQuestions:0,completeAttempts:0,latestCompleteScore:null,lastAnsweredAt:null,reason:'Sin respuestas'},questionIds:['p1','p2','p3','p4']};
const plan=(activity:ScoredActivity[]=[],minutes=10,cases:CoachCase[]=[],examNear=false)=>buildC1TodayPlan({questions,concepts,cases,activity,minutes,now,examNear});
describe('C1 personal coach',()=>{
 it('chooses a verified study entry for new material',()=>{const p=plan();expect(p.kind).toBe('study');expect(p.study?.anchor).toBe('T01-E01-R011');});
 it('prioritizes a weak concept and excludes already answered today',()=>{const p=plan([e('1',false,now-86400000),e('2',false,now-3600000)]);expect(p.kind).toBe('practice');expect(p.theory[0].id).toBe('1');expect(p.theory.some(x=>x.id==='2')).toBe(false);});
 it('fits complete case into remaining budget without splitting it',()=>{const p=plan([],10,[practical]);expect(p.kind).toBe('practice');expect(p.case?.id).toBe('c1');expect(p.caseQuestionCount).toBe(4);expect(p.theory.length).toBe(2);expect(p.estimatedMinutes).toBe(10);});
 it('stops at daily target and does not treat duplicate answers as extra progress',()=>{const today=questions.slice(0,10).map(x=>e(x.id,true,now-1000));expect(plan([...today,today[0]]).kind).toBe('done');expect(plan([...today,today[0]]).todayCount).toBe(10);});
 it('does not schedule another case on a day with practical activity',()=>{expect(plan([e('p1',false,now-1000)],20,[practical]).case).toBeNull();});
 it('near exam prefers active practice to reading-first recommendation',()=>{expect(plan([],10,[],true).kind).toBe('practice');});
});
