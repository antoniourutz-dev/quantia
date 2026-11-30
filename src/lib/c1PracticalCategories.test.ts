import {describe,it,expect} from 'vitest';
import {groupC1PracticalCases,practicalCardStatus} from './c1PracticalCategories';
import type {PracticalCase} from './practicalCases';
import type {CaseProgress} from './c1CaseProgress';
const c=(id:string,case_number:number):PracticalCase=>({id,case_number,curriculum_key:'gv_adm_c1_2026',title:'Caso',statement:'Texto',source_title:'PDF',source_pages:[]});
describe('Practical categories',()=>{
 it('classifies verified stable IDs and does not guess from case numbers',()=>{
 const rows=groupC1PracticalCases([c('unknown',1),c('ba9dd8b0-c665-5261-811f-60cd753d41fb',99),c('616be717-97b2-5336-9925-ea3ad1d15a2d',11)]);
 expect(rows.map(r=>[r.id,r.cases.map(x=>x.case_number)])).toEqual([['presupuesto',[99]],['procedimiento',[11]],['otros',[1]]]);
 });
 it('keeps unknown progress distinct from not started and partial from complete',()=>{
 const p:CaseProgress={id:'x',title:'Caso',caseNumber:1,questionCount:6,answeredQuestions:0,completeAttempts:0,latestCompleteScore:null,lastAnsweredAt:null,reason:''};
 expect(practicalCardStatus(undefined)).toBeNull();
 expect(practicalCardStatus(p)).toBe('Sin empezar');
 expect(practicalCardStatus({...p,answeredQuestions:1})).toBe('En curso');
 expect(practicalCardStatus({...p,answeredQuestions:6,completeAttempts:1,latestCompleteScore:0.666})).toBe('Último resultado: 67%');
 });
});
