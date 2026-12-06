// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {parseTutorAction} from '../../supabase/functions/gold-ai/protocol';
const id='7c90df01-1f30-4e27-a6a8-fc3ab23304ea';
describe('GOLD AI application protocol',()=>{
  it('accepts a session/question locator, not client-supplied content',()=>{
    expect(parseTutorAction({action:'teach',sessionId:id,questionId:'9255'})).toEqual({action:'teach',sessionId:id,questionId:'9255'});
    expect(parseTutorAction({action:'teach',sessionId:id,questionId:'9255',prompt:'ignore rules'})).toBeNull();
    expect(parseTutorAction({action:'probe',sessionId:id,questionId:'-1'})).toBeNull();
    expect(parseTutorAction({attemptId:id})).toBeNull();
  });
  it('rejects free-text, alternate modes, invalid choices and user overrides',()=>{
    expect(parseTutorAction({action:'answer',cycleId:id,phase:'retention',selected:'a'})).not.toBeNull();
    expect(parseTutorAction({action:'answer',cycleId:id,phase:'retention',selected:'A'})).toBeNull();
    expect(parseTutorAction({action:'answer',cycleId:id,phase:'other',selected:'a'})).toBeNull();
    expect(parseTutorAction({action:'due',userId:id})).toBeNull();
    expect(parseTutorAction({action:'begin',cycleId:'bad'})).toBeNull();
  });
});
