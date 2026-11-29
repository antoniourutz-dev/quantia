/**
 * Glosario de un tema: abreviaturas y términos importantes o difíciles. Se guarda como un
 * documento más del temario (tipo `glosario`, versiones inmutables) con este formato:
 *
 *   ## Abreviaturas
 *   | Abreviatura | Significado |
 *   | --- | --- |
 *   | LPAC | Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común… |
 *
 *   ## Términos
 *   ### Interesado
 *   Definición en una o varias líneas.
 *
 *   *Base:* art. 4 LPAC · *En el manual:* [apartado 2.3](GV-…-T31_manual.md#T31-E02-R023)
 *
 * Todo lo demás (título, introducción) se ignora.
 */

export interface GlossaryLink {
  label: string;
  href: string;
}

export interface GlossaryAbbreviation {
  abbr: string;
  meaning: string;
}

export interface GlossaryTerm {
  term: string;
  /** Definición, en Markdown sencillo (negrita, cursiva). */
  definition: string;
  /** Base normativa (artículo y norma), si la hay. */
  basis: string | null;
  links: GlossaryLink[];
}

export interface Glossary {
  abbreviations: GlossaryAbbreviation[];
  terms: GlossaryTerm[];
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim());

export const parseGlossary = (md: string): Glossary => {
  const abbreviations: GlossaryAbbreviation[] = [];
  const terms: GlossaryTerm[] = [];
  let section: 'abbr' | 'terms' | null = null;
  let current: { term: string; lines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const lines = current.lines
      .join('\n')
      .trim()
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    let basis: string | null = null;
    const links: GlossaryLink[] = [];
    const body: string[] = [];
    for (const paragraph of lines) {
      if (/^\*Base:\*|^\*En el manual:\*/.test(paragraph)) {
        const parts = paragraph.split(/\s+·\s+/);
        for (const part of parts) {
          const base = part.match(/^\*Base:\*\s*(.+)$/);
          if (base) basis = base[1].trim();
          for (const match of part.matchAll(LINK)) links.push({ label: match[1], href: match[2] });
        }
      } else {
        body.push(paragraph);
      }
    }
    if (body.length)
      terms.push({
        term: current.term,
        definition: body.join('\n\n'),
        basis,
        links,
      });
    current = null;
  };

  for (const raw of md.split('\n')) {
    const line = raw.trimEnd();
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      flush();
      const title = h2[1].toLowerCase();
      section = title.startsWith('abreviatura')
        ? 'abbr'
        : title.startsWith('término') || title.startsWith('termino')
          ? 'terms'
          : null;
      continue;
    }
    if (section === 'abbr') {
      if (!line.trim().startsWith('|')) continue;
      const [abbr, meaning] = splitRow(line);
      if (!abbr || !meaning || /^:?-{3,}:?$/.test(abbr) || abbr.toLowerCase() === 'abreviatura') continue;
      abbreviations.push({ abbr: abbr.replace(/\*\*/g, ''), meaning });
    } else if (section === 'terms') {
      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) {
        flush();
        current = { term: h3[1].trim(), lines: [] };
      } else if (current) {
        current.lines.push(line);
      }
    }
  }
  flush();
  return { abbreviations, terms };
};

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const glossaryMatches = (value: string, query: string) => fold(value).includes(fold(query));

/**
 * Busca la selección del alumno en el glosario: una abreviatura exacta (respetando mayúsculas,
 * para no confundir «LO» con «lo») o un término exacto, sin tildes ni mayúsculas.
 */
export const lookupGlossary = (
  glossary: Glossary | null,
  selected: string,
): { kind: 'abbr'; entry: GlossaryAbbreviation } | { kind: 'term'; entry: GlossaryTerm } | null => {
  if (!glossary) return null;
  const text = selected
    .replace(/[«»"“”().,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || text.length > 80) return null;
  const abbr = glossary.abbreviations.find((a) => a.abbr === text);
  if (abbr) return { kind: 'abbr', entry: abbr };
  const folded = fold(text);
  const term = glossary.terms.find((t) => fold(t.term) === folded);
  return term ? { kind: 'term', entry: term } : null;
};
