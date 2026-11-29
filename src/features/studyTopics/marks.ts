import type { AnnotationColor } from './types';

/**
 * Cada color de subrayado tiene un significado fijo, igual en todo el temario, para que el
 * alumno pueda filtrar y repasar solo una clase de marca (por ejemplo, solo «Lo fallo»).
 * El valor guardado (`pink`, `orange`…) no cambia; lo que cambia es cómo se llama y se pinta.
 */
export interface MarkCategory {
  color: AnnotationColor;
  label: string;
  short: string;
  hint: string;
  /** Muestra de color para botones y puntos. */
  swatch: string;
}

export const MARK_CATEGORIES: MarkCategory[] = [
  {
    color: 'yellow',
    label: 'Clave',
    short: 'Clave',
    hint: 'Lo esencial del apartado',
    swatch: 'bg-yellow-300',
  },
  {
    color: 'pink',
    label: 'Lo fallo',
    short: 'Lo fallo',
    hint: 'Lo que fallas o confundes',
    swatch: 'bg-red-400',
  },
  {
    color: 'blue',
    label: 'Plazos y cifras',
    short: 'Plazos',
    hint: 'Plazos, cifras, mayorías y fechas',
    swatch: 'bg-blue-300',
  },
  {
    color: 'green',
    label: 'Normas y artículos',
    short: 'Normas',
    hint: 'Qué norma y qué artículo',
    swatch: 'bg-green-300',
  },
  {
    color: 'orange',
    label: 'Ideas y conceptos',
    short: 'Ideas',
    hint: 'Definiciones, ideas y relaciones',
    swatch: 'bg-orange-300',
  },
  {
    color: 'purple',
    label: 'Otros',
    short: 'Otros',
    hint: 'Cualquier otra cosa',
    swatch: 'bg-violet-300',
  },
];

export const MARK_CATEGORY: Record<AnnotationColor, MarkCategory> = Object.fromEntries(
  MARK_CATEGORIES.map((category) => [category.color, category]),
) as Record<AnnotationColor, MarkCategory>;

/** Filtro de marcas: colores elegidos y, aparte, las notas sueltas. Vacío = todo. */
export type MarkFilterKey = AnnotationColor | 'note';

export const markKey = (annotation: { kind: string; color: AnnotationColor | null }): MarkFilterKey =>
  annotation.kind === 'note' ? 'note' : (annotation.color ?? 'yellow');

export const matchesMarkFilter = (
  annotation: { kind: string; color: AnnotationColor | null },
  filter: ReadonlySet<MarkFilterKey>,
) => filter.size === 0 || filter.has(markKey(annotation));

const FILTER_KEY = 'quantia.study.markFilter';
const VALID = new Set<string>([...MARK_CATEGORIES.map((c) => c.color), 'note']);

export const loadMarkFilter = (): Set<MarkFilterKey> => {
  try {
    const raw = JSON.parse(window.localStorage.getItem(FILTER_KEY) ?? '[]');
    return new Set((Array.isArray(raw) ? raw : []).filter((v): v is MarkFilterKey => VALID.has(v)));
  } catch {
    return new Set();
  }
};

export const saveMarkFilter = (filter: ReadonlySet<MarkFilterKey>) => {
  try {
    window.localStorage.setItem(FILTER_KEY, JSON.stringify([...filter]));
  } catch {
    /* sin almacenamiento: el filtro dura solo esta sesión */
  }
};

export interface SectionGroup<T> {
  /** Ancla del apartado, o '' si la marca no tiene apartado. */
  anchor: string;
  title: string;
  items: T[];
}

/**
 * Agrupa marcas por apartado conservando el orden de lectura: los apartados salen en el orden
 * del índice (`order`), y los que ya no existen en la versión actual, al final.
 */
export const groupBySection = <T extends { sectionAnchor: string | null; sectionTitle: string | null }>(
  items: T[],
  order: string[] = [],
  fallbackTitle = 'Sin apartado',
): SectionGroup<T>[] => {
  const groups = new Map<string, SectionGroup<T>>();
  for (const item of items) {
    const anchor = item.sectionAnchor ?? '';
    const group = groups.get(anchor) ?? {
      anchor,
      title: item.sectionTitle?.trim() || fallbackTitle,
      items: [],
    };
    group.items.push(item);
    groups.set(anchor, group);
  }
  const rank = new Map(order.map((anchor, index) => [anchor, index]));
  if (order.length === 0) return [...groups.values()].sort((a, b) => compareSectionTitles(a, b));
  return [...groups.values()].sort((a, b) => {
    const ra = a.anchor ? (rank.get(a.anchor) ?? Number.MAX_SAFE_INTEGER - 1) : Number.MAX_SAFE_INTEGER;
    const rb = b.anchor ? (rank.get(b.anchor) ?? Number.MAX_SAFE_INTEGER - 1) : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
};

const sectionNumber = (title: string) =>
  (title.match(/^(\d+(?:\.\d+)*)/)?.[1] ?? '').split('.').filter(Boolean).map(Number);

/** Orden de lectura cuando no hay índice: por la numeración del apartado («2.10» va tras «2.9»). */
const compareSectionTitles = (a: { anchor: string; title: string }, b: { anchor: string; title: string }) => {
  if (!a.anchor || !b.anchor) return (a.anchor ? 0 : 1) - (b.anchor ? 0 : 1);
  const na = sectionNumber(a.title);
  const nb = sectionNumber(b.title);
  if (na.length === 0 || nb.length === 0) return (na.length ? 0 : 1) - (nb.length ? 0 : 1);
  for (let i = 0; i < Math.max(na.length, nb.length); i += 1) {
    const diff = (na[i] ?? -1) - (nb[i] ?? -1);
    if (diff) return diff;
  }
  return 0;
};

/** Título de apartado sin numeración interna sobrante: «3.1. Concepto» se deja tal cual. */
export const cleanSectionTitle = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 600);
