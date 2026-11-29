import { describe, expect, it } from 'vitest';
import { groupBySection, MARK_CATEGORIES, markKey, matchesMarkFilter } from './marks';
import { lookupGlossary, parseGlossary } from './glossary';

describe('marcas con significado fijo', () => {
  it('tiene seis significados con colores distintos', () => {
    expect(MARK_CATEGORIES.map((c) => c.label)).toEqual([
      'Clave',
      'Lo fallo',
      'Plazos y cifras',
      'Normas y artículos',
      'Ideas y conceptos',
      'Otros',
    ]);
    expect(new Set(MARK_CATEGORIES.map((c) => c.color)).size).toBe(6);
  });

  it('filtra por color y separa las notas sueltas', () => {
    const red = { kind: 'highlight', color: 'pink' as const };
    const note = { kind: 'note', color: null };
    expect(markKey(note)).toBe('note');
    expect(matchesMarkFilter(red, new Set())).toBe(true);
    expect(matchesMarkFilter(red, new Set(['pink']))).toBe(true);
    expect(matchesMarkFilter(note, new Set(['pink']))).toBe(false);
  });

  it('agrupa por apartado en el orden del índice o de la numeración', () => {
    const items = [
      { id: '1', sectionAnchor: 'b', sectionTitle: '2.10. Otro' },
      { id: '2', sectionAnchor: null, sectionTitle: null },
      { id: '3', sectionAnchor: 'a', sectionTitle: '2.9. Uno' },
      { id: '4', sectionAnchor: 'b', sectionTitle: '2.10. Otro' },
    ];
    expect(groupBySection(items).map((g) => [g.anchor, g.items.length])).toEqual([
      ['a', 1],
      ['b', 2],
      ['', 1],
    ]);
    expect(groupBySection(items, ['b', 'a']).map((g) => g.anchor)).toEqual(['b', 'a', '']);
  });
});

const SAMPLE = `# Glosario · Tema 31

Introducción que no se lee.

## Abreviaturas

| Abreviatura | Significado |
| --- | --- |
| LPAC | Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común de las Administraciones Públicas |
| **LO** | Ley orgánica |

## Términos

### Interesado

Quien promueve el procedimiento como titular de **derechos** o intereses legítimos.

Segundo párrafo.

*Base:* art. 4.1 LPAC · *En el manual:* [apartado 2.3](GV-ADM-C1-2026-T31_manual.md#T31-E02-R023)

### Plazo por días hábiles

Excluye sábados, domingos y festivos.
`;

describe('glosario del tema', () => {
  it('lee abreviaturas y términos con su base y su enlace', () => {
    const g = parseGlossary(SAMPLE);
    expect(g.abbreviations).toEqual([
      { abbr: 'LPAC', meaning: expect.stringContaining('Ley 39/2015') },
      { abbr: 'LO', meaning: 'Ley orgánica' },
    ]);
    expect(g.terms).toHaveLength(2);
    expect(g.terms[0]).toMatchObject({
      term: 'Interesado',
      basis: 'art. 4.1 LPAC',
      links: [
        {
          label: 'apartado 2.3',
          href: 'GV-ADM-C1-2026-T31_manual.md#T31-E02-R023',
        },
      ],
    });
    expect(g.terms[0].definition).toContain('Segundo párrafo.');
    expect(g.terms[1]).toMatchObject({ basis: null, links: [] });
  });

  it('reconoce una sigla exacta o un término sin tildes ni mayúsculas', () => {
    const g = parseGlossary(SAMPLE);
    expect(lookupGlossary(g, ' LPAC ')?.kind).toBe('abbr');
    expect(lookupGlossary(g, 'lo')).toBeNull();
    expect(lookupGlossary(g, '«interesado»')?.kind).toBe('term');
    expect(lookupGlossary(g, 'plazo por dias habiles')?.kind).toBe('term');
    expect(lookupGlossary(null, 'LPAC')).toBeNull();
  });
});
