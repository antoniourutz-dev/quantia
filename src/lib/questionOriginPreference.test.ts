import { describe,it,expect } from 'vitest';
import { allowedQuestionOrigins, matchesQuestionOrigin, isOriginManagedCurriculum } from './questionOriginPreference';
describe('question origin preference',()=>{
  it('includes both sources by default',()=>expect(allowedQuestionOrigins('all')).toEqual(['own','academy','official']));
  it('keeps official and academy external without conflating approval',()=>{
    expect(matchesQuestionOrigin('academy','external')).toBe(true);
    expect(matchesQuestionOrigin('official','external')).toBe(true);
    expect(matchesQuestionOrigin('own','external')).toBe(false);
    expect(matchesQuestionOrigin('academy','own')).toBe(false);
  });
  it('limits rollout to the C1 catalog',()=>{
    expect(isOriginManagedCurriculum('gv_adm_c1_2026')).toBe(true);
    expect(isOriginManagedCurriculum('osakidetza_admin')).toBe(false);
  });
});
