import { supabase } from './supabaseClient';
import {
  DEFAULT_PENALTY_RULE,
  isPenaltyRuleId,
  readPenaltyRule,
  writePenaltyRule,
  type PenaltyRuleId,
} from './netScore';
import {
  clearVisibleCurriculumIds,
  readVisibleCurriculumIds,
  writeVisibleCurriculumIds,
} from './curriculumVisibility';
import {
  normalizePracticeModeIds,
  readVisiblePracticeModeIds,
  writeVisiblePracticeModeIds,
  type PracticeModeVisibilityId,
} from './practiceModeVisibility';
import {
  DEFAULT_CUSTOM_PRACTICE_SUPPORT,
  readCustomPracticeSupport,
  writeCustomPracticeSupport,
} from './customPracticePreferences';
import type { CustomPracticeSupportMode } from '../domain/customPractice/customPracticeTypes';

export interface UserPreferences {
  penaltyRule: PenaltyRuleId;
  visibleCurriculumIds: string[] | null;
  visiblePracticeModeIds: PracticeModeVisibilityId[];
  customSupportMode: CustomPracticeSupportMode;
}

const PREFERENCES_COLUMNS =
  'user_id, penalty_rule, visible_curriculum_ids, visible_practice_mode_ids, custom_support_mode, updated_at';

const normalizeSupportMode = (value: unknown): CustomPracticeSupportMode => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return DEFAULT_CUSTOM_PRACTICE_SUPPORT;
  }
  const record = value as Record<string, unknown>;
  return {
    showMarks: typeof record.showMarks === 'boolean' ? record.showMarks : DEFAULT_CUSTOM_PRACTICE_SUPPORT.showMarks,
    showNotes: typeof record.showNotes === 'boolean' ? record.showNotes : DEFAULT_CUSTOM_PRACTICE_SUPPORT.showNotes,
  };
};

const normalizeCurriculumIds = (value: unknown): string[] | null => {
  if (!Array.isArray(value)) return null;
  const cleaned = Array.from(
    new Set(value.map((item) => String(item ?? '').trim()).filter(Boolean)),
  );
  return cleaned.length > 0 ? cleaned : null;
};

export const readLocalUserPreferences = (userId: string): UserPreferences => ({
  penaltyRule: readPenaltyRule(userId),
  visibleCurriculumIds: readVisibleCurriculumIds(userId),
  visiblePracticeModeIds: readVisiblePracticeModeIds(userId),
  customSupportMode: readCustomPracticeSupport(userId),
});

export const writeLocalUserPreferences = (
  userId: string,
  patch: Partial<UserPreferences>,
): void => {
  if (patch.penaltyRule !== undefined) {
    writePenaltyRule(userId, patch.penaltyRule);
  }
  if (patch.visibleCurriculumIds === null) {
    clearVisibleCurriculumIds(userId);
  } else if (patch.visibleCurriculumIds !== undefined) {
    writeVisibleCurriculumIds(userId, patch.visibleCurriculumIds);
  }
  if (patch.visiblePracticeModeIds !== undefined) {
    writeVisiblePracticeModeIds(userId, patch.visiblePracticeModeIds);
  }
  if (patch.customSupportMode !== undefined) {
    writeCustomPracticeSupport(userId, patch.customSupportMode);
  }
};

export const fetchCloudUserPreferences = async (
  userId: string,
): Promise<UserPreferences | null> => {
  const trimmed = String(userId ?? '').trim();
  if (!trimmed) return null;

  try {
    const { data, error } = await supabase
      .from('user_preferences')
      .select(PREFERENCES_COLUMNS)
      .eq('user_id', trimmed)
      .maybeSingle();

    if (error || !data) return null;

    const row = data as Record<string, unknown>;
    const normalized: UserPreferences = {
      penaltyRule: isPenaltyRuleId(row.penalty_rule) ? row.penalty_rule : DEFAULT_PENALTY_RULE,
      visibleCurriculumIds: normalizeCurriculumIds(row.visible_curriculum_ids),
      visiblePracticeModeIds: normalizePracticeModeIds(row.visible_practice_mode_ids),
      customSupportMode: normalizeSupportMode(row.custom_support_mode),
    };

    writeLocalUserPreferences(trimmed, normalized);
    return normalized;
  } catch {
    return null;
  }
};

export const saveUserPreferences = async (
  userId: string,
  patch: Partial<UserPreferences>,
): Promise<{ preferences: UserPreferences; syncedToCloud: boolean }> => {
  const trimmed = String(userId ?? '').trim();
  const current = readLocalUserPreferences(trimmed);
  const merged: UserPreferences = {
    penaltyRule: patch.penaltyRule ?? current.penaltyRule,
    visibleCurriculumIds:
      patch.visibleCurriculumIds !== undefined
        ? patch.visibleCurriculumIds
        : current.visibleCurriculumIds,
    visiblePracticeModeIds: patch.visiblePracticeModeIds ?? current.visiblePracticeModeIds,
    customSupportMode: patch.customSupportMode ?? current.customSupportMode,
  };

  writeLocalUserPreferences(trimmed, merged);

  if (!trimmed) {
    return { preferences: merged, syncedToCloud: false };
  }

  const cloudPayload: Record<string, unknown> = {
    user_id: trimmed,
    updated_at: new Date().toISOString(),
  };
  if (patch.penaltyRule !== undefined) {
    cloudPayload.penalty_rule = merged.penaltyRule;
  }
  if (patch.visibleCurriculumIds !== undefined) {
    cloudPayload.visible_curriculum_ids = merged.visibleCurriculumIds;
  }
  if (patch.visiblePracticeModeIds !== undefined) {
    cloudPayload.visible_practice_mode_ids = merged.visiblePracticeModeIds;
  }
  if (patch.customSupportMode !== undefined) {
    cloudPayload.custom_support_mode = merged.customSupportMode;
  }

  try {
    const { error } = await supabase
      .from('user_preferences')
      .upsert(cloudPayload, { onConflict: 'user_id' });

    return { preferences: merged, syncedToCloud: !error };
  } catch {
    return { preferences: merged, syncedToCloud: false };
  }
};
