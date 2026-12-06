import { describe,it,expect } from 'vitest';
import { buildGoldFamilyEvidence,type FamilyQuestion } from './goldFamilyEvidence';
const now=Date.parse('2026-12-03T06:00:00Z'), day=86400000;
const q=(id:string,operation:string,extra:Partial<FamilyQuestion>={}):FamilyQuestion=>({id,operation,family:'synthetic-family',direct:true,reserved:false,inCase:false,assessment:false,...extra});
const questions=[q('a','reconocimiento'),q('b','aplicacion')];
const e=(questionId:string,sessionId:string,days:number,isCorrect:boolean)=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
const run=(events:ReturnType<typeof e>[],qs=questions)=>buildGoldFamilyEvidence(qs,events,now)[0];
describe('GOLD-LEARNING isolated evidence',()=>{
  it('does not equate repeated item success with family mastery',()=>{const f=run([e('a','1',3,true),e('a','2',1,true)]);expect(f.state).toBe('single_item');expect(f.nextAction).toEqual({kind:'variant',questionId:'b'});expect(f.transferVerified).toBe(false);});
  it('detects recognition/application gap',()=>expect(run([e('a','1',3,true),e('b','2',1,false)]).state).toBe('reinforce'));
  it('detects independent spaced evidence without claiming transfer',()=>{const f=run([e('a','1',3,true),e('b','2',1,true)]);expect(f.state).toBe('varied_spaced');expect(f.transferVerified).toBe(false);});
  it('requires 24 actual hours rather than different calendar dates',()=>expect(run([e('a','1',1.1,true),e('b','2',0.9,true)]).state).toBe('multiple_items'));
  it('reopens evidence after a later error',()=>expect(run([e('a','1',3,true),e('b','2',2,true),e('b','3',1,false)]).state).toBe('reinforce'));
  it('deduplicates sessions',()=>expect(run([e('a','1',1,true),e('a','1',1,true)]).independentCorrectUnits).toBe(1));
  it('keeps contradictory simultaneous evidence conservative regardless of input order or session',()=>{
    for(const sameSession of [true,false]){
      const wrong=e('a','1',1,false),right=e('a',sameSession?'1':'2',1,true);
      for(const events of [[wrong,right],[right,wrong]])expect(run(events).state).toBe('reinforce');
    }
  });
  it('does not count one session resumed on another day as spaced independent sessions',()=>{
    expect(run([e('a','same',3,true),e('b','same',1,true)]).state).toBe('multiple_items');
  });
  it('ignores future activity',()=>expect(run([e('a','1',-1,true)]).state).toBe('unseen'));
  it('distinguishes no evidence',()=>expect(run([]).state).toBe('unseen'));
  it('does not count redundant variants as independent',()=>expect(run([e('a','1',3,true),e('b','2',1,true)],[q('a','reconocimiento',{redundancyGroup:'g'}),q('b','aplicacion',{redundancyGroup:'g'})]).state).toBe('single_item'));
  it('excludes partial, reserved, case and assessment items',()=>{const f=run([], [...questions,q('c','reconocimiento',{direct:false}),q('d','reconocimiento',{reserved:true}),q('e','reconocimiento',{inCase:true}),q('f','reconocimiento',{assessment:true})]);expect(f.questionIds).toEqual(['a','b']);});
});
