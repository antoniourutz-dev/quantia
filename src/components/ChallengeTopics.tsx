import { useEffect, useState } from 'react';
import { BookOpen, Info, Zap } from 'lucide-react';
import C1TopicPractice from './C1TopicPractice';
import TopicQuestionBattery from './TopicQuestionBattery';
import { orderTopicQuestions } from '../lib/challenge';
import type { Question, SyllabusType, TopicPracticeContext } from '../types';
import { isSingleScopeCurriculum, isLawSelectionCurriculum } from '../lib/locale';
import { getCurriculumCategoryGroupLabel, getQuestionBankSnapshot } from '../lib/quantiaApi';
import { getChallengeTopicEnergy, summarizeTopicEnergy, type QuestionEnergy } from '../lib/challengeTopicEnergy';

type Props = {
  curriculum: string;
  userId: string | null;
  syncing: boolean;
  isBasque: boolean;
  randomize: boolean;
  onRandomizeChange: (value: boolean) => void;
  onStart: (questions: Question[], title: string, topic: TopicPracticeContext) => void;
};
type Topic = { scope: SyllabusType; label: string; questions: Question[] };
const topicKey = (topic: Topic) => `${topic.scope}:${topic.label}`;

// Scope colors identify the syllabus, not the student's mastery.
const scopeStyles = {
  common: {
    selected: 'border-teal-600 bg-teal-50 text-teal-950 shadow-sm',
    idle: 'border-teal-200 bg-teal-50/30 text-teal-900 hover:bg-teal-50',
    dot: 'bg-teal-600',
    focus: 'focus-visible:outline-teal-600',
    info: 'border-teal-200 text-teal-700 hover:bg-teal-50',
  },
  specific: {
    selected: 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-sm',
    idle: 'border-indigo-200 bg-indigo-50/30 text-indigo-900 hover:bg-indigo-50',
    dot: 'bg-indigo-600',
    focus: 'focus-visible:outline-indigo-600',
    info: 'border-indigo-200 text-indigo-700 hover:bg-indigo-50',
  },
} as const;

export default function ChallengeTopics(props: Props) {
  if (['gv-adm-c1-2026', 'gv-administrativo-c1-2026'].includes(props.curriculum.toLowerCase().replace(/_/g, '-'))) {
    return <C1TopicPractice userId={props.userId} randomize={props.randomize} onRandomizeChange={props.onRandomizeChange} onStart={props.onStart} />;
  }
  return <StandardChallengeTopics {...props} />;
}

