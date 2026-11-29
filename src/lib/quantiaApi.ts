/**
 * Facade de compatibilidad hacia atrás para la API de Quantia.
 * La implementación vive en módulos de dominio bajo `src/lib/quantia/*`.
 */
export { DEFAULT_CURRICULUM } from './quantia/constants';
export type { CurriculumOption, DashboardBundle } from './quantia/types';

export {
  GENERAL_LAWS_CURRICULUM,
  FALLBACK_GENERAL_LAW_39_2015_ID,
  getPublishedGeneralLaws,
  getPublishedGeneralLawBlocks,
} from './quantia/generalLawsApi';

export {
  getStudyData,
  getAllUserStudyData,
  saveStudyData,
  setLastVisitedStudyQuestion,
  getLastVisitedStudyQuestion,
  type StudyQuestionData,
  type UserStudyLibraryData,
} from './quantia/studyAnnotationsApi';

export {
  getQuantiaManagementPermissions,
  adminFindAdjacentQuestionId,
  adminListQuestions,
  adminGetQuestionDetail,
  adminCreateQuestion,
  adminUpdateQuestion,
  adminResolveOppositionConfigByOppositionId,
  adminListUsers,
  adminLearningRecord,
  adminGetUserDetail,
  adminCreateUser,
  adminCreateRestrictedQuestionBankViewer,
  adminUpdateUserName,
  adminDeleteUser,
  adminResetUserData,
  adminSetUserPassword,
  adminSetUserActive,
  adminSetUserActiveOpposition,
  adminListCatalogTables,
  adminGetTableColumns,
  adminUpsertCatalogRow,
} from './quantia/adminApi';

export {
  getSharedCurriculumSources,
  getCurriculumCategoryGroupLabel,
  formatCurriculumLabel,
  buildFallbackCurriculumOptions,
} from './quantia/curriculumRegistry';

export {
  getCurriculumCategoryOptions,
  getCurriculumQuestionNumberBounds,
  getQuestionsByNumberRange,
  getPracticeQuestionsByIds,
  getCurriculumTopicOptionsWithCounts,
  getCurriculumTopicOptions,
  type CurriculumTopicOption,
} from './quantia/questionQueries';

export {
  getQuestionBankTopicOptions,
  getQuestionBankPage,
  getQuestionBankQuestionDetail,
  getQuestionBankSnapshot,
} from './quantia/questionBankApi';

export {
  invalidateCloudStatsCaches,
  getMyAccountIdentity,
  getMyPracticeState,
  getMyLearningDashboardV2,
  getMyPressureDashboardV2,
  getPracticeCatalogSummary,
  getWeakCategorySummary,
  updateMyExamTarget,
  buildRandomPracticeSession,
  buildPracticeSessionSyncPayload,
  enqueuePracticeSessionForSync,
  recordPracticeSessionInCloud,
  retryPendingPracticeSessionsInCloud,
  loadDashboardBundle,
  loadDashboardPrimaryBundle,
  hydrateDashboardBundle,
  getRecentSessionsForHome,
  getQuestionBlockStatsWithTelemetry,
  getQuestionBlockStats,
  applySharedCommonOverrideToLearningV2,
  computeSharedCommonOverride,
  signOut,
  type SharedCommonOverride,
} from './quantia/sessionStatsApi';

export {
  getAvailableCurriculums,
  getRandomPracticeBatch,
  getPracticeBatchByCategory,
  getCustomPracticeBatch,
  getWeakPracticeBatch,
  getStudyQuestionsSlice,
  getMostFailedPracticeBatch,
} from './quantia/practiceBatchesApi';
