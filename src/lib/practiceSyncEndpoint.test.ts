import {describe,it,expect,vi} from 'vitest';
import {resolvePracticeSyncEndpoint} from './practiceSyncEndpoint';
describe('C1-only rollout',()=>{
 it('never checks or reroutes another opposition',async()=>{
   const read=vi.fn();
   expect(await resolvePracticeSyncEndpoint('osakidetza_admin',read)).toBe('sync-practice-session');
   expect(read).not.toHaveBeenCalled();
 });
 it('routes only an explicitly enabled C1 account to the separate endpoint',async()=>{
   expect(await resolvePracticeSyncEndpoint('gv_adm_c1_2026',async()=>({data:true,error:null}))).toBe('sync-practice-session-c1');
   expect(await resolvePracticeSyncEndpoint('gv_adm_c1_2026',async()=>({data:false,error:null}))).toBe('sync-practice-session');
 });
 it('does not silently use the old endpoint if pilot status is unknown',async()=>{
   await expect(resolvePracticeSyncEndpoint('gv_adm_c1_2026',async()=>({data:null,error:{message:'unavailable'}}))).rejects.toThrow();
   await expect(resolvePracticeSyncEndpoint('gv_adm_c1_2026',async()=>({data:[],error:null}))).rejects.toThrow();
 });
});
