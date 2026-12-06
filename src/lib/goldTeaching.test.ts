import {describe,it,expect} from 'vitest';
import {diagnoseGoldTeachingDemand,buildGoldTeachingSupport,goldConfirmedFocusOutcome,type GoldTeachingQuestion} from './goldTeaching';
const now=Date.parse('2026-12-05T12:00:00Z');
const focus:GoldTeachingQuestion={id:'1',stem:'Señale la alternativa INCORRECTA respecto del artículo 33.3:',explanation:'Explicación editorial existente.',reference:'Referencia de prueba',isFocus:true};
const complementary:GoldTeachingQuestion={id:'2',stem:'¿De qué plazo dispone el órgano?',explanation:'Explicación de otro conocimiento.',isFocus:false};
const base={phase:'reading' as const,round:1,focusQuestionId:'1',questions:[focus,complementary],now};
const observation=(questionId:string,isCorrect:boolean,day=4,sessionId='s1')=>({questionId,isCorrect,sessionId,answeredAt:'2026-12-0'+day+'T10:00:00Z'});
describe('GOLD deterministic teaching demand',()=>{
 it.each([
  ['Señale la alternativa INCORRECTA respecto de la iniciativa de reforma:',null,'negative'],
  ['¿Cuál de las siguientes afirmaciones es INCORRECTA?',null,'negative'],
  ['De los siguientes principios, señale el que NO figura literalmente:',null,'negative'],
  ['¿De qué plazo dispone la Comisión?',null,'deadline'],
  ['¿Qué órgano ejerce esta función?',null,'competence'],
  ['¿Cuál es la excepción?',null,'exception'],
  ['¿Qué expresión se recoge literalmente?',null,'literal'],
  ['Un supuesto con hechos. ¿Qué procede?', 'aplicacion','application'],
  ['Dos conceptos. ¿Cuál es la diferencia?', 'contraste','contrast'],
  ['Señale la afirmación correcta sobre la prohibición.',null,'general']
 ])('classifies the explicit task: %s',(stem,operation,kind)=>expect(diagnoseGoldTeachingDemand(stem,operation).kind).toBe(kind));
 it('does not equate mentioning an organ or a prohibition with an incorrect-question task',()=>expect(diagnoseGoldTeachingDemand('Según el artículo, el órgano no puede actuar. ¿Qué requisito se establece?').kind).toBe('general'));
});
describe('GOLD source-bound interventions',()=>{
 it('does not reveal a solution during the first reading, even with earlier errors',()=>{
  const result=buildGoldTeachingSupport({...base,observations:[observation('1',false)]});
  expect(result).toMatchObject({basis:'target',focus:true,explanation:null,reference:null});
  expect(result?.strategy).toBe(result?.diagnosis.instruction);
 });
 it('changes the learning method in round two even without historical evidence',()=>{
  const result=buildGoldTeachingSupport({...base,round:2});
  expect(result).toMatchObject({basis:'target',explanation:null});expect(result?.strategy).toBe(result?.diagnosis.alternative);
 });
 it('uses the original explanation only when supported by a recorded error',()=>{
  const r=buildGoldTeachingSupport({...base,round:2,observations:[observation('1',false)]});
  expect(r).toMatchObject({basis:'recorded_error',focus:true,explanation:focus.explanation,reference:focus.reference});
 });
 it('does not claim the focus was wrong when the recorded error was complementary',()=>{
  const r=buildGoldTeachingSupport({...base,round:2,observations:[observation('1',true),observation('2',false)]});
  expect(r).toMatchObject({basis:'recorded_error',focus:false,explanation:complementary.explanation,diagnosis:{kind:'deadline'}});
 });
 it('ignores future, invalid, foreign-item and superseded observations',()=>{
  const r=buildGoldTeachingSupport({...base,round:2,observations:[observation('1',false,3),observation('1',true,4),observation('2',false,6),observation('999',false),observation('2',false,4,'')]});
  expect(r).toMatchObject({basis:'target',explanation:null});
 });
 it('uses confirmed feedback instead of earlier activity and separates complementary errors',()=>{
  const r=buildGoldTeachingSupport({...base,phase:'feedback',confirmed:[{question_id:'1',correct:true},{question_id:'2',correct:false}],observations:[observation('1',false)]});
  expect(r).toMatchObject({basis:'confirmed_result',focus:false,explanation:complementary.explanation});
 });
 it('prefers a failed focus item when both kinds failed',()=>{
  expect(buildGoldTeachingSupport({...base,phase:'feedback',confirmed:[{question_id:'2',correct:false},{question_id:'1',correct:false}]})).toMatchObject({focus:true,explanation:focus.explanation});
 });
 it('does not fabricate an error or explanation for missing evidence or a missing focus',()=>{
  expect(buildGoldTeachingSupport({...base,phase:'feedback',confirmed:[{question_id:'1',correct:true}]})).toBeNull();
  expect(buildGoldTeachingSupport({...base,questions:[complementary]})).toBeNull();
  expect(buildGoldTeachingSupport({...base,phase:'feedback',questions:[{...focus,explanation:'Sin explicación disponible.'}],confirmed:[{question_id:'1',correct:false}]})).toMatchObject({explanation:null});
 });
});

describe('GOLD confirmed focus outcome',()=>{
 it('distinguishes an incorrect complementary item from a correct target',()=>{
  expect(goldConfirmedFocusOutcome([1],[{question_id:'1',correct:true},{question_id:'2',correct:false}])).toBe('correct');
 });
 it('does not treat an unobserved target as correct',()=>{
  expect(goldConfirmedFocusOutcome([1],[{question_id:'2',correct:true}])).toBe('unknown');
 });
 it('identifies an observed target error even with partial evidence',()=>{
  expect(goldConfirmedFocusOutcome([1,2],[{question_id:'2',correct:false}])).toBe('incorrect');
 });
 it('rejects inconsistent evidence and legacy assignments without a focus subset',()=>{
  expect(goldConfirmedFocusOutcome([1],[{question_id:'1',correct:true},{question_id:'1',correct:false}])).toBe('unknown');
  expect(goldConfirmedFocusOutcome(null,[{question_id:'1',correct:true}])).toBe('unknown');
 });
});
