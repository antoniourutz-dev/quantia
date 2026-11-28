import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  getCurriculumCategoryGroupLabel,
  getCurriculumCategoryOptions,
  getPublishedGeneralLawBlocks,
  getPublishedGeneralLaws,
  type DashboardBundle,
} from '../../lib/quantiaApi';
import { useGeneralLawArticles } from '../../hooks/useGeneralLawArticles';
import { useGeneralLawTrainingSelection } from '../../hooks/useGeneralLawTrainingSelection';
import type { AppLocale } from '../../lib/locale';
import type {
  GeneralLaw,
  GeneralLawBlock,
  GeneralLawTrainingSelection,
  PracticeFilters,
} from '../../types';

const GENERAL_LAWS_OPPOSITION_UUID = '5a8841a0-5d52-4302-b17d-d5594bb370b2';

export function useGeneralLawShellState(params: {
  session: Session;
  curriculum: string;
  locale: AppLocale;
  isLawSelectionCurriculum: boolean;
  bundle: DashboardBundle | null;
  t: (es: string, eu: string) => string;
}) {
  const { session, curriculum, locale, isLawSelectionCurriculum, bundle, t } = params;

  const [discoveredLawOptions, setDiscoveredLawOptions] = useState<string[]>([]);
  const [discoveredLawOptionsLoading, setDiscoveredLawOptionsLoading] = useState(false);
  const [generalLawOptions, setGeneralLawOptions] = useState<GeneralLaw[]>([]);
  const [activeGeneralLawId, setActiveGeneralLawId] = useState<string | null>(null);
  const [generalLawBlocks, setGeneralLawBlocks] = useState<GeneralLawBlock[]>([]);
  const [generalLawBlocksLoading, setGeneralLawBlocksLoading] = useState(false);
  const [officialArticleCounts, setOfficialArticleCounts] = useState<Record<string, number>>({});
  const [generalLawBlockSelectionError, setGeneralLawBlockSelectionError] = useState<string | null>(null);

  const bundleLawOptions = useMemo(() => {
    const labels = (bundle?.practiceState.learningDashboardV2?.lawBreakdown ?? [])
      .map((item) => getCurriculumCategoryGroupLabel(curriculum, item.ley_referencia))
      .map((value) => String(value ?? '').trim())
      .filter(Boolean);

    return Array.from(new Set(labels)).sort((a, b) => a.localeCompare(b, locale === 'eu' ? 'eu' : 'es'));
  }, [bundle, curriculum, locale]);

  const lawOptions = useMemo(() => {
    const labels = [...bundleLawOptions, ...discoveredLawOptions]
      .map((value) => value.trim())
      .filter(Boolean);

    return Array.from(new Set(labels)).sort((a, b) => a.localeCompare(b, locale === 'eu' ? 'eu' : 'es'));
  }, [bundleLawOptions, discoveredLawOptions, locale]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum) {
      setDiscoveredLawOptions([]);
      setDiscoveredLawOptionsLoading(false);
      return;
    }

    let disposed = false;
    setDiscoveredLawOptionsLoading(true);

    getCurriculumCategoryOptions(curriculum)
      .then((options) => {
        if (disposed) return;
        setDiscoveredLawOptions(options);
      })
      .catch(() => {
        if (disposed) return;
        setDiscoveredLawOptions([]);
      })
      .finally(() => {
        if (!disposed) {
          setDiscoveredLawOptionsLoading(false);
        }
      });

    return () => {
      disposed = true;
    };
  }, [curriculum, isLawSelectionCurriculum, session]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum) {
      setGeneralLawOptions([]);
      setActiveGeneralLawId(null);
      setGeneralLawBlocks([]);
      setGeneralLawBlockSelectionError(null);
      return;
    }

    let disposed = false;
    getPublishedGeneralLaws(curriculum)
      .then((laws) => {
        if (disposed) return;
        setGeneralLawOptions(laws);
        setActiveGeneralLawId((current) =>
          current && laws.some((law) => law.id === current) ? current : laws[0]?.id ?? null,
        );
      })
      .catch(() => {
        if (disposed) return;
        setGeneralLawOptions([]);
        setActiveGeneralLawId(null);
      });

    return () => {
      disposed = true;
    };
  }, [curriculum, isLawSelectionCurriculum, session]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum || !activeGeneralLawId) {
      setGeneralLawBlocks([]);
      setOfficialArticleCounts({});
      setGeneralLawBlocksLoading(false);
      return;
    }

    let disposed = false;
    setGeneralLawBlocksLoading(true);
    setGeneralLawBlockSelectionError(null);

    getPublishedGeneralLawBlocks(activeGeneralLawId, { curriculumKey: curriculum })
      .then((blocks) => {
        if (disposed) return;
        setGeneralLawBlocks(blocks);
      })
      .catch((error) => {
        if (disposed) return;
        setGeneralLawBlocks([]);
        setGeneralLawBlockSelectionError(
          error instanceof Error
            ? error.message
            : t('No se han podido cargar los bloques de la ley.', 'Ezin izan dira legearen blokeak kargatu.'),
        );
      })
      .finally(() => {
        if (!disposed) {
          setGeneralLawBlocksLoading(false);
        }
      });

    return () => {
      disposed = true;
    };
  }, [activeGeneralLawId, curriculum, isLawSelectionCurriculum, session, t]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum || !activeGeneralLawId) {
      setOfficialArticleCounts({});
      return;
    }
    let disposed = false;
    import('../../repositories/officialPastQuestionsRepository')
      .then(({ getOfficialArticleCounts }) => getOfficialArticleCounts(activeGeneralLawId))
      .then((counts) => {
        if (!disposed) setOfficialArticleCounts(counts);
      })
      .catch(() => {
        if (!disposed) setOfficialArticleCounts({});
      });
    return () => {
      disposed = true;
    };
  }, [activeGeneralLawId, isLawSelectionCurriculum, session]);

  const activeGeneralLaw = useMemo(
    () => generalLawOptions.find((law) => law.id === activeGeneralLawId) ?? null,
    [activeGeneralLawId, generalLawOptions],
  );

  const generalLawArticleCountParams = useMemo(
    () => ({
      oppositionId: GENERAL_LAWS_OPPOSITION_UUID,
      curriculum,
      curriculumKey: 'leyes_generales',
      grupo: 'especifico',
      questionScopeKey: 'specific' as const,
    }),
    [curriculum],
  );

  const {
    articles: generalLawArticles,
    loading: generalLawArticlesLoading,
    error: generalLawArticlesError,
  } = useGeneralLawArticles({
    lawId: activeGeneralLawId,
    enabled: Boolean(session && isLawSelectionCurriculum && activeGeneralLawId),
    countParams: generalLawArticleCountParams,
  });

  const generalLawTrainingSelection = useGeneralLawTrainingSelection({
    userId: session?.user?.id ?? null,
    curriculum,
    generalLawId: activeGeneralLawId,
    blocks: generalLawBlocks,
    articles: generalLawArticles,
    enabled: Boolean(session && isLawSelectionCurriculum && activeGeneralLawId),
  });

  const selectedGeneralLawBlockIds = generalLawTrainingSelection.selection.selectedBlockIds;
  const selectedGeneralLawArticleIds = generalLawTrainingSelection.selection.selectedArticleIds;

  const activeGeneralLawPracticeFilters = useMemo<PracticeFilters | null>(() => {
    if (!isLawSelectionCurriculum || !activeGeneralLawId) return null;
    const baseFilters: PracticeFilters = {
      oppositionId: GENERAL_LAWS_OPPOSITION_UUID,
      curriculum,
      curriculumKey: 'leyes_generales',
      grupo: 'especifico',
      questionScopeKey: 'specific',
      generalLawId: activeGeneralLawId,
    };
    if (generalLawTrainingSelection.selection.mode === 'articles') {
      return {
        ...baseFilters,
        generalLawArticleIds: selectedGeneralLawArticleIds,
      };
    }
    if (
      generalLawTrainingSelection.selection.mode === 'scope' ||
      generalLawTrainingSelection.selection.mode === 'official'
    ) {
      return {
        ...baseFilters,
        generalLawScopeId: generalLawTrainingSelection.selection.selectedScopeId ?? null,
      };
    }
    return {
      ...baseFilters,
      generalLawBlockIds: selectedGeneralLawBlockIds,
    };
  }, [
    activeGeneralLawId,
    curriculum,
    generalLawTrainingSelection.selection.mode,
    generalLawTrainingSelection.selection.selectedScopeId,
    isLawSelectionCurriculum,
    selectedGeneralLawArticleIds,
    selectedGeneralLawBlockIds,
  ]);

  const toggleGeneralLawBlock = useCallback((blockId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.toggleBlock(blockId);
  }, [generalLawTrainingSelection]);

  const selectAllGeneralLawBlocks = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectAllBlocks();
  }, [generalLawTrainingSelection]);

  const clearGeneralLawBlocks = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearBlocks();
  }, [generalLawTrainingSelection]);

  const selectOnlyGeneralLawBlock = useCallback((blockId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectOnlyBlock(blockId);
  }, [generalLawTrainingSelection]);

  const selectGeneralLawBlockGroup = useCallback((blockIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectBlockIds(blockIds);
  }, [generalLawTrainingSelection]);

  const clearGeneralLawBlockGroup = useCallback((blockIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearBlockIds(blockIds);
  }, [generalLawTrainingSelection]);

  const setGeneralLawSelectionMode = useCallback((mode: GeneralLawTrainingSelection['mode']) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.setMode(mode);
  }, [generalLawTrainingSelection]);

  const toggleGeneralLawArticle = useCallback((articleId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.toggleArticle(articleId);
  }, [generalLawTrainingSelection]);

  const selectAllGeneralLawArticles = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectAllArticlesWithQuestions();
  }, [generalLawTrainingSelection]);

  const clearGeneralLawArticles = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearArticles();
  }, [generalLawTrainingSelection]);

  const selectGeneralLawArticleGroup = useCallback((articleIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectArticleIds(articleIds);
  }, [generalLawTrainingSelection]);

  const clearGeneralLawArticleGroup = useCallback((articleIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearArticleIds(articleIds);
  }, [generalLawTrainingSelection]);

  const selectGeneralLaw = useCallback((lawId: string) => {
    setGeneralLawBlockSelectionError(null);
    setActiveGeneralLawId(lawId);
  }, []);

  return {
    lawOptions,
    discoveredLawOptionsLoading,
    generalLawOptions,
    activeGeneralLaw,
    activeGeneralLawId,
    selectGeneralLaw,
    generalLawBlocks,
    generalLawBlocksLoading,
    generalLawArticles,
    generalLawArticlesLoading,
    generalLawArticlesError,
    officialArticleCounts,
    generalLawSelection: generalLawTrainingSelection.selection,
    selectedGeneralLawBlockIds,
    selectedGeneralLawArticleIds,
    generalLawBlockSelectionError,
    setGeneralLawBlockSelectionError,
    activeGeneralLawPracticeFilters,
    toggleGeneralLawBlock,
    selectAllGeneralLawBlocks,
    clearGeneralLawBlocks,
    selectOnlyGeneralLawBlock,
    selectGeneralLawBlockGroup,
    clearGeneralLawBlockGroup,
    setGeneralLawSelectionMode,
    toggleGeneralLawArticle,
    selectAllGeneralLawArticles,
    clearGeneralLawArticles,
    selectGeneralLawArticleGroup,
    clearGeneralLawArticleGroup,
  };
}
