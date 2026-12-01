import { AlertTriangle, BookOpen, CheckCircle2, Info, Lightbulb, ListChecks, Puzzle, Brain } from 'lucide-react';
import HighlightableText, { type TextHighlight } from './HighlightableText';
import { useAppLocale } from '../lib/locale';
import { parseExplanationSections, explanationSectionTitle, type EditorialTone, type ExplanationSection } from '../lib/editorialExplanation';

type EditorialExplanationProps = {
  text: string | null | undefined;
  highlights?: TextHighlight[];
  onAddHighlight?: (highlight: Omit<TextHighlight, 'id'>) => void;
  onRemoveHighlight?: (id: string) => void;
  readOnly?: boolean;
  emptyLabel?: string;
  maxSelectionChars?: number;
};

const SECTION_META: Record<
  EditorialTone,
  {
    icon: typeof Info;
    labelClass: string;
    boxClass: string;
  }
> = {
  basis: {
    icon: BookOpen,
    labelClass: 'text-slate-600',
    boxClass: 'border-slate-200 bg-white',
  },
  answer: {
    icon: CheckCircle2,
    labelClass: 'text-emerald-700',
    boxClass: 'border-emerald-200 bg-emerald-50/70',
  },
  exam: {
    icon: AlertTriangle,
    labelClass: 'text-amber-700',
    boxClass: 'border-amber-200 bg-amber-50/80',
  },
  nuance: {
    icon: Lightbulb,
    labelClass: 'text-indigo-700',
    boxClass: 'border-indigo-200 bg-indigo-50/70',
  },
  distractors: { icon: ListChecks, labelClass: 'text-slate-700', boxClass: 'border-slate-200 bg-white' },
  example: { icon: Puzzle, labelClass: 'text-indigo-700', boxClass: 'border-indigo-100 bg-indigo-50/40' },
  memory: { icon: Brain, labelClass: 'text-indigo-700', boxClass: 'border-indigo-100 bg-white' },
  note: {
    icon: Info,
    labelClass: 'text-slate-600',
    boxClass: 'border-slate-200 bg-white',
  },
};

const getSectionHighlights = (section: ExplanationSection, highlights: TextHighlight[]) =>
  highlights.flatMap((highlight) => {
    const start = Math.max(highlight.startIndex, section.startIndex);
    const end = Math.min(highlight.endIndex, section.endIndex);
    if (end <= start) return [];
    return [
      {
        ...highlight,
        startIndex: start - section.startIndex,
        endIndex: end - section.startIndex,
      },
    ];
  });

export default function EditorialExplanation({
  text,
  highlights = [],
  onAddHighlight,
  onRemoveHighlight,
  readOnly = true,
  emptyLabel,
  maxSelectionChars = 160,
}: EditorialExplanationProps) {
  const locale = useAppLocale();
  const resolvedEmptyLabel =
    emptyLabel ?? (locale === 'eu' ? 'Ez dago azalpenik eskuragarri.' : 'Sin explicación disponible.');
  const source = String(text ?? '').trim();
  if (!source) {
    return <div className="text-sm font-bold text-slate-500">{resolvedEmptyLabel}</div>;
  }

  const sections = parseExplanationSections(source, locale);

  return (
    <div className="space-y-3">
      {sections.map((section, index) => {
        const meta = SECTION_META[section.tone];
        const Icon = meta.icon;
        return (
          <section
            key={`${section.tone}-${section.startIndex}-${index}`}
            data-section-kind={section.kind}
            className={`rounded-xl border px-3.5 py-3 ${meta.boxClass}`}
          >
            <div className={`mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.22em] ${meta.labelClass}`}>
              <Icon size={15} aria-hidden="true" />
              {explanationSectionTitle(section.kind, locale)}
            </div>
            <div className="break-words text-[15px] font-normal leading-relaxed text-slate-700">
              <HighlightableText
                text={section.text}
                highlights={getSectionHighlights(section, highlights)}
                onAddHighlight={(highlight) =>
                  onAddHighlight?.({
                    ...highlight,
                    startIndex: highlight.startIndex + section.startIndex,
                    endIndex: highlight.endIndex + section.startIndex,
                  })
                }
                onRemoveHighlight={(id) => onRemoveHighlight?.(id)}
                readOnly={readOnly}
                maxSelectionChars={maxSelectionChars}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
