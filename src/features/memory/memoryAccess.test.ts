import {act,renderHook,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {checkMemoryAccess,useMemoryAccess,MEMORY_ACCESS_CHANGE_EVENT} from './memoryAccess';
const mock=vi.hoisted(()=>({session:vi.fn(),rpc:vi.fn()}));
vi.mock('../../lib/supabaseClient',()=>({getSafeSupabaseSession:mock.session,supabase:{rpc:mock.rpc}}));
beforeEach(()=>{mock.session.mockResolvedValue({user:{id:'student-a'}});mock.rpc.mockResolvedValue({data:false,error:null});});
afterEach(()=>{vi.resetAllMocks();});
describe('MEMORIA access: explicit database grant',()=>{
  it('denies by default and checks the exact feature as the signed-in user',async()=>{
    expect(await checkMemoryAccess('student-a')).toBe(false);
    expect(mock.rpc).toHaveBeenCalledWith('kuantia_feature_enabled',{p_feature_key:'memory_learning'});
    mock.rpc.mockResolvedValue({data:true,error:null});
    expect(await checkMemoryAccess('student-a')).toBe(true);
  });
  it('fails closed on missing session, changed account, nonboolean result and errors',async()=>{
    mock.rpc.mockResolvedValue({data:true,error:null});
    expect(await checkMemoryAccess('student-b')).toBe(false);
    mock.session.mockResolvedValueOnce({user:{id:'student-a'}}).mockResolvedValueOnce({user:{id:'student-b'}});
    expect(await checkMemoryAccess('student-a')).toBe(false);
    mock.rpc.mockResolvedValue({data:'true',error:null});
    expect(await checkMemoryAccess('student-a')).toBe(false);
    mock.rpc.mockResolvedValue({data:true,error:{message:'denied'}});
    expect(await checkMemoryAccess('student-a')).toBe(false);
    mock.rpc.mockRejectedValue(Error('network'));
    expect(await checkMemoryAccess('student-a')).toBe(false);
    mock.session.mockResolvedValue(null);
    expect(await checkMemoryAccess('student-a')).toBe(false);
  });
  it('requires a new check on entry and removes access after revocation',async()=>{
    mock.rpc.mockResolvedValue({data:true,error:null});
    const h=renderHook(({active})=>useMemoryAccess('student-a',active),{initialProps:{active:false}});
    await waitFor(()=>expect(h.result.current).toBe('allowed'));
    let finish:(value:unknown)=>void=()=>{};
    mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
    h.rerender({active:true});
    expect(h.result.current).toBe('checking');
    await waitFor(()=>expect(mock.rpc).toHaveBeenCalledTimes(2));
    await act(async()=>finish({data:true,error:null}));
    await waitFor(()=>expect(h.result.current).toBe('allowed'));
    mock.rpc.mockResolvedValue({data:false,error:null});
    act(()=>window.dispatchEvent(new Event(MEMORY_ACCESS_CHANGE_EVENT)));
    await waitFor(()=>expect(h.result.current).toBe('denied'));
  });
  it('never carries an old allowance into a new account',async()=>{
    mock.rpc.mockResolvedValue({data:true,error:null});
    const h=renderHook(({id})=>useMemoryAccess(id,false),{initialProps:{id:'student-a'}});
    await waitFor(()=>expect(h.result.current).toBe('allowed'));
    h.rerender({id:'student-b'});
    expect(h.result.current).not.toBe('allowed');
    await waitFor(()=>expect(h.result.current).toBe('denied'));
  });
});
