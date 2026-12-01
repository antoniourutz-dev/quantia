import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Library, StickyNote } from 'lucide-react';
import { listAllStudyAnnotations, listStudyTopics } from './studyTopicsApi';
import { openStudyRoute } from './route';
import {
  MARK_CATEGORIES,
  MARK_CATEGORY,
  groupBySection,
  loadMarkFilter,
  markKey,
  matchesMarkFilter,
  saveMarkFilter,
  type MarkFilterKey,
} from './marks';
import {
  DOCUMENT_KIND_LABEL,
  DOCUMENT_KIND_ORDER,
  type StudyAnnotation,
  type StudyDocumentKind,
  type StudyTopicSummary,
} from './types';

interface Props {
  curriculum: string;
  /** Cambia la vista de la plataforma al Temario. */
  onOpenTemario: () => void;
}

type Item = StudyAnnotation & { docKind: StudyDocumentKind };

/** Orden de lectura aproximado: número del bloque donde empieza la marca. */
const blockNumber = (a: StudyAnnotation) => {
  const n = Number((a.spans[0]?.b ?? a.anchorBlock ?? '').replace(/^b/, ''));
  return Number.isFinite(n) && n > 0 ? n : Number.MAX_SAFE_INTEGER;
};

/**
 * «Mis marcas» del temario entero: subrayados y notas por tema, documento y apartado, todo
 * plegable, con filtro por significado del color y salto directo al texto.
 */
