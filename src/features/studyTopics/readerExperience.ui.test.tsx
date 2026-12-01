import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import StudyTopicReader from './StudyTopicReader';
import { getStudyVersionBody } from './studyTopicsApi';
import type { StudyTopicSummary } from './types';

vi.mock('./studyTopicsApi', () => ({
  getStudyVersionBody: vi.fn(async () => '## Un apartado\n\nTexto del manual de prueba.'),
  getStudyAtlasPayload: vi.fn(async () => null),
  listStudyAnnotations: vi.fn(async () => []),
  listStudyProgress: vi.fn(async () => []),
  saveStudyProgress: vi.fn(async () => undefined),
  createStudyAnnotation: vi.fn(),
  updateStudyAnnotation: vi.fn(),
  deleteStudyAnnotation: vi.fn(),
}));

const topic: StudyTopicSummary = {
  id: 'topic-1', code: 'DEMO-T01', topicNumber: 1, title: 'Tema de prueba', status: 'published',
  documents: [{
    id: 'manual-1', kind: 'manual', title: 'Manual', sortOrder: 1,
    current: { id: 'version-1', version: '1.0', versionDate: null, status: 'published', wordCount: 500, normativeNote: null, sourcesNote: null },
  }],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'), media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
  vi.stubGlobal('IntersectionObserver', class {
    observe() {} unobserve() {} disconnect() {}
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('reader on a wide desktop', () => {
  it('starts with marks closed and closes them with Escape before leaving the reader', async () => {
    const onClose = vi.fn();
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={onClose} />);
    await screen.findByText('Texto del manual de prueba.');
    expect(screen.queryByRole('complementary', { name: 'Mis marcas' })).toBeNull();
    const marks = screen.getByRole('button', { name: 'Mis marcas: subrayados y notas' });
    expect(marks).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(marks);
    expect(screen.getByRole('complementary', { name: 'Mis marcas' })).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('complementary', { name: 'Mis marcas' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('loads the selected manual once when it is also needed as support material', async () => {
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await screen.findByText('Texto del manual de prueba.');
    expect(getStudyVersionBody).toHaveBeenCalledExactlyOnceWith('version-1');
  });
});
