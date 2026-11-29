import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { glossaryMatches, type Glossary } from './glossary';

interface Props {
  glossary: Glossary | null;
  loading: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  /** Enlace «En el manual» de un término. */
  onOpenLink: (href: string) => void;
}

/** Negrita y cursiva del Markdown sencillo de las definiciones, sin HTML. */
const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={index}>{part.slice(2, -2)}</b>;
    if (/^\*[^*]+\*$/.test(part)) return <i key={index}>{part.slice(1, -1)}</i>;
    return <Fragment key={index}>{part.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')}</Fragment>;
  });

/** Abreviaturas y términos del tema, con buscador y secciones plegables. */
export default function GlossaryPanel({ glossary, loading, query, onQueryChange, onOpenLink }: Props) {
  const [closed, setClosed] = useState<Set<'abbr' | 'terms'>>(new Set());
  const toggle = (key: 'abbr' | 'terms') =>
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const q = query.trim();
  const abbreviations = useMemo(
    () =>
      (glossary?.abbreviations ?? [])
        .filter((a) => !q || glossaryMatches(`${a.abbr} ${a.meaning}`, q))
        .sort((a, b) => a.abbr.localeCompare(b.abbr, 'es', { sensitivity: 'base' })),
    [glossary, q],
  );
  const terms = useMemo(
    () =>
      (glossary?.terms ?? [])
        .filter((t) => !q || glossaryMatches(`${t.term} ${t.definition} ${t.basis ?? ''}`, q))
        .sort((a, b) => a.term.localeCompare(b.term, 'es', { sensitivity: 'base' })),
    [glossary, q],
  );

  if (loading) return <p className="text-sm text-[color:var(--sr-muted)]">Cargando el glosario…</p>;
  if (!glossary || (glossary.abbreviations.length === 0 && glossary.terms.length === 0))
    return <p className="text-sm text-[color:var(--sr-muted)]">Este tema todavía no tiene glosario.</p>;

  const header = (key: 'abbr' | 'terms', label: string, count: number) => (
    <button
      type="button"
      onClick={() => toggle(key)}
      aria-expanded={!closed.has(key) || Boolean(q)}
      className="flex w-full items-center gap-2 py-1 text-left text-xs font-black uppercase tracking-wide text-[color:var(--sr-muted)]"
    >
      <ChevronRight
        size={14}
        className={`shrink-0 transition-transform ${!closed.has(key) || q ? 'rotate-90' : ''}`}
        aria-hidden="true"
      />
      <span className="flex-1">{label}</span>
      <span>{count}</span>
    </button>
  );

  return (
    <div className="space-y-4">
      <input
        type="search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Buscar una sigla o un término"
        aria-label="Buscar en el glosario"
        className="w-full rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] px-3 py-2.5 text-base text-[color:var(--sr-text)] outline-none focus:border-[color:var(--sr-accent)] sm:text-sm"
      />
      <p className="text-[12px] leading-snug text-[color:var(--sr-muted)]">
        Consejo: selecciona una sigla o un término en el texto y verás su significado al momento.
      </p>

      {glossary.abbreviations.length ? (
        <section>
          {header('abbr', 'Abreviaturas', abbreviations.length)}
          {!closed.has('abbr') || q ? (
            <dl className="mt-1 divide-y divide-[color:var(--sr-border)] text-[13.5px]">
              {abbreviations.map((a) => (
                <div key={a.abbr} className="grid grid-cols-[minmax(3.5rem,auto)_1fr] gap-x-3 py-1.5">
                  <dt className="font-black text-[color:var(--sr-text)]">{a.abbr}</dt>
                  <dd className="text-[color:var(--sr-muted)]">{inline(a.meaning)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>
      ) : null}

      {glossary.terms.length ? (
        <section>
          {header('terms', 'Términos', terms.length)}
          {!closed.has('terms') || q ? (
            <ul className="mt-1 space-y-2">
              {terms.map((t) => (
                <li key={t.term}>
                  <details className="group rounded-xl border border-[color:var(--sr-border)]" open={Boolean(q)}>
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[13.5px] font-bold text-[color:var(--sr-text)] [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        size={13}
                        className="shrink-0 transition-transform group-open:rotate-90"
                        aria-hidden="true"
                      />
                      {t.term}
                    </summary>
                    <div className="space-y-1.5 px-3 pb-3 text-[13.5px] leading-relaxed text-[color:var(--sr-text)]">
                      {t.definition.split(/\n\s*\n/).map((paragraph, index) => (
                        <p key={index}>{inline(paragraph)}</p>
                      ))}
                      {t.basis ? (
                        <p className="text-[12.5px] text-[color:var(--sr-muted)]">
                          <b>Base:</b> {inline(t.basis)}
                        </p>
                      ) : null}
                      {t.links.length ? (
                        <p className="flex flex-wrap gap-x-3 text-[12.5px]">
                          {t.links.map((link) => (
                            <button
                              key={link.href}
                              type="button"
                              onClick={() => onOpenLink(link.href)}
                              className="font-bold text-[color:var(--sr-accent)]"
                            >
                              Ver en el manual: {link.label}
                            </button>
                          ))}
                        </p>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {q && abbreviations.length === 0 && terms.length === 0 ? (
        <p className="text-sm text-[color:var(--sr-muted)]">Nada coincide con «{q}».</p>
      ) : null}
    </div>
  );
}
