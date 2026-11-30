import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Hash,
  Scale,
  SlidersHorizontal,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  SyllabusType,
  formatSyllabusLabel,
  PracticeMode,
  type GeneralLaw,
  type GeneralLawArticle,
  type GeneralLawBlock,
  type GeneralLawSelectionMode,
  type GeneralLawTrainingSelection,
  type Question,
  type ActivePracticeSession,
  type TopicPracticeContext,
} from '../types';
import { isLawSelectionCurriculum, isSingleScopeCurriculum, useAppLocale } from '../lib/locale';
import type {
  CustomPracticeConfig,
  CustomPracticeContentScope,
  CustomPracticeSupportMode,
} from '../domain/customPractice/customPracticeTypes';
import { getCurriculumTopicOptionsWithCounts, type CurriculumTopicOption } from '../lib/quantiaApi';
import {
  PRACTICE_MODE_IDS,
  normalizePracticeModeIds,
  type PracticeModeVisibilityId,
} from '../lib/practiceModeVisibility';
import { PENALTY_RULES, type PenaltyRuleId } from '../lib/netScore';
import ChallengePanel from './ChallengePanel';
import ChallengeTopics from './ChallengeTopics';
import type { ChallengeScope } from '../lib/challenge';
import GeneralLawStudySelector from './general-laws/GeneralLawStudySelector';
import PracticalCaseSelector from './PracticalCaseSelector';
import C1TheoryProgress from './C1TheoryProgress';
import { getPracticalCases, type PracticalCase } from '../lib/practicalCases';

type SelectionMode = PracticeModeVisibilityId | 'cases';
type LegacySelectionMode = SelectionMode | 'quick';
type StandardSyllabusSelection = 'mixed' | SyllabusType;
type ReviewSource = 'all' | 'recent_tests' | 'last_day';

export type TestSelectionStateSnapshot = {
  selectionMode: LegacySelectionMode;
  challengeScope?: ChallengeScope | 'topics';
  challengeRandomize?: boolean;
  topicRandomize?: boolean;
  selectedSyllabus: StandardSyllabusSelection;
  selectedLaw: string;
  questionCount: number;
  reviewSource?: ReviewSource;
  reviewTestCount?: number;
  simulacroScope: 'mixed' | SyllabusType;
  simulacroCount: number;
  customFrom: string;
  customTo: string;
  customOrder: 'sequence' | 'random';
  customContentScope: CustomPracticeContentScope;
  customTopicMode: 'all' | 'single';
  customTopic: string;
  customSessionLength: number;
  customShowMarks: boolean;
  customShowNotes: boolean;
};

interface TestSelectionProps {
  curriculum: string;
  lawOptions: string[];
  lawOptionsLoading?: boolean;
  initialLaw?: string | null;
  penaltyRule?: PenaltyRuleId;
  onOpenSettings?: () => void;
  onStart: (
    mode: PracticeMode,
    syllabus?: SyllabusType,
    count?: number,
    coachContext?: ActivePracticeSession['coach'] | null,
    reviewPeriod?:
      | { type: 'all' }
      | { type: 'recent_tests'; count: number }
      | { type: 'last_day' },
  ) => void;
  onStartChallenge?: (questions: Question[], title: string, topic?: TopicPracticeContext) => void;
  syncingChallenge?: boolean;
  onStartLawTest: (law: string, count?: number) => void;
  onStartCustomTest: (params: { from: number; to: number; randomize: boolean; syllabus?: SyllabusType | null }) => void;
  onStartCustomPractice: (config: CustomPracticeConfig) => void;
  initialSyllabus: SyllabusType | null;
  initialState?: TestSelectionStateSnapshot | null;
  onStateChange?: (state: TestSelectionStateSnapshot) => void;
  visiblePracticeModeIds?: PracticeModeVisibilityId[];
  customSupportMode?: CustomPracticeSupportMode;
  generalLaws?: GeneralLaw[];
  userId?: string | null;
  activeGeneralLawId?: string | null;
  onSelectGeneralLaw?: (lawId: string) => void;
  generalLawBlocks?: GeneralLawBlock[];
  generalLawArticles?: GeneralLawArticle[];
  officialArticleCounts?: Record<string, number>;
  generalLawSelection?: GeneralLawTrainingSelection | null;
  selectedGeneralLawBlockIds?: string[];
  selectedGeneralLawArticleIds?: string[];
  generalLawBlocksLoading?: boolean;
  generalLawArticlesLoading?: boolean;
  generalLawBlockSelectionError?: string | null;
  generalLawArticlesError?: string | null;
  onSetGeneralLawSelectionMode?: (mode: GeneralLawSelectionMode) => void;
  onToggleGeneralLawBlock?: (blockId: string) => void;
  onSelectOnlyGeneralLawBlock?: (blockId: string) => void;
  onSelectAllGeneralLawBlocks?: () => void;
  onClearGeneralLawBlocks?: () => void;
  onSelectGeneralLawBlockGroup?: (blockIds: string[]) => void;
  onClearGeneralLawBlockGroup?: (blockIds: string[]) => void;
  onToggleGeneralLawArticle?: (articleId: string) => void;
  onSelectAllGeneralLawArticles?: () => void;
  onClearGeneralLawArticles?: () => void;
  onSelectGeneralLawArticleGroup?: (articleIds: string[]) => void;
  onClearGeneralLawArticleGroup?: (articleIds: string[]) => void;
  onStartOfficialPractice?: (questions: Question[], title: string) => void;
}

const STANDARD_COUNT_OPTIONS = [5, 10, 20, 50] as const;
const REVIEW_COUNT_OPTIONS = [10, 20, 50] as const;
const SIMULACRO_COUNT_OPTIONS = [50, 100] as const;

