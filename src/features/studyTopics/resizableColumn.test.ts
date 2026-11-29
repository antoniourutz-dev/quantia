import { afterEach, describe, expect, it } from 'vitest';
import { SIDE_PANEL_COLUMN, TOC_COLUMN, clampColumnWidth, readColumnWidth } from './resizableColumn';

describe('columnas laterales ajustables', () => {
  afterEach(() => window.localStorage.clear());

  it('respeta la anchura mínima y la máxima', () => {
    expect(clampColumnWidth(100, TOC_COLUMN)).toBe(TOC_COLUMN.min);
    expect(clampColumnWidth(5000, TOC_COLUMN)).toBe(TOC_COLUMN.max);
    expect(clampColumnWidth(333.4, SIDE_PANEL_COLUMN)).toBe(333);
  });

  it('no deja que la columna pase del 45 % de la ventana, salvo el mínimo', () => {
    expect(clampColumnWidth(600, SIDE_PANEL_COLUMN, 1000)).toBe(450);
    expect(clampColumnWidth(600, SIDE_PANEL_COLUMN, 500)).toBe(SIDE_PANEL_COLUMN.min);
  });

  it('recuerda la anchura guardada y descarta valores no válidos', () => {
    expect(readColumnWidth(TOC_COLUMN)).toBeNull();
    window.localStorage.setItem(TOC_COLUMN.storageKey, '410');
    expect(readColumnWidth(TOC_COLUMN)).toBe(410);
    window.localStorage.setItem(TOC_COLUMN.storageKey, '50');
    expect(readColumnWidth(TOC_COLUMN)).toBe(TOC_COLUMN.min);
    window.localStorage.setItem(TOC_COLUMN.storageKey, 'ancho');
    expect(readColumnWidth(TOC_COLUMN)).toBeNull();
  });
});
