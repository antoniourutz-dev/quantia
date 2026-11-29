import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabaseClient';
import {
  fetchCloudUserPreferences,
  readLocalUserPreferences,
  saveUserPreferences,
} from './userPreferencesApi';

describe('userPreferencesApi', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hidrata preferencias desde Supabase y actualiza la caché local', async () => {
    vi.spyOn(supabase, 'from').mockImplementation(() => {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                user_id: 'user-sync-1',
                penalty_rule: 'third',
                visible_curriculum_ids: ['osakidetza_admin', 'goi_teknikaria'],
                visible_practice_mode_ids: ['quick', 'simulacro'],
                custom_support_mode: { showMarks: false, showNotes: true },
              },
              error: null,
            }),
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>;
    });

    const cloud = await fetchCloudUserPreferences('user-sync-1');
    expect(cloud).toEqual({
      penaltyRule: 'third',
      visibleCurriculumIds: ['osakidetza_admin', 'goi_teknikaria'],
      visiblePracticeModeIds: ['standard', 'simulacro'],
      customSupportMode: { showMarks: false, showNotes: true },
    });

    // Local cache must reflect cloud values
    expect(readLocalUserPreferences('user-sync-1')).toEqual(cloud);
  });

  it('guarda cambios parciales en caché local y hace upsert en Supabase', async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    vi.spyOn(supabase, 'from').mockImplementation(() => {
      return {
        upsert: upsertSpy,
      } as unknown as ReturnType<typeof supabase.from>;
    });

    const res = await saveUserPreferences('user-sync-2', {
      penaltyRule: 'quarter',
      customSupportMode: { showMarks: false, showNotes: false },
    });

    expect(res.syncedToCloud).toBe(true);
    expect(res.preferences.penaltyRule).toBe('quarter');
    expect(res.preferences.customSupportMode).toEqual({ showMarks: false, showNotes: false });
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-sync-2',
        penalty_rule: 'quarter',
        custom_support_mode: { showMarks: false, showNotes: false },
      }),
      { onConflict: 'user_id' },
    );
    expect(readLocalUserPreferences('user-sync-2').penaltyRule).toBe('quarter');
  });

  it('mantiene el guardado local sin fallar cuando la tabla aún no existe (42P01)', async () => {
    vi.spyOn(supabase, 'from').mockImplementation(() => {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: null,
              error: { code: '42P01', message: 'relation "user_preferences" does not exist' },
            }),
          }),
        }),
        upsert: async () => ({
          error: { code: '42P01', message: 'relation "user_preferences" does not exist' },
        }),
      } as unknown as ReturnType<typeof supabase.from>;
    });

    expect(await fetchCloudUserPreferences('user-sync-3')).toBeNull();
    const saved = await saveUserPreferences('user-sync-3', { penaltyRule: 'third' });
    expect(saved.syncedToCloud).toBe(false);
    expect(readLocalUserPreferences('user-sync-3').penaltyRule).toBe('third');
  });

  it('no sobrescribe columnas no modificadas en cloud y limpia visibleCurriculumIds cuando es null', async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    vi.spyOn(supabase, 'from').mockImplementation(() => {
      return {
        upsert: upsertSpy,
      } as unknown as ReturnType<typeof supabase.from>;
    });

    await saveUserPreferences('user-sync-4', { visibleCurriculumIds: ['administrativo'] });
    expect(readLocalUserPreferences('user-sync-4').visibleCurriculumIds).toEqual(['administrativo']);

    upsertSpy.mockClear();
    await saveUserPreferences('user-sync-4', { penaltyRule: 'third' });
    const partialPayload = upsertSpy.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(partialPayload).toMatchObject({ user_id: 'user-sync-4', penalty_rule: 'third' });
    expect('visible_curriculum_ids' in partialPayload).toBe(false);

    await saveUserPreferences('user-sync-4', { visibleCurriculumIds: null });
    expect(readLocalUserPreferences('user-sync-4').visibleCurriculumIds).toBeNull();
  });
});