export default function TestSelection({
  curriculum,
  lawOptions,
  initialLaw = null,
  penaltyRule,
  onOpenSettings,
  onStart,
  onStartLawTest,
  onStartChallenge,
  syncingChallenge = false,
  onStartCustomTest,
  onStartCustomPractice,
  initialSyllabus,
  initialState = null,
  onStateChange,
  visiblePracticeModeIds = [...PRACTICE_MODE_IDS],
  customSupportMode = { showMarks: false, showNotes: false },
  generalLaws = [],
  userId = null,
  activeGeneralLawId = null,
  onSelectGeneralLaw,
  generalLawBlocks = [],
  generalLawArticles = [],
  officialArticleCounts = {},
  generalLawSelection = null,
  selectedGeneralLawBlockIds = [],
  selectedGeneralLawArticleIds = [],
  generalLawBlocksLoading = false,
  generalLawArticlesLoading = false,
  generalLawBlockSelectionError = null,
  generalLawArticlesError = null,
  onSetGeneralLawSelectionMode,
  onToggleGeneralLawBlock,
  onSelectOnlyGeneralLawBlock,
  onSelectAllGeneralLawBlocks,
  onClearGeneralLawBlocks,
  onSelectGeneralLawBlockGroup,
  onClearGeneralLawBlockGroup,
  onToggleGeneralLawArticle,
  onSelectAllGeneralLawArticles,
  onClearGeneralLawArticles,
  onSelectGeneralLawArticleGroup,
  onClearGeneralLawArticleGroup,
  onStartOfficialPractice,
}: TestSelectionProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  // The official C1 programme is a single syllabus; do not change legacy curricula.
  const isGvC1 = curriculum === 'gv_adm_c1_2026';
  const caseCatalogKey = JSON.stringify([curriculum, userId]);
  const [caseCatalog, setCaseCatalog] = useState<{ key: string; cases: PracticalCase[]; error: boolean } | null>(null);
  const [caseRetry, setCaseRetry] = useState(0);
  const currentCaseCatalog = caseCatalog?.key === caseCatalogKey ? caseCatalog : null;
  const practicalCases = useMemo(() => currentCaseCatalog?.cases ?? [], [currentCaseCatalog]);
  const caseLoadError = currentCaseCatalog?.error ?? false;
  const caseLoading = Boolean(userId && !currentCaseCatalog);
  useEffect(() => {
    let active = true;
    if (!userId) return;
    void getPracticalCases(curriculum).then(cases => {
      if (active) setCaseCatalog({ key: caseCatalogKey, cases, error: false });
    }).catch(() => {
      if (active) setCaseCatalog({ key: caseCatalogKey, cases: [], error: true });
    });
    return () => { active = false; };
  }, [curriculum, userId, caseCatalogKey, caseRetry]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>(() => {
    if (initialState?.selectionMode === 'challenge' && initialState.challengeScope === 'topics') {
      return 'topics';
    }
    if (initialState?.selectionMode === 'quick') {
      return 'standard';
    }
    return initialState?.selectionMode ?? 'standard';
  });
  const [challengeScope, setChallengeScope] = useState<ChallengeScope>(
    initialState?.challengeScope === 'topics' ? 'common' : initialState?.challengeScope ?? 'common',
  );
  const [topicRandomize, setTopicRandomize] = useState(initialState?.topicRandomize ?? false);
  const [challengeRandomize, setChallengeRandomize] = useState(initialState?.challengeRandomize ?? false);
  const [selectedSyllabus, setSelectedSyllabus] = useState<StandardSyllabusSelection>(
    initialState?.selectedSyllabus ?? initialSyllabus ?? 'common',
  );
  const [selectedLaw, setSelectedLaw] = useState<string>(initialState?.selectedLaw ?? initialLaw ?? '');
  const [questionCount, setQuestionCount] = useState<number>(() =>
    initialState?.selectionMode === 'quick' ? 5 : initialState?.questionCount ?? 20,
  );
  const [reviewSource, setReviewSource] = useState<ReviewSource>(initialState?.reviewSource ?? 'all');
  const [reviewTestCount, setReviewTestCount] = useState(initialState?.reviewTestCount ?? 1);
  const [simulacroScope, setSimulacroScope] = useState<'mixed' | SyllabusType>(
    initialState?.simulacroScope ?? 'mixed',
  );
  const [simulacroCount, setSimulacroCount] = useState<number>(initialState?.simulacroCount ?? 50);
  const [customFrom, setCustomFrom] = useState<string>(initialState?.customFrom ?? '');
  const [customTo, setCustomTo] = useState<string>(initialState?.customTo ?? '');
  const [customOrder, setCustomOrder] = useState<'sequence' | 'random'>(initialState?.customOrder ?? 'sequence');
  const [customError, setCustomError] = useState<string | null>(null);
  const [customRangeOpen, setCustomRangeOpen] = useState(
    Boolean(initialState?.customFrom?.trim() || initialState?.customTo?.trim()),
  );
  const [customContentScope, setCustomContentScope] = useState<CustomPracticeContentScope>(() => {
    const initialScope = initialState?.customContentScope;
    return !initialScope || initialScope === 'all_opposition' ? 'common_and_specific' : initialScope;
  });
  const [customTopicMode, setCustomTopicMode] = useState<'all' | 'single'>(initialState?.customTopicMode ?? 'all');
  const [customTopic, setCustomTopic] = useState(initialState?.customTopic ?? '');
  const [customCaseId, setCustomCaseId] = useState('');
  useEffect(() => { setCustomCaseId(''); }, [caseCatalogKey]);
  const [customTopics, setCustomTopics] = useState<CurriculumTopicOption[]>([]);
  const [customTopicsLoading, setCustomTopicsLoading] = useState(false);
  const initialCustomSessionLength = initialState?.customSessionLength ?? 50;
  const [customSessionLength, setCustomSessionLength] = useState(initialCustomSessionLength);
  const [customSessionLengthInput, setCustomSessionLengthInput] = useState(
    [20, 50, 100].includes(initialCustomSessionLength) ? '' : String(initialCustomSessionLength),
  );
  const [customShowMarks] = useState(customSupportMode.showMarks);
  const [customShowNotes] = useState(customSupportMode.showNotes);

  const normalizedVisiblePracticeModeIds = useMemo(() => {
    const available = (id: PracticeModeVisibilityId) =>
      Boolean(onStartChallenge) || (id !== 'challenge' && id !== 'topics');
    const normalized = normalizePracticeModeIds(visiblePracticeModeIds).filter(available);
    const modes: SelectionMode[] = normalized.length > 0 ? normalized : PRACTICE_MODE_IDS.filter(available);
    // C1's practical section is part of the preparation even before a batch is published.
    if (!onStartChallenge) return modes;
    if (isGvC1 && userId) {
      const preferred: SelectionMode[] = ['topics', 'cases', 'challenge', 'custom', 'errors', 'standard', 'simulacro'];
      return preferred.filter(mode => mode === 'cases' || modes.includes(mode));
    }
    return practicalCases.length ? [...modes, 'cases' as const] : modes;
  }, [onStartChallenge, visiblePracticeModeIds, practicalCases, isGvC1, userId]);

  const visiblePracticeModeSet = useMemo(
    () => new Set<SelectionMode>(normalizedVisiblePracticeModeIds),
    [normalizedVisiblePracticeModeIds],
  );

  const usesLawSelection = useMemo(() => isLawSelectionCurriculum(curriculum), [curriculum]);
  const usesSingleScope = useMemo(() => isGvC1 || isSingleScopeCurriculum(curriculum), [curriculum, isGvC1]);

  const practiceModes = {
    standard: {
      Icon: BookOpen,
      label: usesLawSelection
        ? isBasque
          ? 'Lege bidezko testa'
          : 'Test por ley'
        : usesSingleScope
          ? isBasque
            ? 'Testa'
            : 'Test'
          : isBasque
            ? 'Temario bidezko testa'
            : 'Test por temario',
    },
    errors: { Icon: AlertCircle, label: isBasque ? 'Hutsegiteak zuzendu' : 'Corregir fallos' },
    topics: { Icon: Zap, label: isBasque ? 'Gaiak' : 'Temas' },
    simulacro: { Icon: Timer, label: isBasque ? 'Simulakroa' : 'Simulacro' },
    challenge: { Icon: Trophy, label: isBasque ? 'Erronka' : 'Desafío' },
    custom: { Icon: SlidersHorizontal, label: isBasque ? 'Zure neurrira' : 'A tu medida' },
    cases: { Icon: BookOpen, label: isBasque ? 'Kasu praktikoak' : 'Casos prácticos' },
  } satisfies Record<SelectionMode, { Icon: typeof Zap; label: string }>;

  const modeNeedsConfig =
    selectionMode === 'standard' ||
    selectionMode === 'errors' ||
    selectionMode === 'simulacro' ||
    selectionMode === 'custom';

  const startLabel =
    selectionMode === 'standard'
      ? questionCount === 5
        ? isBasque
          ? 'Bloke azkarra hasi'
          : 'Empezar bloque rápido'
        : isBasque
          ? 'Testa hasi'
          : 'Empezar test'
      : selectionMode === 'errors'
        ? isBasque
          ? 'Nire hutsetara joan'
          : 'Ir a mis fallos'
        : selectionMode === 'custom'
          ? isBasque
            ? 'Test pertsonalizatua hasi'
            : 'Empezar test'
          : isBasque
            ? 'Simulakroa hasi'
            : 'Iniciar simulacro';

  const formatSyllabusUiLabel = (syllabus: SyllabusType) =>
    formatSyllabusLabel(syllabus, locale, {
      curriculum,
      variant: 'section',
    });

  const formatCustomContentScopeLabel = (scope: CustomPracticeContentScope) => {
    if (scope === 'all_opposition') {
      return isBasque ? 'Oposizio osoa' : 'Toda la oposición';
    }
    if (scope === 'common_only') {
      return formatSyllabusLabel('common', locale, { curriculum });
    }
    if (scope === 'specific_only') {
      return formatSyllabusLabel('specific', locale, { curriculum });
    }
    return `${formatSyllabusLabel('common', locale, { curriculum })} + ${formatSyllabusLabel('specific', locale, { curriculum })}`;
  };

  const activeGeneralLaw = useMemo(
    () => generalLaws.find((law) => law.id === activeGeneralLawId) ?? generalLaws[0] ?? null,
    [activeGeneralLawId, generalLaws],
  );
  const activeGeneralLawLabel = activeGeneralLaw?.shortTitle ?? activeGeneralLaw?.title ?? selectedLaw;

  useEffect(() => {
    if (visiblePracticeModeSet.has(selectionMode)) return;
    setSelectionMode(normalizedVisiblePracticeModeIds[0]);
  }, [normalizedVisiblePracticeModeIds, selectionMode, visiblePracticeModeSet]);

  const selectedBlockCount = selectedGeneralLawBlockIds.length;
  const selectedArticleCount = selectedGeneralLawArticleIds.length;
  const publishedBlockCount = generalLawBlocks.length;

  useEffect(() => {
    if (!usesLawSelection) return;

    if (initialLaw && lawOptions.includes(initialLaw)) {
      setSelectedLaw(initialLaw);
      return;
    }

    if (!selectedLaw || !lawOptions.includes(selectedLaw)) {
      setSelectedLaw(lawOptions[0] ?? '');
    }
  }, [initialLaw, lawOptions, selectedLaw, usesLawSelection]);

  useEffect(() => {
    onStateChange?.({
      selectionMode,
      challengeScope,
      challengeRandomize,
      topicRandomize,
      selectedSyllabus,
      selectedLaw,
      questionCount,
      reviewSource,
      reviewTestCount,
      simulacroScope,
      simulacroCount,
      customFrom,
      customTo,
      customOrder,
      customContentScope,
      customTopicMode,
      customTopic,
      customSessionLength,
      customShowMarks,
      customShowNotes,
    });
  }, [
    challengeRandomize,
    challengeScope,
    topicRandomize,
    customContentScope,
    customFrom,
    customOrder,
    customSessionLength,
    customShowMarks,
    customShowNotes,
    customTo,
    customTopic,
    customTopicMode,
    onStateChange,
    questionCount,
    reviewSource,
    reviewTestCount,
    selectedLaw,
    selectedSyllabus,
    selectionMode,
    simulacroCount,
    simulacroScope,
  ]);

  const COMMON_RANGE_QUESTIONS = 300;
  const SPECIFIC_RANGE_QUESTIONS = 200;
  const MAX_CUSTOM_SESSION_QUESTIONS = 700;
  const getCustomRangeLimit = (scope: CustomPracticeContentScope) =>
    scope === 'specific_only' ? SPECIFIC_RANGE_QUESTIONS : COMMON_RANGE_QUESTIONS;

  const parsePositiveInt = (value: string) => {
    const raw = value.trim();
    if (!raw) return null;
    const parsed = Math.trunc(Number(raw));
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  };

  const tryBuildRange = (opts: { countFallback: number; allowEmptyTo: boolean; maxQuestions: number }) => {
    const from = parsePositiveInt(customFrom);
    if (!from) {
      return {
        ok: false as const,
        error: isBasque ? 'Sartu hasiera zenbaki bat.' : 'Introduce un número de inicio.',
      };
    }

    const toParsed = parsePositiveInt(customTo);
    const to = toParsed ?? (opts.allowEmptyTo ? from + Math.max(1, opts.countFallback) - 1 : null);
    if (!to) {
      return {
        ok: false as const,
        error: isBasque ? 'Sartu amaiera zenbaki bat.' : 'Introduce un número de fin.',
      };
    }

    if (to < from) {
      return {
        ok: false as const,
        error: isBasque
          ? 'Amaiera hasiera baino txikiagoa da.'
          : 'El fin no puede ser menor que el inicio.',
      };
    }

    const total = Math.abs(to - from) + 1;
    if (total > opts.maxQuestions) {
      return {
        ok: false as const,
        error: isBasque
          ? `Tarte handiegia da (gehienez ${opts.maxQuestions} galdera).`
          : `Rango demasiado grande (máx. ${opts.maxQuestions} preguntas).`,
      };
    }

    return { ok: true as const, from, to, randomize: customOrder === 'random' };
  };

  useEffect(() => {
    if (selectionMode !== 'custom') return;
    if (customTopicMode !== 'single') return;
    const scope =
      isGvC1 ? 'all' : customContentScope === 'common_only'
        ? 'common'
        : customContentScope === 'specific_only'
          ? 'specific'
          : 'all';
    setCustomTopicsLoading(true);
    setCustomError(null);
    void getCurriculumTopicOptionsWithCounts({ curriculum, questionScope: scope })
      .then((topics) => {
        setCustomTopics(topics);
        if (customTopic && !topics.some(({ label }) => label === customTopic)) {
          setCustomTopic('');
        }
      })
      .catch((error) => {
        setCustomTopics([]);
        setCustomError(
          error instanceof Error
            ? error.message
            : isBasque
              ? 'Ezin izan da gai-zerrenda kargatu.'
              : 'No se han podido cargar los temas.',
        );
      })
      .finally(() => setCustomTopicsLoading(false));
  }, [curriculum, customContentScope, customTopic, customTopicMode, isBasque, isGvC1, selectionMode]);

  const handleStart = () => {
    if (selectionMode === 'standard') {
      if (usesLawSelection) {
        const selectionModeKey = generalLawSelection?.mode ?? 'blocks';
        const hasSelection =
          selectionModeKey === 'articles'
            ? selectedArticleCount > 0
            : selectionModeKey === 'blocks'
              ? selectedBlockCount > 0 || publishedBlockCount === 0
              : false;
        if (!hasSelection) {
          setCustomError(
            selectionModeKey === 'articles'
              ? isBasque
                ? 'Hautatu gutxienez artikulu bat testa hasteko.'
                : 'Selecciona al menos un artículo para empezar el test.'
              : isBasque
                ? 'Hautatu gutxienez bloke bat testa hasteko.'
                : 'Selecciona al menos un bloque para iniciar el test.',
          );
          return;
        }
        onStartLawTest(activeGeneralLawLabel, questionCount);
        return;
      }

      if (questionCount === 5) {
        if (usesSingleScope || selectedSyllabus === 'mixed') {
          onStart('quick_five', undefined, 5);
        } else {
          onStart('standard', selectedSyllabus, 5);
        }
        return;
      }

      onStart(
        'standard',
        usesSingleScope || selectedSyllabus === 'mixed' ? undefined : selectedSyllabus,
        questionCount,
      );
    } else if (selectionMode === 'errors') {
      const reviewPeriod =
        reviewSource === 'recent_tests'
          ? { type: 'recent_tests' as const, count: reviewTestCount }
          : reviewSource === 'last_day'
            ? { type: 'last_day' as const }
            : { type: 'all' as const };
      onStart(
        'review',
        usesSingleScope || usesLawSelection || selectedSyllabus === 'mixed' ? undefined : selectedSyllabus,
        questionCount,
        undefined,
        reviewPeriod,
      );
    } else if (selectionMode === 'simulacro') {
      onStart(
        'simulacro',
        usesSingleScope ? undefined : simulacroScope === 'mixed' ? undefined : simulacroScope,
        simulacroCount,
      );
    } else if (selectionMode === 'custom') {
      const requestedLength = customSessionLengthInput.trim()
        ? parsePositiveInt(customSessionLengthInput)
        : customSessionLength;
      if (!requestedLength || requestedLength > MAX_CUSTOM_SESSION_QUESTIONS) {
        setCustomError(
          isBasque
            ? `Sartu 1 eta ${MAX_CUSTOM_SESSION_QUESTIONS} arteko galdera kopurua.`
            : `Indica una cantidad entre 1 y ${MAX_CUSTOM_SESSION_QUESTIONS} preguntas.`,
        );
        return;
      }
      setCustomSessionLength(requestedLength);
      const hasAnyRange = !isGvC1 && (Boolean(customFrom.trim()) || Boolean(customTo.trim()));
      if (hasAnyRange) {
        const built = tryBuildRange({
          countFallback: requestedLength,
          allowEmptyTo: true,
          maxQuestions: usesSingleScope ? COMMON_RANGE_QUESTIONS : getCustomRangeLimit(customContentScope),
        });
        if (!built.ok) {
          setCustomError(built.error);
          return;
        }
        setCustomError(null);
        const syllabus = usesSingleScope
          ? null
          : customContentScope === 'common_only'
            ? 'common'
            : customContentScope === 'specific_only'
              ? 'specific'
              : null;
        onStartCustomTest({ from: built.from, to: built.to, randomize: built.randomize, syllabus });
        return;
      }
      if (customTopicMode === 'single' && !customTopic.trim()) {
        setCustomError(isBasque ? 'Aukeratu gai bat.' : 'Elige un tema.');
        return;
      }
      const config: CustomPracticeConfig = {
        curriculum,
        contentScope: usesSingleScope ? 'all_opposition' : customContentScope,
        topicMode:
          customTopicMode === 'single'
            ? { type: 'single_topic', topicId: customTopic.trim() }
            : { type: 'all_topics' },
        sessionLength: requestedLength,
        ...(isGvC1 && customCaseId ? { practicalCaseId: customCaseId } : {}),
        order: customOrder,
        supportMode: { showMarks: customShowMarks, showNotes: customShowNotes },
      };
      onStartCustomPractice(config);
    }
  };

  const renderCustomSessionLengthSelector = (className = '') => (
    <div className={`space-y-3 ${className}`}>
      <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
        {isBasque ? 'Luzera' : 'Longitud'}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[20, 50, 100].map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => {
              setCustomSessionLength(count);
              setCustomSessionLengthInput('');
              setCustomError(null);
            }}
            className={`rounded-2xl border-2 px-4 py-4 font-black text-lg transition-all ${
              customSessionLengthInput === '' && customSessionLength === count
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-100 bg-white text-slate-500'
            }`}
          >
            {count}
          </button>
        ))}
        <label className="relative">
          <Hash className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_CUSTOM_SESSION_QUESTIONS}
            value={customSessionLengthInput}
            onChange={(event) => {
              const value = event.target.value;
              setCustomSessionLengthInput(value);
              const parsed = parsePositiveInt(value);
              if (parsed && parsed <= MAX_CUSTOM_SESSION_QUESTIONS) {
                setCustomSessionLength(parsed);
                setCustomError(null);
              }
            }}
            className="h-full min-h-16 w-full rounded-2xl border-2 border-slate-200 bg-white py-4 pl-11 pr-4 text-center text-lg font-black text-slate-700 outline-none focus:border-violet-500"
            placeholder={isBasque ? 'Eskuz' : 'Manual'}
            aria-label={isBasque ? 'Galdera kopurua eskuz' : 'Cantidad manual de preguntas'}
          />
        </label>
      </div>
      <div className="text-xs font-bold text-slate-400">
        {isBasque
          ? `Eskuzko kopurua: 1–${MAX_CUSTOM_SESSION_QUESTIONS}`
          : `Manual: 1–${MAX_CUSTOM_SESSION_QUESTIONS}`}
      </div>

      <div className="space-y-2 border-t border-slate-200 pt-3">
        <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
          {isBasque ? 'Ordena' : 'Orden'}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCustomOrder('sequence')}
            className={`rounded-2xl border-2 px-4 py-3 font-black text-sm transition-all ${
              customOrder === 'sequence'
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-100 bg-white text-slate-600'
            }`}
          >
            {isBasque ? 'Ordenean' : 'En orden'}
          </button>
          <button
            type="button"
            onClick={() => setCustomOrder('random')}
            className={`rounded-2xl border-2 px-4 py-3 font-black text-sm transition-all ${
              customOrder === 'random'
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-100 bg-white text-slate-600'
            }`}
          >
            {isBasque ? 'Ausaz' : 'Aleatorio'}
          </button>
        </div>
      </div>
    </div>
  );

  const renderGeneralLawBlockSelector = () => {
    if (!usesLawSelection) return null;

    return (
      <GeneralLawStudySelector
        laws={generalLaws}
        userId={userId}
        activeLaw={activeGeneralLaw}
        onSelectLaw={(lawId) => {
          setCustomError(null);
          onSelectGeneralLaw?.(lawId);
        }}
        blocks={generalLawBlocks}
        articles={generalLawArticles}
        officialArticleCounts={officialArticleCounts}
        selection={generalLawSelection}
        blocksLoading={generalLawBlocksLoading}
        articlesLoading={generalLawArticlesLoading}
        selectionError={generalLawBlockSelectionError ?? customError}
        articlesError={generalLawArticlesError}
        isBasque={isBasque}
        onSetMode={(mode) => {
          setCustomError(null);
          onSetGeneralLawSelectionMode?.(mode);
        }}
        onToggleBlock={(blockId) => {
          setCustomError(null);
          onToggleGeneralLawBlock?.(blockId);
        }}
        onSelectOnlyBlock={(blockId) => {
          setCustomError(null);
          onSelectOnlyGeneralLawBlock?.(blockId);
        }}
        onSelectAllBlocks={() => {
          setCustomError(null);
          onSelectAllGeneralLawBlocks?.();
        }}
        onClearBlocks={() => {
          setCustomError(null);
          onClearGeneralLawBlocks?.();
        }}
        onSelectBlockGroup={(blockIds) => {
          setCustomError(null);
          onSelectGeneralLawBlockGroup?.(blockIds);
        }}
        onClearBlockGroup={(blockIds) => {
          setCustomError(null);
          onClearGeneralLawBlockGroup?.(blockIds);
        }}
        onToggleArticle={(articleId) => {
          setCustomError(null);
          onToggleGeneralLawArticle?.(articleId);
        }}
        onSelectAllArticles={() => {
          setCustomError(null);
          onSelectAllGeneralLawArticles?.();
        }}
        onClearArticles={() => {
          setCustomError(null);
          onClearGeneralLawArticles?.();
        }}
        onSelectArticleGroup={(articleIds) => {
          setCustomError(null);
          onSelectGeneralLawArticleGroup?.(articleIds);
        }}
        onClearArticleGroup={(articleIds) => {
          setCustomError(null);
          onClearGeneralLawArticleGroup?.(articleIds);
        }}
        onStartOfficialPractice={onStartOfficialPractice}
      />
    );
  };

  const renderStandardConfiguration = () => (
    <div className="space-y-6 lg:space-y-4">
      {!usesSingleScope ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="hidden h-5 w-5 text-indigo-600 lg:block" aria-hidden="true" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] lg:text-base lg:font-bold lg:normal-case lg:tracking-normal lg:text-slate-800">
              {usesLawSelection
                ? isBasque
                  ? 'Legea'
                  : 'Ley'
                : isBasque
                  ? 'Gai-zerrenda'
                  : 'Temario'}
            </span>
          </div>

          {usesLawSelection ? (
            renderGeneralLawBlockSelector()
          ) : (
            <div className="grid grid-cols-3 gap-2 lg:gap-3">
              <button
                type="button"
                onClick={() => setSelectedSyllabus('mixed')}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-4 text-xs font-black transition-all lg:justify-start lg:px-4 lg:py-3 lg:text-sm ${
                  selectedSyllabus === 'mixed'
                    ? 'border-slate-800 bg-slate-50 text-slate-900'
                    : 'border-slate-100 bg-white text-slate-600 hover:border-slate-200'
                }`}
              >
                <span
                  className={`hidden rounded-lg p-1.5 lg:inline-flex ${
                    selectedSyllabus === 'mixed' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />
                </span>
                <span>{isBasque ? 'Biak nahasian' : 'Mixto'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedSyllabus('common')}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-4 text-xs font-black transition-all lg:justify-start lg:px-4 lg:py-3 lg:text-sm ${
                  selectedSyllabus === 'common'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-100 bg-white text-slate-600 hover:border-indigo-100'
                }`}
              >
                <span
                  className={`hidden rounded-lg p-1.5 lg:inline-flex ${
                    selectedSyllabus === 'common' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />
                </span>
                <span>{formatSyllabusUiLabel('common')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedSyllabus('specific')}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-4 text-xs font-black transition-all lg:justify-start lg:px-4 lg:py-3 lg:text-sm ${
                  selectedSyllabus === 'specific'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-100 bg-white text-slate-600 hover:border-emerald-100'
                }`}
              >
                <span
                  className={`hidden rounded-lg p-1.5 lg:inline-flex ${
                    selectedSyllabus === 'specific' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />
                </span>
                <span>{formatSyllabusUiLabel('specific')}</span>
              </button>
            </div>
          )}
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Hash className="hidden h-5 w-5 text-indigo-600 lg:block" aria-hidden="true" />
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] lg:text-base lg:font-bold lg:normal-case lg:tracking-normal lg:text-slate-800">
            {isBasque ? 'Galdera kopurua' : 'Cantidad de preguntas'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {STANDARD_COUNT_OPTIONS.map((count) => {
            const isSelected = questionCount === count;
            return (
              <button
                key={count}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setQuestionCount(count)}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-4 font-black text-lg transition-all lg:py-3 lg:text-xl ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-100 bg-white text-slate-500 hover:border-indigo-100'
                }`}
              >
                <span>{count}</span>
                {count === 5 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {isBasque ? 'Azkarra' : 'Rápido'}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderReviewConfiguration = () => (
    <div className="space-y-6 lg:space-y-4">
      <div className="hidden items-center gap-2 text-lg font-bold text-slate-800 lg:flex">
        <AlertCircle className="h-5 w-5 text-rose-600" aria-hidden="true" />
        <span>{isBasque ? 'Hutsegiteak zuzendu' : 'Corregir fallos'}</span>
      </div>

      <div className="space-y-3">
        <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
          {isBasque ? 'Zein akats berrikusi' : 'Qué fallos repasar'}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {([
            { id: 'all', label: isBasque ? 'Akats guztiak' : 'Todos mis fallos' },
            { id: 'recent_tests', label: isBasque ? 'Azken testak' : 'Últimos tests' },
            { id: 'last_day', label: isBasque ? 'Azken 24 orduak' : 'Último día' },
          ] as const).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setReviewSource(option.id)}
              className={`rounded-2xl border-2 px-4 py-3 text-left font-black text-sm transition-all ${
                reviewSource === option.id
                  ? 'border-rose-500 bg-rose-50 text-rose-700'
                  : 'border-slate-100 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {option.label}
            </button>
          ))}
          {reviewSource === 'recent_tests' ? (
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-rose-100 bg-rose-50 p-1">
              {[1, 2, 3, 5].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setReviewTestCount(count)}
                  className={`rounded-xl px-2 py-2 text-sm font-black transition-all ${
                    reviewTestCount === count ? 'bg-rose-600 text-white shadow-sm' : 'text-rose-700 hover:bg-white'
                  }`}
                  aria-label={isBasque ? `Azken ${count} testak` : `Últimos ${count} tests`}
                >
                  {count}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr_auto] lg:items-end lg:gap-4">
        {!usesSingleScope && !usesLawSelection ? (
          <div className="space-y-3">
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
              {isBasque ? 'Gai-zerrenda' : 'Temario'}
            </div>
            <div className="grid grid-cols-3 gap-2 lg:gap-3">
              {([
                { id: 'mixed', label: isBasque ? 'Biak nahasian' : 'Mixto' },
                { id: 'common', label: formatSyllabusUiLabel('common') },
                { id: 'specific', label: formatSyllabusUiLabel('specific') },
              ] as const).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedSyllabus(option.id)}
                  className={`rounded-2xl border-2 px-3 py-4 font-black text-xs transition-all lg:px-4 lg:py-3 lg:text-sm ${
                    selectedSyllabus === option.id
                      ? 'border-rose-500 bg-rose-50 text-rose-700'
                      : 'border-slate-100 bg-white text-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            {isBasque ? 'Galdera kopurua' : 'Cantidad'}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {REVIEW_COUNT_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setQuestionCount(count)}
                className={`rounded-2xl border-2 px-4 py-4 font-black text-lg transition-all lg:py-3 lg:text-xl ${
                  questionCount === count
                    ? 'border-rose-500 bg-rose-50 text-rose-700'
                    : 'border-slate-100 bg-white text-slate-500'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-100 bg-rose-50 px-5 py-4 text-sm font-bold text-rose-700 lg:max-w-xs lg:py-3 lg:text-xs">
          {isBasque ? 'Hutsegite-tasa handiena lehenengo.' : 'Mayor tasa de fallo primero.'}
        </div>
      </div>
    </div>
  );

  const renderSimulacroConfiguration = () => (
    <div className="space-y-6 lg:space-y-4">
      <div className="hidden items-center gap-2 text-lg font-bold text-slate-800 lg:flex">
        <Timer className="h-5 w-5 text-slate-700" aria-hidden="true" />
        <span>{isBasque ? 'Simulakroa' : 'Simulacro'}</span>
      </div>

      {!usesSingleScope ? (
        <div className="space-y-3">
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            {isBasque ? 'Azterketaren zatia' : 'Parte del examen'}
          </div>
          <div className="grid grid-cols-3 gap-2 lg:gap-3">
            {([
              { id: 'mixed', label: isBasque ? 'Biak nahasian' : 'Mixto' },
              { id: 'common', label: formatSyllabusUiLabel('common') },
              { id: 'specific', label: formatSyllabusUiLabel('specific') },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSimulacroScope(opt.id)}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-4 text-xs font-black transition-all lg:justify-start lg:px-4 lg:py-3 lg:text-sm ${
                  simulacroScope === opt.id
                    ? opt.id === 'common'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : opt.id === 'specific'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border-slate-800 bg-slate-50 text-slate-900'
                    : 'border-slate-100 bg-white text-slate-600 hover:border-slate-200'
                }`}
              >
                <span
                  className={`hidden rounded-lg p-1.5 lg:inline-flex ${
                    simulacroScope === opt.id
                      ? opt.id === 'common'
                        ? 'bg-indigo-600 text-white'
                        : opt.id === 'specific'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
          {isBasque ? 'Galdera kopurua' : 'Cantidad de preguntas'}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {SIMULACRO_COUNT_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setSimulacroCount(count)}
              className={`rounded-2xl border-2 px-4 py-4 font-black text-lg transition-all lg:py-3 lg:text-xl ${
                simulacroCount === count
                  ? 'border-slate-800 bg-slate-50 text-slate-900'
                  : 'border-slate-100 bg-white text-slate-500 hover:border-slate-200'
              }`}
            >
              {count}
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600 leading-relaxed">
          {isBasque
            ? `Denbora-muga: ${Math.round(simulacroCount * 1.5)} min (${simulacroCount} galdera). Hautatutako aukera berriro sakatuta zuri uzten da. Emaitzak amaieran ikusiko dituzu.`
            : `Tiempo límite: ${Math.round(simulacroCount * 1.5)} min (${simulacroCount} preguntas). Pulsa de nuevo la opción elegida para dejarla en blanco. Resultados al finalizar.`}
        </div>
      </div>
    </div>
  );

  const renderCustomConfiguration = () => (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
      {customError ? (
        <div className="rounded-2xl border border-rose-100 bg-rose-50 px-5 py-4 text-sm font-bold text-rose-700 lg:col-span-2 lg:py-3">
          {customError}
        </div>
      ) : null}

      {!usesSingleScope ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            {isBasque ? 'Edukia' : 'Contenido'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'common_only', label: formatCustomContentScopeLabel('common_only') },
              { id: 'specific_only', label: formatCustomContentScopeLabel('specific_only') },
              { id: 'common_and_specific', label: formatCustomContentScopeLabel('common_and_specific') },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCustomContentScope(opt.id)}
                className={`rounded-2xl border-2 px-3 py-4 font-black text-xs transition-all ${
                  customContentScope === opt.id
                    ? 'border-violet-600 bg-violet-50 text-violet-700'
                    : 'border-slate-100 bg-white text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-5 py-4 text-sm font-bold text-slate-600">
          {isBasque
            ? 'Curriculum honek ez du arrunta/espezifikoa bereizten. Test osoa erabiliko da.'
            : isGvC1 ? 'Programa único de 34 temas. Selecciona todos los temas disponibles o uno concreto.' : 'Este currículo no separa común/específico. Se usará todo el contenido.'}
        </div>
      )}

      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
        <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
          {isBasque ? 'Gaia' : 'Tema'}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setCustomTopicMode('all')}
            className={`rounded-2xl border-2 px-4 py-4 font-black text-sm transition-all ${
              customTopicMode === 'all'
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-100 bg-white text-slate-600'
            }`}
          >
            {isBasque ? 'Guztiak' : 'Todos los temas'}
          </button>
          <button
            type="button"
            onClick={() => setCustomTopicMode('single')}
            className={`rounded-2xl border-2 px-4 py-4 font-black text-sm transition-all ${
              customTopicMode === 'single'
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-100 bg-white text-slate-600'
            }`}
          >
            {isBasque ? 'Gai bakarra' : 'Un tema'}
          </button>
        </div>
        {customTopicMode === 'single' ? (
          <select
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            disabled={customTopicsLoading}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm font-bold text-slate-700 outline-none focus:border-violet-400 disabled:opacity-60"
          >
            <option value="">
              {customTopicsLoading
                ? isBasque
                  ? 'Kargatzen...'
                  : 'Cargando...'
                : isBasque
                  ? 'Aukeratu gaia'
                  : 'Elige el tema'}
            </option>
            {customTopics.map(({ label, count }) => (
              <option key={label} value={label}>
                {`${label} (${count} ${isBasque ? 'galdera' : count === 1 ? 'pregunta' : 'preguntas'})`}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {renderCustomSessionLengthSelector(
        'rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-2',
      )}

      {isGvC1 && userId && onStartChallenge && <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-2">
        <label className="block text-sm font-bold text-slate-700" htmlFor="c1-custom-case">Añadir un caso práctico completo</label>
        <select id="c1-custom-case" value={customCaseId} onChange={e => setCustomCaseId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm" disabled={caseLoading || caseLoadError}>
          <option value="">Solo teoría</option>{practicalCases.map(c => <option key={c.id} value={c.id}>Caso {c.case_number} · {c.title}</option>)}
        </select>
        <p className="text-xs text-slate-600">{caseLoading ? 'Cargando biblioteca…' : caseLoadError ? 'No se ha podido cargar la biblioteca.' : !practicalCases.length ? 'Todavía no hay casos publicados.' : 'El número de preguntas seleccionado corresponde a teoría. El caso se añade íntegro al final.'}</p>
        <button type="button" onClick={() => setSelectionMode('cases')} className="text-sm font-bold text-indigo-700 underline">Solo casos prácticos</button>
      </div>}
      {!isGvC1 && <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCustomRangeOpen((open) => !open)}
            aria-expanded={customRangeOpen}
            className="flex flex-1 items-center justify-between gap-3 text-left"
          >
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
              {isBasque ? 'Tartea (aukerakoa)' : 'Rango (opcional)'}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${customRangeOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {customFrom.trim() || customTo.trim() ? (
            <button
              type="button"
              onClick={() => {
                setCustomFrom('');
                setCustomTo('');
                setCustomError(null);
              }}
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-black text-slate-600 hover:bg-slate-100"
            >
              {isBasque ? 'Garbitu' : 'Limpiar'}
            </button>
          ) : null}
        </div>

        {customRangeOpen ? (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="relative">
              <Hash className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                inputMode="numeric"
                value={customFrom}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setCustomError(null);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 py-4 text-sm font-bold text-slate-700 outline-none focus:border-violet-400"
                placeholder={isBasque ? 'Hasieratik' : 'Desde'}
              />
            </div>
            <div className="relative">
              <Hash className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                inputMode="numeric"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setCustomError(null);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 py-4 text-sm font-bold text-slate-700 outline-none focus:border-violet-400"
                placeholder={isBasque ? 'Amaiera (auk.)' : 'Hasta (opcional)'}
              />
            </div>
          </div>
        ) : null}
      </div>}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16 sm:space-y-8 sm:pb-20 lg:space-y-3 lg:pb-4">
      <div className="rounded-[2.25rem] border border-slate-100 bg-white p-5 shadow-sm sm:rounded-[2.5rem] sm:p-8 lg:rounded-[1.75rem] lg:p-4">
        <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-slate-800 sm:mb-8 sm:text-xl lg:mb-3">
          <Zap className="text-indigo-600 w-5 h-5" />
          {isGvC1 ? 'Entrenamiento · Administrativo C1' : isBasque ? 'Praktika modua' : 'Modo de práctica'}
        </h2>
        {isGvC1 && <p className="mb-4 text-sm text-slate-600">Prepara el programa de 34 temas y los casos prácticos. Elige cómo quieres trabajar hoy.</p>}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
          {normalizedVisiblePracticeModeIds.map((mode) => {
            const { Icon, label } = practiceModes[mode];
            const selected = selectionMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setSelectionMode(mode);
                  if (mode === 'errors' && !REVIEW_COUNT_OPTIONS.includes(questionCount as 10 | 20 | 50)) {
                    setQuestionCount(20);
                  }
                  if (mode === 'custom') setCustomError(null);
                }}
                className={`flex min-h-16 min-w-0 items-center gap-2 rounded-2xl border-2 p-2.5 text-left text-sm font-bold leading-tight text-slate-800 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:gap-3 sm:p-3 ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50'
                    : 'border-slate-100 bg-white hover:border-indigo-200 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10 ${
                    selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon size={21} aria-hidden="true" />
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {caseLoadError && !isGvC1 && <p role="alert" className="text-sm text-amber-800">No se ha podido comprobar la disponibilidad de casos prácticos. Vuelve a entrar en Modo práctica para reintentar.</p>}
      {selectionMode === 'cases' && onStartChallenge && (
        practicalCases.length > 0 ? (
          <PracticalCaseSelector key={caseCatalogKey} curriculum={curriculum} cases={practicalCases} onStart={onStartChallenge} syncing={syncingChallenge} userId={userId} />
        ) : isGvC1 ? (
          <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-8" aria-label="Biblioteca de casos prácticos">
            <h3 className="text-xl font-black text-slate-900">Casos prácticos</h3>
            <p className="mt-2 text-sm text-slate-600">Entrena supuestos administrativos completos, con su enunciado y preguntas relacionadas.</p>
            {caseLoading ? <p role="status" className="mt-4 text-sm text-slate-600">Comprobando casos disponibles…</p>
              : caseLoadError ? <div className="mt-4 text-sm text-amber-800" role="alert">No se ha podido cargar la biblioteca. <button type="button" className="font-bold underline" onClick={() => { setCaseCatalog(null); setCaseRetry(n => n + 1); }}>Reintentar</button></div>
              : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Todavía no hay casos publicados para tu oposición. Aparecerán aquí cuando estén disponibles.</p>}
          </section>
        ) : null
      )}
      {isGvC1 && selectionMode === 'challenge' && visiblePracticeModeSet.has('challenge') && (
        <section className="space-y-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-8">
          <div>
            <h3 className="text-xl font-black text-slate-900">Desafío C1</h3>
            <p className="mt-2 text-sm text-slate-600">Alterna preguntas nuevas con repaso inteligente de errores y conocimientos que requieren refuerzo.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[20, 50].map(count => <button key={count} type="button" disabled={syncingChallenge} className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-left font-bold text-indigo-900 disabled:opacity-50" onClick={() => onStartCustomPractice({ curriculum, contentScope: 'all_opposition', topicMode: { type: 'all_topics' }, sessionLength: count, selection: 'challenge', order: 'random', supportMode: { showMarks: customShowMarks, showNotes: customShowNotes } })}>{count} preguntas del programa</button>)}
            {userId && onStartChallenge && <button type="button" className="rounded-2xl border border-slate-200 p-4 text-left font-bold text-slate-800" onClick={() => setSelectionMode('cases')}>Desafío práctico</button>}
            {visiblePracticeModeSet.has('errors') && <button type="button" className="rounded-2xl border border-slate-200 p-4 text-left font-bold text-slate-800" onClick={() => { setQuestionCount(20); setSelectionMode('errors'); }}>Reforzar mis fallos</button>}
            {visiblePracticeModeSet.has('topics') && <button type="button" className="rounded-2xl border border-slate-200 p-4 text-left font-bold text-slate-800" onClick={() => setSelectionMode('topics')}>Elegir un tema</button>}
          </div>
          {userId && <C1TheoryProgress key={caseCatalogKey} curriculum={curriculum} userId={userId} />}
        </section>
      )}
      {!isGvC1 && selectionMode === 'challenge' && visiblePracticeModeSet.has('challenge') && onStartChallenge && (
        <ChallengePanel
          key={curriculum}
          curriculum={curriculum}
          userId={userId}
          isBasque={isBasque}
          scope={challengeScope}
          onScopeChange={setChallengeScope}
          randomize={challengeRandomize}
          onRandomizeChange={setChallengeRandomize}
          syncing={syncingChallenge}
          onStart={onStartChallenge}
        />
      )}

      {selectionMode === 'topics' && visiblePracticeModeSet.has('topics') && onStartChallenge && (
        <ChallengeTopics
          key={JSON.stringify([curriculum, userId])}
          curriculum={curriculum}
          userId={userId}
          isBasque={isBasque}
          syncing={syncingChallenge}
          randomize={topicRandomize}
          onRandomizeChange={setTopicRandomize}
          onStart={onStartChallenge}
        />
      )}

      {modeNeedsConfig ? (
        <div className="rounded-[2.25rem] border border-slate-100 bg-white p-5 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500 sm:rounded-[2.5rem] sm:p-8 lg:rounded-[1.75rem] lg:p-5">
          {selectionMode === 'standard' ? renderStandardConfiguration() : null}
          {selectionMode === 'errors' ? renderReviewConfiguration() : null}
          {selectionMode === 'simulacro' ? renderSimulacroConfiguration() : null}
          {selectionMode === 'custom' ? renderCustomConfiguration() : null}
          {penaltyRule ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <div className="inline-flex items-center gap-1.5 font-semibold">
                <Scale size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  {isBasque ? 'Zigor-araua:' : 'Penalización activa:'}{' '}
                  <strong className="font-black text-slate-700">
                    {penaltyRule === 'none'
                      ? isBasque
                        ? 'Zigorrik gabe (0)'
                        : 'Sin penalización (0)'
                      : penaltyRule === 'quarter'
                        ? isBasque
                          ? `4 hutsek 1 kentzen dute (${PENALTY_RULES[penaltyRule].shortLabel})`
                          : `4 fallos restan 1 (${PENALTY_RULES[penaltyRule].shortLabel})`
                        : isBasque
                          ? `3 hutsek 1 kentzen dute (${PENALTY_RULES[penaltyRule].shortLabel})`
                          : `3 fallos restan 1 (${PENALTY_RULES[penaltyRule].shortLabel})`}
                  </strong>
                </span>
              </div>
              {onOpenSettings ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="font-bold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
                >
                  {isBasque ? 'Aldatu Doikuntzetan' : 'Cambiar en Ajustes'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {selectionMode !== 'challenge' && selectionMode !== 'topics' && selectionMode !== 'cases' && (
        <div className="fixed left-0 right-0 bottom-[calc(3.85rem+env(safe-area-inset-bottom))] z-50 px-4 sm:px-6 lg:static lg:mx-auto lg:max-w-xl">
          <button
            type="button"
            onClick={handleStart}
            disabled={
              selectionMode === 'standard' &&
              usesLawSelection &&
              !activeGeneralLaw &&
              (!selectedLaw || lawOptions.length === 0)
            }
            className={`flex w-full items-center justify-center gap-4 rounded-[1.75rem] py-4 text-base font-black shadow-2xl transition-all duration-500 sm:rounded-[2rem] sm:py-6 sm:text-2xl lg:rounded-2xl lg:py-3 lg:text-lg ${
              selectionMode === 'standard'
                ? 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700'
                : selectionMode === 'errors'
                  ? 'bg-rose-600 text-white shadow-rose-200 hover:bg-rose-700'
                  : selectionMode === 'custom'
                    ? 'bg-violet-600 text-white shadow-violet-200 hover:bg-violet-700'
                    : 'bg-slate-800 text-white shadow-slate-200 hover:bg-slate-900'
            } disabled:bg-slate-300 disabled:text-white disabled:shadow-none`}
          >
            {startLabel}
            <ChevronRight size={28} />
          </button>
        </div>
      )}
      <div className="h-[88px] lg:hidden" />
    </div>
  );
}