function StandardChallengeTopics({ curriculum, userId, syncing, isBasque, randomize, onRandomizeChange, onStart }: Props) {
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [bankError, setBankError] = useState(false);
  const [partialError, setPartialError] = useState(false);
  const [selectedScope, setSelectedScope] = useState<SyllabusType>('specific');
  const [energy, setEnergy] = useState<Map<string, QuestionEnergy> | null>(null);
  const [energyError, setEnergyError] = useState(false);
  const [openTopic, setOpenTopic] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setTopics(null);
    setBankError(false);
    setPartialError(false);
    setEnergy(null);
    setEnergyError(false);
    setOpenTopic(null);
    const scopes: SyllabusType[] = isSingleScopeCurriculum(curriculum) || isLawSelectionCurriculum(curriculum)
      ? ['specific']
      : ['common', 'specific'];
    void Promise.allSettled(scopes.map(async (scope) => {
      const questions = await getQuestionBankSnapshot({ curriculum, questionScope: scope, maxQuestions: 5000 });
      const groups = new Map<string, Question[]>();
      const seen = new Set<string>();
      for (const question of questions) {
        const label = getCurriculumCategoryGroupLabel(curriculum, question.category);
        if (!label || !/^Temas?\s+\d+/i.test(label) || seen.has(question.id)) continue;
        seen.add(question.id);
        const group = groups.get(label) ?? [];
        group.push(question);
        groups.set(label, group);
      }
      return Array.from(groups, ([label, questions]) => ({ scope, label, questions }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }));
    })).then((results) => {
      if (!active) return;
      const loaded = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
      const failures = results.filter(result => result.status === 'rejected').length;
      setBankError(failures > 0 && loaded.length === 0);
      setPartialError(failures > 0 && loaded.length > 0);
      setTopics(loaded);
    });
    return () => { active = false; };
  }, [curriculum]);

  useEffect(() => {
    if (!topics || !userId || syncing) return;
    const controller = new AbortController();
    const ids = topics.flatMap(({ questions }) => questions.filter(q => q.correctAnswer != null).map(q => q.id));
    void getChallengeTopicEnergy(ids, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setEnergy(rows);
        setEnergyError(false);
      },
      () => { if (!controller.signal.aborted) setEnergyError(true); },
    );
    return () => controller.abort();
  }, [syncing, topics, userId]);

  if (bankError) return <p role="alert" className="text-sm text-rose-700">{isBasque ? 'Ezin izan dira gaiak kargatu.' : 'No se han podido cargar los temas.'}</p>;
  if (!topics) return <p role="status" className="text-sm text-slate-600">{isBasque ? 'Gaiak kargatzen…' : 'Cargando temas…'}</p>;
  if (!topics.length) return <p className="text-sm text-slate-600">{isBasque ? 'Oposizio honek ez du gai ofizialik esleituta.' : 'Esta oposición aún no tiene preguntas agrupadas por temas oficiales.'}</p>;

  const scopeLabel = (scope: SyllabusType) => scope === 'common'
    ? (isBasque ? 'Gai-zerrenda orokorra' : 'Temario común')
    : (isBasque ? 'Gai-zerrenda espezifikoa' : 'Temario específico');
  const availableScopes = (['common', 'specific'] as const).filter(scope => topics.some(topic => topic.scope === scope));
  const activeScope = availableScopes.includes(selectedScope) ? selectedScope : availableScopes[0];
  const scopeTopics = topics.filter(topic => topic.scope === activeScope);
  const startTopic = (questions: Question[], topic: TopicPracticeContext, scope: SyllabusType) => {
    const prefix = scope === 'common' ? 'Temas · Común' : 'Temas';
    onStart(orderTopicQuestions(questions, topic.randomize), `${prefix} · ${topic.label}`, topic);
  };

  return (
    <section className="q-content-width space-y-3">
      <div>
        <h4 className="q-title flex items-center gap-2"><Zap size={18} className="text-indigo-600" aria-hidden="true" />{isBasque ? 'Gaien energia' : 'Energía por temas'}</h4>
        <p className="mt-1 text-xs text-slate-600">{isBasque ? 'Energia galdera bakoitzeko azken hiru erantzunek ematen dute. Sakatu gai bat proba osoa hasteko.' : 'La energía refleja tus aciertos en las últimas tres respuestas de cada pregunta. Toca un tema para hacer el test completo.'}</p>
      </div>
      <label className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-800">
        {isBasque ? 'Galderen ordena' : 'Orden de las preguntas'}
        <select value={randomize ? 'random' : 'sequence'} onChange={event => onRandomizeChange(event.target.value === 'random')}
          className="q-control px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
          <option value="sequence">{isBasque ? 'Ordenan' : 'En orden'}</option>
          <option value="random">{isBasque ? 'Ausaz' : 'Aleatorio'}</option>
        </select>
      </label>
      {energyError ? <p role="status" className="text-sm text-rose-700">{isBasque ? 'Ezin izan da energia kargatu.' : 'No se ha podido cargar la energía. Puedes hacer los tests igualmente.'}</p>
        : userId && (syncing || !energy) ? <p role="status" className="text-sm text-slate-600">{isBasque ? 'Energia eguneratzen…' : 'Actualizando energía…'}</p> : null}
      {partialError && <p role="alert" className="text-sm text-rose-700">{isBasque ? 'Ezin izan dira gai-zerrenda guztiak kargatu.' : 'No se ha podido cargar uno de los temarios. Puedes practicar los temas disponibles.'}</p>}
      {availableScopes.length > 1 && <div role="group" aria-label={isBasque ? 'Gai-zerrenda' : 'Temario'} className="grid grid-cols-2 gap-2">
        {availableScopes.map(scope => {
          const entries = topics.filter(topic => topic.scope === scope);
          const count = entries.reduce((sum, topic) => sum + topic.questions.length, 0);
          const styles = scopeStyles[scope];
          return <button key={scope} type="button" aria-pressed={activeScope === scope}
            onClick={() => { setSelectedScope(scope); setOpenTopic(null); }}
            className={`min-h-11 rounded-xl border-2 px-3 py-3 text-left text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 ${styles.focus} ${activeScope === scope ? styles.selected : styles.idle}`}>
            <span className="flex items-center gap-2"><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${styles.dot}`} />{scopeLabel(scope)}</span>
            <span className="block text-xs font-medium">{entries.length} {isBasque ? 'gai' : 'temas'} · {count} {isBasque ? 'galdera' : 'preguntas'}</span>
          </button>;
        })}
      </div>}
      <ul className="q-catalog-list" aria-label={isBasque?'Praktikatzeko gaiak':'Temas de práctica'}>
        {scopeTopics.map((entry, index) => {
          const { label, questions, scope } = entry;
          const styles = scopeStyles[scope];
          const key = topicKey(entry);
          const detailId = `topic-details-${scope}-${index}`;
          const topic = { label, questions, randomize };
          const progress = energy && !energyError ? summarizeTopicEnergy(questions, energy) : null;
          const rate = progress?.rate ?? null;
          const status = rate != null ? `${rate}%` : (energyError || !energy || syncing) ? '—' : isBasque ? 'Entrenatu gabe' : 'Sin entrenar';
          return (
            <li key={key} className="q-catalog-item">
              <div className="q-catalog-row">
                <div className="q-catalog-copy"><span className="q-catalog-icon"><BookOpen size={17} aria-hidden="true"/></span>
                  <div className="min-w-0"><h4 className="q-catalog-title">{label}</h4>
                    <p className="q-catalog-meta">{questions.length} {isBasque?'galdera':'preguntas'}{progress?' · '+progress.practiced+'/'+progress.gradable+(isBasque?' landuta':' practicadas'):''}</p>
                  </div>
                </div>
                <div className="q-catalog-progress">{rate!==null?<><div role="progressbar" aria-label={isBasque?label+': energia':label+': energía'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={rate} className="q-catalog-track"><span style={{width:rate+'%'}}/></div><span className="q-catalog-percent">{status} <span className="q-catalog-metric">{isBasque?'energia':'energía'}</span></span></>:<span className="q-catalog-meta">{status}</span>}</div>
                <button type="button" onClick={()=>startTopic(questions,topic,scope)} aria-label={label+' · '+(isBasque?'Proba osoa hasi':'Hacer test completo')} className="q-button q-button--secondary q-catalog-action px-3 text-xs">{isBasque?'Praktikatu':'Practicar'}</button>
                <button type="button" aria-expanded={openTopic===key} aria-controls={openTopic===key?detailId:undefined}
                  aria-label={isBasque?`${label}: galderen xehetasunak`:`${label}: detalle de las preguntas`}
                  onClick={()=>setOpenTopic(current=>current===key?null:key)} className={`q-button q-button--secondary inline-flex min-w-11 items-center justify-center ${styles.focus}`}><Info size={17} aria-hidden="true"/></button>
              </div>
              {openTopic === key && <div id={detailId} className="mt-2">
                <TopicQuestionBattery questions={questions} energy={energyError ? null : energy} isBasque={isBasque}
                  onStart={selected => onStart(orderTopicQuestions(selected, randomize), `Temas · ${scope === 'common' ? 'Común · ' : ''}Más falladas · ${label}`, topic)} />
              </div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
