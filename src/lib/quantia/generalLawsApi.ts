import { supabase } from '../supabaseClient';
import { readText } from '../quantiaMappers';
import type { GeneralLaw, GeneralLawBlock } from '../../types';
import {
  isMissingColumnError,
  isMissingRelationError,
  mapPracticeCloudError,
} from './cloudHelpers';

const readOptionalNumber = (value: unknown) => {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const GENERAL_LAWS_CURRICULUM = 'leyes_generales';
export const FALLBACK_GENERAL_LAW_39_2015_ID = '34736bf6-7cda-43da-8610-5aa5635af2cb';
export const GENERAL_LAWS_OPPOSITION_ID = '5a8841a0-5d52-4302-b17d-d5594bb370b2';

const mapGeneralLaw = (row: Record<string, unknown>): GeneralLaw | null => {
  const id = readText(row.id);
  const title = readText(row.title);
  if (!id || !title) return null;
  return {
    id,
    lawKey: readText(row.law_key ?? row.lawKey) ?? null,
    title,
    shortTitle: readText(row.short_title ?? row.shortTitle) ?? null,
    curriculumKey: readText(row.curriculum_key ?? row.curriculumKey) ?? null,
    status: readText(row.status) ?? null,
    sortOrder: readOptionalNumber(row.sort_order ?? row.sortOrder),
    publishedAt: readText(row.published_at ?? row.publishedAt) ?? null,
  };
};

const mapGeneralLawBlock = (
  row: Record<string, unknown>,
  questionCounts: Map<string, number>,
): GeneralLawBlock | null => {
  const id = readText(row.id);
  const lawId = readText(row.law_id ?? row.lawId);
  const title = readText(row.title);
  if (!id || !lawId || !title) return null;
  return {
    id,
    lawId,
    law_id: lawId,
    blockKey: readText(row.block_key ?? row.blockKey) ?? null,
    block_key: readText(row.block_key ?? row.blockKey) ?? null,
    title,
    titleKey: readText(row.title_key ?? row.titleKey) ?? null,
    title_key: readText(row.title_key ?? row.titleKey) ?? null,
    titleLabel: readText(row.title_label ?? row.titleLabel) ?? null,
    title_label: readText(row.title_label ?? row.titleLabel) ?? null,
    chapterKey: readText(row.chapter_key ?? row.chapterKey) ?? null,
    chapter_key: readText(row.chapter_key ?? row.chapterKey) ?? null,
    chapterLabel: readText(row.chapter_label ?? row.chapterLabel) ?? null,
    chapter_label: readText(row.chapter_label ?? row.chapterLabel) ?? null,
    sectionKey: readText(row.section_key ?? row.sectionKey) ?? null,
    section_key: readText(row.section_key ?? row.sectionKey) ?? null,
    sectionLabel: readText(row.section_label ?? row.sectionLabel) ?? null,
    section_label: readText(row.section_label ?? row.sectionLabel) ?? null,
    sortOrder: readOptionalNumber(row.sort_order ?? row.sortOrder),
    sort_order: readOptionalNumber(row.sort_order ?? row.sortOrder),
    trainingFocus: readText(row.training_focus ?? row.trainingFocus) ?? null,
    training_focus: readText(row.training_focus ?? row.trainingFocus) ?? null,
    minQuestionsForTraining: readOptionalNumber(row.min_questions_for_training ?? row.minQuestionsForTraining),
    min_questions_for_training: readOptionalNumber(row.min_questions_for_training ?? row.minQuestionsForTraining),
    status: readText(row.status) ?? null,
    questionCount: questionCounts.get(id) ?? 0,
    question_count: questionCounts.get(id) ?? 0,
  };
};

const fallbackGeneralLaw39: GeneralLaw = {
  id: FALLBACK_GENERAL_LAW_39_2015_ID,
  lawKey: 'l39_2015_procedimiento_administrativo',
  title: 'Ley 39/2015 del Procedimiento Administrativo Común de las Administraciones Públicas',
  shortTitle: 'Ley 39/2015',
  curriculumKey: GENERAL_LAWS_CURRICULUM,
  status: 'fallback',
  sortOrder: 10,
  publishedAt: null,
};

export const getPublishedGeneralLaws = async (
  curriculumKey = GENERAL_LAWS_CURRICULUM,
): Promise<GeneralLaw[]> => {
  const { data, error } = await supabase
    .schema('app')
    .from('general_laws')
    .select('id,law_key,curriculum_key,title,short_title,status,sort_order,published_at')
    .eq('curriculum_key', curriculumKey)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true });

  if (error) {
    if (isMissingRelationError(error) || isMissingColumnError(error)) return [fallbackGeneralLaw39];
    throw new Error(mapPracticeCloudError(error));
  }

  const laws = ((data ?? []) as Array<Record<string, unknown>>)
    .map(mapGeneralLaw)
    .filter((law): law is GeneralLaw => Boolean(law));

  return laws.length > 0 ? laws : [fallbackGeneralLaw39];
};

export const getPublishedGeneralLawBlocks = async (
  lawId: string,
  options?: { curriculumKey?: string },
): Promise<GeneralLawBlock[]> => {
  const normalizedLawId = readText(lawId);
  if (!normalizedLawId) return [];
  const curriculumKey = readText(options?.curriculumKey) ?? GENERAL_LAWS_CURRICULUM;

  const baseBlockSelect = 'id,law_id,block_key,title,sort_order,training_focus,min_questions_for_training,status';
  const structuredBlockSelect =
    'id,law_id,block_key,title,title_key,title_label,chapter_key,chapter_label,section_key,section_label,sort_order,training_focus,min_questions_for_training,status';
  const buildBlocksQuery = (columns: string) =>
    supabase
      .schema('app')
      .from('general_law_blocks')
      .select(columns)
      .eq('law_id', normalizedLawId)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true });

  let blockResult = await buildBlocksQuery(structuredBlockSelect);
  if (blockResult.error && isMissingColumnError(blockResult.error)) {
    blockResult = await buildBlocksQuery(baseBlockSelect);
  }

  const { data, error } = blockResult;

  if (error) {
    if (isMissingRelationError(error) || isMissingColumnError(error)) return [];
    throw new Error(mapPracticeCloudError(error));
  }

  const blockRows = (data ?? []) as unknown as Array<Record<string, unknown>>;
  const blockIds = blockRows
    .map((row) => readText(row.id))
    .filter((value): value is string => Boolean(value));

  const questionCounts = new Map<string, number>();
  if (blockIds.length > 0) {
    const { data: questionRows } = await supabase
      .from('preguntas')
      .select('general_law_block_id')
      .eq('opposition_id', GENERAL_LAWS_OPPOSITION_ID)
      .eq('curriculum', GENERAL_LAWS_CURRICULUM)
      .eq('curriculum_key', curriculumKey)
      .eq('grupo', 'especifico')
      .eq('question_scope_key', 'specific')
      .eq('general_law_id', normalizedLawId)
      .in('general_law_block_id', blockIds)
      .limit(5000);

    for (const row of (questionRows ?? []) as Array<Record<string, unknown>>) {
      const blockId = readText(row.general_law_block_id);
      if (!blockId) continue;
      questionCounts.set(blockId, (questionCounts.get(blockId) ?? 0) + 1);
    }
  }

  return blockRows
    .map((row) => mapGeneralLawBlock(row, questionCounts))
    .filter((block): block is GeneralLawBlock => Boolean(block));
};

