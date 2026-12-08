import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { BookOpen, Lightbulb, Briefcase, Calculator, Workflow, ExternalLink } from 'lucide-react';
import type { OptionKey, Question } from '../types';
import { useAppLocale } from '../lib/locale';
import {
  canLoadEnrichedExplanation,
  explanationRequestKey,
  type PublishedQuestionExplanation,
} from '../lib/publishedQuestionExplanation';
import { loadPublishedQuestionExplanation } from '../lib/publishedQuestionExplanationApi';
import EditorialExplanation from './EditorialExplanation';

type Props = Omit<ComponentProps<typeof EditorialExplanation>, 'text'> & {
  question: Question;
  curriculum: string | null;
  presentationOrder?: readonly OptionKey[];
  historicalOrder?: boolean;
};

function Detail({ title, icon: Icon, children }: {
  title: string;
  icon: typeof BookOpen;
  children: ReactNode;
}) {
  return (
    <details className="rounded-xl border border-slate-200 bg-white">
      <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 px-3 py-2 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
        <Icon size={16} aria-hidden="true" className="shrink-0 text-indigo-600" />
        <span>{title}</span>
      </summary>
      <div className="space-y-2 break-words px-3 pb-3 text-sm leading-relaxed text-slate-700">
        {children}
      </div>
    </details>
  );
}

function OriginalExplanation({ question, presentationOrder, ...originalProps }: Omit<Props, 'curriculum'>) {
  const eu = useAppLocale() === 'eu';
  const moved = presentationOrder !== undefined && presentationOrder.length === question.options.length &&
    new Set(presentationOrder).size === question.options.length && question.options.every(o=>presentationOrder.includes(o.id)) &&
    presentationOrder.some((id,index) => id !== question.options[index]?.id);
  return (
    <div className="space-y-2">
      {moved && (
        <aside className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950">
          <p>{eu ? 'Jatorrizko azalpenak aukeren jatorrizko letrei egin diezaieke erreferentzia.' :
            'La explicación original puede utilizar las letras anteriores al reordenamiento.'}</p>
          <p className="mt-1 font-medium">
            {eu ? 'Jatorrizkoa → pantailan: ' : 'Letra original → letra en pantalla: '}
            {question.options.map(option => {
              const displayed = presentationOrder!.indexOf(option.id);
              return option.id.toUpperCase() + ' → ' + String.fromCharCode(65 + displayed);
            }).join(' · ')}
          </p>
        </aside>
      )}
      <EditorialExplanation text={question.explanation} {...originalProps} />
    </div>
  );
}

function EnrichedQuestionExplanation({ question, curriculum, ...originalProps }: Props) {
  const locale = useAppLocale();
  const eu = locale === 'eu';
  const [published, setPublished] = useState<PublishedQuestionExplanation | null>(null);
  // Parent remounts this subtree when the canonical request key changes.
  const request = useRef({ question, curriculum });

  useEffect(() => {
    const controller = new AbortController();
    const snapshot = request.current;
    void loadPublishedQuestionExplanation(snapshot.question, snapshot.curriculum, controller.signal)
      .then(result => { if (!controller.signal.aborted) setPublished(result); })
      .catch(() => { /* Keep original explanation on failures. */ });
    return () => controller.abort();
  }, []);

  if (!published) return <OriginalExplanation question={question} {...originalProps} />;

  return (
    <div className="space-y-3" data-explanation-kind="enriched">
      <section className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <BookOpen size={16} aria-hidden="true" />
          {eu ? 'Erantzunaren justifikazioa' : 'Justificación de la respuesta'}
        </h3>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">
          {published.explanation}
        </p>
      </section>
      {published.clarification && (
        <Detail icon={Lightbulb} title={eu ? 'Kontzeptua ulertu' : 'Aclaración conceptual'}>
          <p className="whitespace-pre-wrap">{published.clarification}</p>
        </Detail>
      )}
      {published.example && (
        <Detail icon={Briefcase} title={eu ? 'Praktikan' : 'En la práctica'}>
          <p className="whitespace-pre-wrap">{published.example}</p>
          <p className="text-xs text-slate-500">
            {eu ? 'Adibide didaktiko hipotetikoa.' : 'Ejemplo didáctico hipotético.'}
          </p>
        </Detail>
      )}
      {published.steps.length > 0 && (
        <Detail icon={Workflow} title={eu ? 'Ikusizko eskema' : 'Esquema visual'}>
          {/* Some legacy sequences encode comparisons rather than temporal steps.
              Use separate nodes without implying a causal or temporal arrow. */}
          <ul className="space-y-1.5">
            {published.steps.map((step, index) => (
              <li key={index} className="flex gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                <span className="min-w-0 break-words">{step}</span>
              </li>
            ))}
          </ul>
        </Detail>
      )}
      {published.calculation && (
        <Detail icon={Calculator} title={eu ? 'Kalkulua' : 'Cálculo desarrollado'}>
          <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-medium tabular-nums">
            {published.calculation}
          </p>
        </Detail>
      )}
      {(published.sourceReference || published.sourceUrls.length > 0) && (
        <Detail icon={BookOpen} title={eu ? 'Iturriak' : 'Fundamento y fuentes'}>
          {published.sourceReference && <p>{published.sourceReference}</p>}
          {published.sourceUrls.map((url, index) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer"
              className="flex min-h-[44px] items-center gap-2 break-all text-indigo-700 underline underline-offset-2">
              <ExternalLink size={14} aria-hidden="true" className="shrink-0" />
              {eu ? 'Iturria' : 'Consultar fuente'} {index + 1} · {new URL(url).hostname}
            </a>
          ))}
        </Detail>
      )}
      <Detail icon={BookOpen} title={eu ? 'Jatorrizko azalpena eta markak' : 'Explicación original y subrayados'}>
        <p className="text-xs text-slate-500">
          {eu ? 'Jatorrizko aukeren hurrenkera erabiltzen du.' : 'La explicación original puede referirse al orden original de las opciones.'}
        </p>
        {/* Original text and highlight offsets are never rewritten. */}
        <OriginalExplanation question={question} {...originalProps} />
      </Detail>
    </div>
  );
}

export default function QuestionExplanation(props: Props) {
  const { question, curriculum, ...originalProps } = props;
  const eu = useAppLocale() === 'eu';
  return (
    <div className="space-y-2">
      {props.historicalOrder && (
        <p role="note" className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600">
          {eu ? 'Saio historikoa: aukeren hurrenkera ezin da beti egiaztatu.' :
            'Sesión histórica o fuente modificada: no se puede garantizar el orden exacto que viste originalmente.'}
        </p>
      )}
      {!canLoadEnrichedExplanation(question, curriculum)
        ? <OriginalExplanation question={question} {...originalProps} />
        : <EnrichedQuestionExplanation key={explanationRequestKey(question, curriculum)} {...props} />}
    </div>
  );
}
