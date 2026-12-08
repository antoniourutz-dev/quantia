import {describe,it,expect} from 'vitest';
import {parseRecordedPresentation} from '../../supabase/functions/_shared/syncPracticePayload';
describe('recorded presentation telemetry',()=>{
 const valid={version:2,provenance:'recorded',order:['c','a','d','b'],sourceKey:'100:ab12'};
 it('preserves canonical identities and exact permutation',()=>expect(parseRecordedPresentation(valid)).toEqual(valid));
 it('ignores reconstructed, invalid and absent presentation',()=>{
   for(const input of [null,undefined,{...valid,provenance:'reconstructed'},{...valid,order:['a','a','c','d']},{...valid,version:99},{...valid,sourceKey:'bad'}])expect(parseRecordedPresentation(input)).toBeNull();
 });
});