export default function StudyTopicNotes({ curriculum, onOpenTemario }: Props) {
  const [topics, setTopics] = useState<StudyTopicSummary[] | null>(null);
  const [annotations, setAnnotations] = useState<StudyAnnotation[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilterState] = useState<Set<MarkFilterKey>>(() => loadMarkFilter());
  // Temas desplegados (por defecto, plegados) y documentos/apartados plegados dentro.
  const [openTopics, setOpenTopics] = useState<Set<string>>(new Set());
  const [closed, setClosed] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    Promise.all([listStudyTopics(curriculum), listAllStudyAnnotations()])
      .then(([t, a]) => {
        if (cancelled) return;
        setTopics(t);
        setAnnotations(a);
      })
      .catch(() => {
        if (!cancelled) {
          setTopics([]);
          setAnnotations([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [curriculum]);

  const setFilter = (next: Set<MarkFilterKey>) => {
    setFilterState(next);
    saveMarkFilter(next);
  };
  const toggleFilter = (key: MarkFilterKey) => {
    const next = new Set(filter);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setFilter(next);
  };
  const toggleIn = (setter: typeof setClosed, key: string) =>
    setter((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Todas las marcas del temario (sin marcadores), con el documento de cada una.
  const all = useMemo(() => {
    if (!topics || !annotations) return [] as Array<{ topic: StudyTopicSummary; item: Item }>;
    const docIndex = new Map<string, { topic: StudyTopicSummary; kind: StudyDocumentKind }>();
    topics.forEach((topic) => topic.documents.forEach((doc) => docIndex.set(doc.id, { topic, kind: doc.kind })));
    return annotations
      .filter((a) => a.kind !== 'bookmark' && docIndex.has(a.documentId))
      .map((a) => {
        const where = docIndex.get(a.documentId)!;
        return { topic: where.topic, item: { ...a, docKind: where.kind } };
      });
  }, [topics, annotations]);

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!topics) return [];
    const visible = all.filter(
      ({ item }) =>
        matchesMarkFilter(item, filter) &&
        (!q || `${item.quote ?? ''} ${item.note ?? ''} ${item.sectionTitle ?? ''}`.toLowerCase().includes(q)),
    );
    return topics
      .map((topic) => {
        const items = visible.filter((v) => v.topic.id === topic.id).map((v) => v.item);
        const docs = DOCUMENT_KIND_ORDER.map((kind) => {
          const docItems = items
            .filter((i) => i.docKind === kind)
            .sort((a, b) => blockNumber(a) - blockNumber(b) || a.createdAt.localeCompare(b.createdAt));
          return {
            kind,
            total: docItems.length,
            sections: groupBySection(docItems),
          };
        }).filter((d) => d.total > 0);
        return { topic, total: items.length, docs };
      })
      .filter((g) => g.total > 0);
  }, [topics, all, filter, q]);

  if (!topics || !annotations) return null;
  const total = all.length;
  const shown = groups.reduce((sum, g) => sum + g.total, 0);
  const searching = Boolean(q);

  const go = (topic: StudyTopicSummary, item: Item) => {
    onOpenTemario();
    openStudyRoute({
      topicNumber: topic.topicNumber,
      kind: item.docKind,
      anchor: null,
      annotationId: item.id,
    });
  };
  const goSection = (topic: StudyTopicSummary, kind: StudyDocumentKind, anchor: string) => {
    onOpenTemario();
    openStudyRoute({
      topicNumber: topic.topicNumber,
      kind,
      anchor,
      annotationId: null,
    });
  };

  const chips = [
    ...MARK_CATEGORIES.map((c) => ({
      key: c.color as MarkFilterKey,
      label: c.label,
      swatch: c.swatch,
      hint: c.hint,
    })),
    {
      key: 'note' as MarkFilterKey,
      label: 'Notas',
      swatch: '',
      hint: 'Notas sueltas en un apartado',
    },
  ]
    .map((chip) => ({
      ...chip,
      count: all.filter(({ item }) => markKey(item) === chip.key).length,
    }))
    .filter((chip) => chip.count > 0 || filter.has(chip.key));

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-slate-900">
            <Library size={18} className="text-indigo-600" aria-hidden="true" /> Mis marcas del temario
          </h2>
          <p className="text-sm text-slate-500">
            {total
              ? `${total} subrayados y notas en ${new Set(all.map((a) => a.topic.id)).size} temas, por apartado. Toca una marca para abrir el tema justo ahí.`
              : 'Cuando subrayes o anotes en el temario, lo verás aquí agrupado por tema y apartado.'}
          </p>
        </div>
        {total > 5 ? (
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en mis marcas"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base sm:w-64 sm:text-sm"
          />
        ) : null}
      </div>

      {total > 0 ? (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar marcas por significado">
            <button
              type="button"
              onClick={() => setFilter(new Set())}
              aria-pressed={filter.size === 0}
              className={`rounded-full border px-2.5 py-1 text-xs font-bold ${
                filter.size === 0 ? 'border-indigo-500 text-indigo-700' : 'border-slate-200 text-slate-500'
              }`}
            >
              Todas · {total}
            </button>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => toggleFilter(chip.key)}
                aria-pressed={filter.has(chip.key)}
                title={chip.hint}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                  filter.has(chip.key)
                    ? 'border-indigo-500 bg-indigo-50 text-slate-900'
                    : 'border-slate-200 text-slate-500'
                }`}
              >
                {chip.swatch ? (
                  <span className={`h-2.5 w-2.5 rounded-full ${chip.swatch}`} aria-hidden="true" />
                ) : (
                  <StickyNote size={12} aria-hidden="true" />
                )}
                {chip.label} · {chip.count}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1 text-xs font-bold text-slate-500">
            <span>
              {shown === total ? `${groups.length} temas` : `${shown} de ${total} marcas en ${groups.length} temas`}
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => {
                setOpenTopics(new Set(groups.map((g) => g.topic.id)));
                setClosed(new Set());
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100"
            >
              <ChevronsUpDown size={14} aria-hidden="true" /> Desplegar todo
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenTopics(new Set());
                setClosed(new Set());
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100"
            >
              <ChevronsDownUp size={14} aria-hidden="true" /> Plegar todo
            </button>
          </div>
        </>
      ) : null}

      {shown > 0 ? (
        <div className="mt-3 space-y-2">
          {groups.map(({ topic, total: topicTotal, docs }) => {
            const topicOpen = searching || openTopics.has(topic.id);
            return (
              <div key={topic.id} className="rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => toggleIn(setOpenTopics, topic.id)}
                  aria-expanded={topicOpen}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
                >
                  <ChevronRight
                    size={16}
                    className={`shrink-0 text-slate-400 transition-transform ${topicOpen ? 'rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="text-slate-900">Tema {topic.topicNumber}.</b>{' '}
                    <span className="font-semibold text-slate-600">{topic.title}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                    {MARK_CATEGORIES.filter((c) =>
                      docs.some((d) =>
                        d.sections.some((s) =>
                          s.items.some((i) => i.kind !== 'note' && (i.color ?? 'yellow') === c.color),
                        ),
                      ),
                    ).map((c) => (
                      <span key={c.color} className={`h-2 w-2 rounded-full ${c.swatch}`} />
                    ))}
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-600">
                    {topicTotal}
                  </span>
                </button>
                {topicOpen ? (
                  <div className="space-y-2 px-3 pb-3">
                    {docs.map((doc) => {
                      const docKey = `${topic.id}|${doc.kind}`;
                      const docOpen = searching || !closed.has(docKey);
                      return (
                        <div key={doc.kind}>
                          <button
                            type="button"
                            onClick={() => toggleIn(setClosed, docKey)}
                            aria-expanded={docOpen}
                            className="flex w-full items-center gap-1.5 py-1 text-left text-[11px] font-black uppercase tracking-wide text-slate-500"
                          >
                            <ChevronRight
                              size={13}
                              className={`shrink-0 transition-transform ${docOpen ? 'rotate-90' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="flex-1">{DOCUMENT_KIND_LABEL[doc.kind]}</span>
                            <span>{doc.total}</span>
                          </button>
                          {docOpen ? (
                            <div className="space-y-1.5 pl-3">
                              {doc.sections.map((section) => {
                                const key = `${docKey}|${section.anchor}`;
                                const open = searching || !closed.has(key);
                                return (
                                  <div key={key}>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => toggleIn(setClosed, key)}
                                        aria-expanded={open}
                                        className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1 py-1 text-left text-[13px] font-bold text-slate-800 hover:bg-slate-50"
                                      >
                                        <ChevronRight
                                          size={13}
                                          className={`shrink-0 text-slate-500 transition-transform ${open ? 'rotate-90' : ''}`}
                                          aria-hidden="true"
                                        />
                                        <span className="line-clamp-2 min-w-0 flex-1" title={section.title}>
                                          {section.title}
                                        </span>
                                        <span className="shrink-0 text-[11px] text-slate-500">
                                          {section.items.length}
                                        </span>
                                      </button>
                                      {section.anchor ? (
                                        <button
                                          type="button"
                                          onClick={() => goSection(topic, doc.kind, section.anchor)}
                                          className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50"
                                        >
                                          Ir al apartado
                                        </button>
                                      ) : null}
                                    </div>
                                    {open ? (
                                      <ul className="mt-1 grid gap-1.5 pl-5 md:grid-cols-2">
                                        {section.items.map((item) => (
                                          <li key={item.id}>
                                            <button
                                              type="button"
                                              onClick={() => go(topic, item)}
                                              className="flex w-full items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-left hover:border-indigo-300 hover:bg-indigo-50/40"
                                            >
                                              {item.kind === 'note' ? (
                                                <StickyNote
                                                  size={14}
                                                  className="mt-0.5 shrink-0 text-indigo-600"
                                                  aria-hidden="true"
                                                />
                                              ) : (
                                                <span
                                                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${MARK_CATEGORY[item.color ?? 'yellow'].swatch}`}
                                                  aria-hidden="true"
                                                />
                                              )}
                                              <span className="min-w-0 flex-1">
                                                <span className="block text-[10.5px] font-black uppercase tracking-wide text-slate-500">
                                                  {item.kind === 'note'
                                                    ? 'Nota'
                                                    : MARK_CATEGORY[item.color ?? 'yellow'].label}
                                                </span>
                                                {item.quote && item.kind !== 'note' ? (
                                                  <span className="line-clamp-3 text-[13px] leading-snug text-slate-800">
                                                    «{item.quote}»
                                                  </span>
                                                ) : null}
                                                {item.note ? (
                                                  <span className="mt-1 block whitespace-pre-wrap text-[13px] text-slate-500">
                                                    {item.note}
                                                  </span>
                                                ) : null}
                                              </span>
                                              <ChevronRight
                                                size={16}
                                                className="mt-1 shrink-0 text-slate-300"
                                                aria-hidden="true"
                                              />
                                            </button>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : total > 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          {q ? `Nada coincide con «${query}».` : 'No hay marcas de ese tipo.'}
        </p>
      ) : null}
    </section>
  );
}
