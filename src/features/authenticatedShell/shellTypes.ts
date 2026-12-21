import type { TestSelectionStateSnapshot } from '../../components/TestSelection';
import type { ActivePracticeSession, FinishedTestPayload, SyllabusType } from '../../types';

export type ShellView =
  | 'dashboard'
  | 'gold-learning'
  | 'aptitudes'
  | 'study'
  | 'study-bank'
  | 'study-notes'
  | 'study-topics'
  | 'study-audio'
  | 'study-memory'
  | 'study-active'
  | 'test-selection'
  | 'test-active'
  | 'stats'
  | 'test-results'
  | 'settings'
  | 'admin-questions'
  | 'admin-dashboard'
  | 'admin-content'
  | 'admin-students'
  | 'admin-catalogs'
  | 'admin-audio'
  | 'admin-quality'
  | 'telemetry';

export type TestOriginTarget =
  | { view: 'study-topics'; hash: string }
  | {
      view: 'dashboard';
    }
  | {
      view: 'test-selection';
      selectionState: TestSelectionStateSnapshot | null;
      selectedSyllabus: SyllabusType | null;
      selectedLawFilter: string | null;
    };

export type TestReturnTarget = TestOriginTarget
  | {
      view: 'test-results';
      origin?: TestOriginTarget | null;
      session: ActivePracticeSession;
      payload: FinishedTestPayload;
      selectedSyllabus: SyllabusType | null;
      selectedLawFilter: string | null;
    };
