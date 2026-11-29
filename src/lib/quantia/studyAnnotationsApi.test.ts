import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as supabaseClient from '../supabaseClient';
import {
  clearStudyLocalState,
  getAllUserStudyData,
  getStudyData,
  saveStudyData,
} from './studyAnnotationsApi';

const buildSession = (userId: string) =>
  ({ user: { id: userId } }) as unknown as Awaited<
    ReturnType<typeof supabaseClient.getSafeSupabaseSession>
  >;

describe('studyAnnotationsApi (Ola 1 security & atomicity)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('aísla notas y subrayados por userId sin fugas entre usuarios en el mismo navegador', async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    const deleteSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      }),
    });

    vi.spyOn(supabaseClient.supabase, 'from').mockImplementation((table: string) => {
      if (table === 'user_highlights_v2' || table === 'user_notes') {
        return {
          upsert: upsertSpy,
          delete: deleteSpy,
          select: () => ({
            in: () => ({
              eq: async () => ({ data: [], error: null }),
            }),
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        } as unknown as ReturnType<typeof supabaseClient.supabase.from>;
      }
      return {
        select: () => ({
          in: () => ({
            eq: async () => ({ data: [], error: null }),
          }),
          eq: async () => ({ data: [], error: null }),
        }),
      } as unknown as ReturnType<typeof supabaseClient.supabase.from>;
    });

    // User A saves private note and highlight
    const sessionSpy = vi
      .spyOn(supabaseClient, 'getSafeSupabaseSession')
      .mockResolvedValue(buildSession('user-A'));

    await saveStudyData('q-1', {
      highlights: [{ id: '0:5:key', startIndex: 0, endIndex: 5, type: 'key' }],
      notes: 'Nota privada de A',
    });

    // Atomic upserts must be used without prior destructive deletes for non-empty content
    expect(upsertSpy).toHaveBeenCalledTimes(2);
    expect(deleteSpy).not.toHaveBeenCalled();

    // User B logs in on the same browser -> must NOT see User A's local notes or highlights
    sessionSpy.mockResolvedValue(buildSession('user-B'));
    const dataForB = await getStudyData(['q-1']);
    expect(dataForB.notes['q-1']).toBeUndefined();
    expect(dataForB.highlights['q-1']).toBeUndefined();

    const libraryForB = await getAllUserStudyData();
    expect(libraryForB.notes['q-1']).toBeUndefined();
    expect(libraryForB.highlights['q-1']).toBeUndefined();

    // clearStudyLocalState removes both legacy unscoped and user-scoped keys
    window.localStorage.setItem('quantia_study_state', JSON.stringify({ notes: { 'q-old': 'legacy' }, highlights: {} }));
    clearStudyLocalState('user-A');
    expect(window.localStorage.getItem('quantia_study_state')).toBeNull();
    expect(window.localStorage.getItem('quantia_study_state:user-A')).toBeNull();
  });
});
