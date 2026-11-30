import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { parseStudyAtlas } from './atlas';
import StudyAtlas from './StudyAtlas';
import original from './fixtures/T01_ESKEMA_v0.6.json';
import candidate from './fixtures/T01_ESKEMA_v0.7.json';

const expected = { topicId: original.topic_id, topicCode: original.topic_code };
const atlas = parseStudyAtlas(candidate, expected);

describe('KU-ESQ-001 candidate', () => {
  it('uses the existing contract and preserves identities and sources', () => {
    expect(atlas).not.toBeNull();
    expect(candidate.source).toEqual(original.source);
    expect(candidate.sheets.map(s => [s.id,s.rules])).toEqual(original.sheets.map(s => [s.id,s.rules]));
    expect(candidate.master_map).toEqual(original.master_map);
    expect(candidate.coverage).toBe(original.coverage);
    expect(candidate.atlas_version).toBe('0.7');
  });

  it('hides a terminal decision label until it is revealed', () => {
    if (!atlas) throw new Error('Invalid candidate');
    render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T01-ESK-001" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reconstruir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Art. 14 o arts. 15–29' }));
    expect(screen.queryByText('Garantía general + tutela reforzada', { exact: true })).toBeNull();
    expect(screen.getByText('Resultado pendiente')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar resultado' }));
    expect(screen.getAllByText('Garantía general + tutela reforzada', { exact: true }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar ruta' }));
    expect(screen.queryByText('Garantía general + tutela reforzada', { exact: true })).toBeNull();
  });

  it('focuses and restores comparison columns without changing row identities', () => {
    if (!atlas) throw new Error('Invalid candidate');
    render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T01-ESK-001" />);
    const table = within(screen.getByRole('table'));
    const selector = screen.getByRole('combobox', { name: 'Enfocar comparación' });
    expect(table.getAllByRole('columnheader')).toHaveLength(6);
    fireEvent.change(selector, { target: { value: '3' } });
    expect(table.getAllByRole('columnheader')).toHaveLength(2);
    expect(table.getByRole('columnheader', { name: '53.2: amparo' })).toBeTruthy();
    expect(table.getByRole('rowheader', { name: '30.2 · objeción de conciencia' })).toBeTruthy();
    fireEvent.change(selector, { target: { value: '' } });
    expect(table.getAllByRole('columnheader')).toHaveLength(6);
  });
});
