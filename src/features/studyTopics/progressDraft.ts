export interface ProgressDraft {
  progress: number;
  lastBlock: string | null;
  completed?: boolean;
}

export const progressDraftKey = (userId: string, documentId: string, versionId: string) =>
  `kuantia.study.pending:${userId}:${documentId}:${versionId}`;

export const readProgressDraft = (key: string): ProgressDraft | null => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as ProgressDraft;
    if (!Number.isFinite(value.progress) || value.progress < 0 || value.progress > 1 ||
      (value.lastBlock !== null && typeof value.lastBlock !== 'string')) return null;
    return { progress: value.progress, lastBlock: value.lastBlock,
      ...(typeof value.completed === 'boolean' ? { completed: value.completed } : {}) };
  } catch { return null; }
};

export const writeProgressDraft = (key: string, value: ProgressDraft) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* Retry in memory when storage is unavailable. */ }
};

export const clearProgressDraft = (key: string, saved: ProgressDraft) => {
  try {
    const current = readProgressDraft(key);
    if (current && JSON.stringify(current) === JSON.stringify(saved)) window.localStorage.removeItem(key);
  } catch { /* Storage may be disabled. */ }
};
