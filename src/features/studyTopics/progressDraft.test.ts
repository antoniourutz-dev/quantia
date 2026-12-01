import { beforeEach, describe, expect, it } from 'vitest';
import { clearProgressDraft, progressDraftKey, readProgressDraft, writeProgressDraft } from './progressDraft';
beforeEach(() => window.localStorage.clear());
describe('pending reading progress', () => {
  it('keeps drafts separate for each user, document and version', () => {
    const key = progressDraftKey('u1', 'd1', 'v1');
    writeProgressDraft(key, { progress: 0.4, lastBlock: 'b3', completed: true });
    expect(readProgressDraft(key)).toEqual({ progress: 0.4, lastBlock: 'b3', completed: true });
    expect(readProgressDraft(progressDraftKey('u2', 'd1', 'v1'))).toBeNull();
    expect(readProgressDraft(progressDraftKey('u1', 'd1', 'v2'))).toBeNull();
  });
  it('does not discard a newer draft when an earlier request finishes', () => {
    const key = progressDraftKey('u1', 'd1', 'v1');
    const first = { progress: 0.2, lastBlock: 'b1' };
    const latest = { progress: 0.5, lastBlock: 'b4' };
    writeProgressDraft(key, first); writeProgressDraft(key, latest);
    clearProgressDraft(key, first);
    expect(readProgressDraft(key)).toEqual(latest);
    clearProgressDraft(key, latest);
    expect(readProgressDraft(key)).toBeNull();
  });
  it('ignores malformed and out-of-range values', () => {
    for (const raw of ['{', 'null', '{"progress":2,"lastBlock":null}', '{"progress":0.4,"lastBlock":3}']) {
      window.localStorage.setItem('test', raw);
      expect(readProgressDraft('test')).toBeNull();
    }
  });
});
