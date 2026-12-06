import type { ShellView } from './shellTypes';

type ConnectionHint = { saveData?: boolean; effectiveType?: string };
export function canPreloadStudentView(connection?: ConnectionHint, idle = false): boolean {
  if (connection?.saveData) return false;
  const speed = connection?.effectiveType;
  return speed !== 'slow-2g' && speed !== '2g' && (!idle || speed !== '3g');
}

// Warm code, never fetch user data or bypass access checks. Navigation itself does not wait.
const loaders: Partial<Record<ShellView, () => Promise<unknown>>> = {
  'test-selection': () => import('../../components/TestSelection'),
  'test-active': () => import('../../components/TestInterface'),
  'test-results': () => import('../../components/PostTestStats'),
  'study': () => import('../../components/StudyExplorer'),
  'study-bank': () => import('../../components/StudyQuestionBank'),
  'study-topics': () => import('../studyTopics/StudyTopicsLibrary'),
  'study-notes': () => import('../../components/MyNotesAndHighlights'),
  'stats': () => import('../../components/StatsDashboard'),
  'settings': () => import('../../components/SettingsPanel'),
};
const warmed = new Map<ShellView, Promise<unknown>>();
export function warmStudentView(view: ShellView): void {
  if (typeof navigator === 'undefined') return;
  const connection = (navigator as Navigator & { connection?: ConnectionHint }).connection;
  if (!canPreloadStudentView(connection)) return;
  const load = loaders[view];
  if (!load || warmed.has(view)) return;
  const request = load();
  warmed.set(view, request);
  void request.catch(() => { if (warmed.get(view) === request) warmed.delete(view); });
}
