import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import StudyTopicReader from './StudyTopicReader';
import { getStudyVersionBody, listStudyAnnotations, listStudyProgress, saveStudyProgress } from './studyTopicsApi';
import { progressDraftKey, readProgressDraft, writeProgressDraft } from './progressDraft';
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
  vi.mocked(getStudyVersionBody).mockReset().mockResolvedValue('## Un apartado\n\nTexto del manual de prueba.');
  vi.mocked(listStudyAnnotations).mockReset().mockResolvedValue([]);
  vi.mocked(listStudyProgress).mockReset().mockResolvedValue([]);
  vi.mocked(saveStudyProgress).mockReset().mockResolvedValue({ documentId: 'manual-1', versionId: 'version-1', progress: 0.4, lastBlock: 'b3', completedAt: null, updatedAt: '2026-12-01' });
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
  it('persists the last scroll when close happens before the next animation frame', async () => {
    const view = render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await screen.findByText('Texto del manual de prueba.');
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso al día'));
    const container = document.querySelector<HTMLElement>('[data-study-reader-scroll]')!;
    Object.defineProperties(container, { scrollHeight: { value: 2000 }, clientHeight: { value: 500 } });
    container.scrollTop = 750;
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(123);
    try {
      fireEvent.scroll(container);
      view.unmount();
      await waitFor(() => expect(saveStudyProgress).toHaveBeenCalledWith('test-user', expect.objectContaining({ progress: 0.5 })));
    } finally { frame.mockRestore(); }
  });
  it('uses the same pending surface until the guided target text is ready',async()=>{
    let resolve!:(body:string)=>void;
    vi.mocked(getStudyVersionBody).mockImplementation(()=>new Promise(r=>{resolve=r;}));
    const continuation=vi.fn(()=> <span>Continuación guiada</span>);
    const close=vi.fn();
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor="T01-E01-R001" userId="test-user" onNavigate={vi.fn()} onClose={close} goldContinuation={continuation}/>);
    expect(screen.getByText('Abriendo el apartado…')).toBeInTheDocument();expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy','true');
    fireEvent.click(screen.getByRole('button',{name:'Cancelar apertura'}));
    expect(close).toHaveBeenCalledOnce();
    resolve('## Un apartado <a id="T01-E01-R001"></a>\n\nTexto del manual de prueba.');
    await screen.findByText('Texto del manual de prueba.');
    expect(screen.queryByText('Abriendo el apartado…')).toBeNull();expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy','false');
  });
  it('uses a non-modal region in the desktop workspace and keeps outside navigation accessible', async () => {
    const onClose=vi.fn(),navigate=vi.fn();
    render(<><button onClick={navigate}>Inicio</button><StudyTopicReader embedded topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={onClose}/></>);
    await screen.findByText('Texto del manual de prueba.');
    const region=screen.getByRole('region',{name:'Tema 1. Tema de prueba'});
    expect(region).toHaveClass('q-integrated-reader');
    expect(region).not.toHaveAttribute('aria-modal');
    const home=screen.getByRole('button',{name:'Inicio'});
    home.focus();
    expect(home).toHaveFocus();
    fireEvent.keyDown(home,{key:'Escape'});
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(home);
    expect(navigate).toHaveBeenCalledOnce();
  });
  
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

  it('shows metadata loading errors and retries without reloading the manual', async () => {
    vi.mocked(listStudyAnnotations).mockRejectedValueOnce(new Error('Offline'));
    vi.mocked(listStudyProgress).mockRejectedValueOnce(new Error('Offline'));
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await screen.findByText('Texto del manual de prueba.');
    await screen.findByText('No se ha podido recuperar el progreso.');
    expect(screen.getByRole('button', { name: 'Marcar como estudiado' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Mis marcas: subrayados y notas' }));
    expect(screen.queryByText(/Selecciona texto y elige qué es/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar sincronización' }));
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso al día'));
    expect(getStudyVersionBody).toHaveBeenCalledExactlyOnceWith('version-1');
    expect(screen.getByRole('button', { name: 'Marcar como estudiado' })).toBeEnabled();
  });

  it('keeps a failed completion locally and confirms it only after a successful retry', async () => {
    vi.mocked(saveStudyProgress).mockRejectedValueOnce(new Error('Offline'));
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso al día'));
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como estudiado' }));
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso sin sincronizar'));
    const key = progressDraftKey('test-user', 'manual-1', 'version-1');
    expect(readProgressDraft(key)).toMatchObject({ progress: 1, completed: true });
    vi.mocked(saveStudyProgress).mockResolvedValueOnce({ documentId: 'manual-1', versionId: 'version-1', progress: 1, lastBlock: null, completedAt: '2026-12-01', updatedAt: '2026-12-01' });
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar guardado' }));
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso guardado'));
    expect(readProgressDraft(key)).toBeNull();
    expect(screen.getByRole('button', { name: 'Estudiado · marcar como pendiente' })).toBeEnabled();
  });

  it('restores a pending draft and retries when the connection returns', async () => {
    const key = progressDraftKey('test-user', 'manual-1', 'version-1');
    writeProgressDraft(key, { progress: 0.4, lastBlock: 'b3' });
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso pendiente de sincronizar'));
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso guardado'));
    expect(saveStudyProgress).toHaveBeenCalledWith('test-user', expect.objectContaining({ progress: 0.4, lastBlock: 'b3' }));
    expect(readProgressDraft(key)).toBeNull();
  });

  it('retries a failed document load without navigating to the same location', async () => {
    vi.mocked(getStudyVersionBody).mockRejectedValueOnce(new Error('Offline'));
    const navigate = vi.fn();
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={navigate} onClose={vi.fn()} />);
    await screen.findByText(/No se ha podido cargar el documento/);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar', exact: true }));
    await screen.findByText('Texto del manual de prueba.');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('keeps the newer server position when recovering an older local draft', async () => {
    const key = progressDraftKey('test-user', 'manual-1', 'version-1');
    writeProgressDraft(key, { progress: 0.4, lastBlock: 'b3' });
    vi.mocked(listStudyProgress).mockResolvedValueOnce([{ documentId: 'manual-1', versionId: 'version-1', progress: 0.6, lastBlock: 'b6', completedAt: null, updatedAt: '2026-12-01' }]);
    render(<StudyTopicReader topic={topic} topics={[topic]} kind="manual" anchor={null} userId="test-user" onNavigate={vi.fn()} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByTestId('study-progress-sync')).toHaveTextContent('Progreso pendiente de sincronizar'));
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(saveStudyProgress).toHaveBeenCalledWith('test-user', expect.objectContaining({ progress: 0.6, lastBlock: 'b6' })));
  });
});
