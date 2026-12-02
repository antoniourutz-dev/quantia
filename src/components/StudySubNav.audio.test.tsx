import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StudySubNav from './StudySubNav';
const flags = vi.hoisted(() => ({ audio: true }));
vi.mock('../features/audio/AudioProvider', () => ({ useAudioNavigation: () => flags.audio }));
vi.mock('../features/studyTopics/availability', () => ({ useStudyTopicsAvailable: () => true }));
vi.mock('../lib/locale', () => ({ useAppLocale: () => 'es' }));
describe('Study navigation with Kuantia Audio', () => {
  it('replaces notes in the authenticated audio-enabled shell and navigates to a dedicated view', () => {
    flags.audio = true;
    const select = vi.fn();
    render(<StudySubNav activeView="study-audio" onSelectView={select} />);
    const audio = screen.getByRole('button', { name: 'Kuantia Audio' });
    expect(audio).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Mis notas y subrayados' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Estudio guiado' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
    fireEvent.click(audio);
    expect(select).toHaveBeenCalledWith('study-audio');
    fireEvent.click(screen.getByRole('button', { name: 'Temario' }));
    expect(select).toHaveBeenLastCalledWith('study-topics');
  });
  it('retains the previous notes navigation outside the full audio shell', () => {
    flags.audio = false;
    render(<StudySubNav activeView="study-notes" />);
    expect(screen.getByRole('button', { name: 'Mis notas y subrayados' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Kuantia Audio' })).not.toBeInTheDocument();
  });
});
