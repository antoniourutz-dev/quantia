/**
 * Domain modules for Quantia cloud & study APIs.
 * `src/lib/quantiaApi.ts` re-exports all symbols for backward compatibility.
 */
export { DEFAULT_CURRICULUM } from './constants';
export type { DashboardBundle, CurriculumOption } from './types';
export * from './cloudHelpers';
export * from './generalLawsApi';
export * from './studyAnnotationsApi';
export * from './adminApi';
