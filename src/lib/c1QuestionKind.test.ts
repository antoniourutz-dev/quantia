import { beforeEach, describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./supabaseClient', () => ({supabase:{rpc}}));
import { clearC1PracticalQuestionIdsCache, loadC1PracticalQuestionIds, filterC1QuestionKind } from './c1QuestionKind';
describe('C1 question classification', () => {
  beforeEach(() => {
    rpc.mockReset();
    clearC1PracticalQuestionIdsCache();
  });
  it('excludes every linked question from theory, including drafts', async () => {
    rpc.mockResolvedValueOnce({data:['2','3'],error:null});
    const linked = await loadC1PracticalQuestionIds();
    const rows = ['1','2','3','4'].map(id=>({id}));
    expect(filterC1QuestionKind(rows,linked,'theory').map(q=>q.id)).toEqual(['1','4']);
    expect(filterC1QuestionKind(rows,linked,'practical').map(q=>q.id)).toEqual(['2','3']);
  });
  it('deduplicates concurrent lookups and caches valid results without caching errors', async () => {
    rpc.mockResolvedValueOnce({data:['2','3'],error:null});
    const [first, second] = await Promise.all([loadC1PracticalQuestionIds(), loadC1PracticalQuestionIds()]);
    const third = await loadC1PracticalQuestionIds();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect([...first]).toEqual(['2','3']);
    expect([...second]).toEqual(['2','3']);
    expect([...third]).toEqual(['2','3']);
  });
  it('fails closed if the classification is unavailable or malformed', async () => {
    rpc.mockResolvedValueOnce({data:null,error:{message:'denied'}});
    await expect(loadC1PracticalQuestionIds()).rejects.toThrow('separación');
    rpc.mockResolvedValueOnce({data:[2],error:null});
    await expect(loadC1PracticalQuestionIds()).rejects.toThrow('separación');
  });
});
