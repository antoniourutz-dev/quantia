import { isPedagogicalQuestion,useStudyPedagogicalCapture } from '../hooks/pedagogicalObservationContext';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  PenTool,
  Save,
  X,
  MessageSquare,
} from 'lucide-react';
import type { OptionKey, PracticeMode, Question } from '../types';
import { useAppLocale } from '../lib/locale';
import HighlightableText, { TextHighlight } from './HighlightableText';
import { createId } from '../lib/id';
import EditorialExplanation from './EditorialExplanation';
import { recordQuestionAnswer, recordQuestionView } from '../lib/questionActivity';

import { getStudyData, saveStudyData, setLastVisitedStudyQuestion } from '../lib/quantiaApi';
import { scrollAppToTop } from '../lib/scroll';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface StudyInterfaceProps {
  questions: Question[];
  mode: PracticeMode;
  onFinish: () => void | Promise<void>;
  onCancel: () => void;
  curriculum: string;
  activityContext?: { userId: string; curriculum: string; sessionId: string } | null;
}

export default function StudyInterface({
  questions,
  onFinish,
  onCancel,
  activityContext = null,
}: StudyInterfaceProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const [currentIndex, setCurrentIndex] = useState(0);
  
  const [highlightsMap, setHighlightsMap] = useState<Record<string, TextHighlight[]>>({});
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  
  const [selectedAnswers, setSelectedAnswers] = useState<(OptionKey | null)[]>(
    new Array(questions.length).fill(null),
  );
  
  const [isNoteDrawerOpen, setIsNoteDrawerOpen] = useState(false);
  const [currentNote, setCurrentNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const noteDrawerRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: isNoteDrawerOpen,
    onClose: () => setIsNoteDrawerOpen(false),
    containerRef: noteDrawerRef,
  });
  
  const currentQuestion = questions[currentIndex];
  const selectedAnswer = selectedAnswers[currentIndex];
  const activityUserId = activityContext?.userId ?? null;
  const activityCurriculum = activityContext?.curriculum ?? null;
  const activitySessionId = activityContext?.sessionId ?? null;
  const pedagogicalCapture=useStudyPedagogicalCapture(activityUserId,activityCurriculum,activitySessionId);
  const pedagogicalQuestionId=currentQuestion&&isPedagogicalQuestion(currentQuestion)?currentQuestion.id:null;
  useEffect(()=>{
    if(!pedagogicalCapture)return;
    if(!pedagogicalQuestionId){pedagogicalCapture.hide();return;}
    pedagogicalCapture.expose(pedagogicalQuestionId,'study',selectedAnswer??null);
    if(selectedAnswer!=null)pedagogicalCapture.solution(pedagogicalQuestionId,'study');
  },[pedagogicalCapture,pedagogicalQuestionId,selectedAnswer]);
  const viewOccurrencesRef = useRef(new Map<string, number>());
  const currentViewEventIdRef = useRef<string | null>(null);
  
  useEffect(() => {
    scrollAppToTop('instant');
    if (currentQuestion) {
      setLastVisitedStudyQuestion(currentQuestion.id);
    }
  }, [currentIndex, currentQuestion]);

  useEffect(() => {
    if (!activityUserId || !activityCurriculum || !activitySessionId || !currentQuestion?.correctAnswer) return;
    const occurrence = (viewOccurrencesRef.current.get(currentQuestion.id) ?? 0) + 1;
    viewOccurrencesRef.current.set(currentQuestion.id, occurrence);
    const eventId = `${activitySessionId}:study:${currentQuestion.id}:${occurrence}`;
    currentViewEventIdRef.current = eventId;
    recordQuestionView({
      userId: activityUserId,
      curriculum: activityCurriculum,
      sessionId: activitySessionId,
      eventId,
      surface: 'study',
      mode: 'study',
      question: currentQuestion,
    });
  }, [activityCurriculum, activitySessionId, activityUserId, currentIndex, currentQuestion]);

  useEffect(() => {
    if (questions.length === 0) return;
    
    getStudyData(questions.map(q => q.id)).then((data) => {
      setHighlightsMap(data.highlights);
      setNotesMap(data.notes);
    }).catch(() => {
    });
  }, [questions]);

  const handleAddHighlight = useCallback(async (highlight: Omit<TextHighlight, 'id'>) => {
    if (!currentQuestion) return;
    const newHl: TextHighlight = { ...highlight, id: createId() };
    const nextList = [...(highlightsMap[currentQuestion.id] || []), newHl];
    setHighlightsMap(prev => ({ ...prev, [currentQuestion.id]: nextList }));
    await saveStudyData(currentQuestion.id, { highlights: nextList });
  }, [currentQuestion, highlightsMap]);

  const handleRemoveHighlight = useCallback(async (id: string) => {
    if (!currentQuestion) return;
    const nextList = (highlightsMap[currentQuestion.id] || []).filter(h => h.id !== id);
    setHighlightsMap(prev => ({ ...prev, [currentQuestion.id]: nextList }));
    await saveStudyData(currentQuestion.id, { highlights: nextList });
  }, [currentQuestion, highlightsMap]);

  const answerHighlightKeys = useMemo(() => {
    if (!currentQuestion) return [];
    return currentQuestion.options.map((_, idx) => `${currentQuestion.id}_ans_${idx}`);
  }, [currentQuestion]);

  const handleAddAnswerHighlight = useCallback(
    async (answerIndex: number, highlight: Omit<TextHighlight, 'id'>) => {
      if (!currentQuestion) return;
      const key = `${currentQuestion.id}_ans_${answerIndex}`;
      const newHl: TextHighlight = { ...highlight, id: createId() };
      const nextList = [...(highlightsMap[key] || []), newHl];
      setHighlightsMap((prev) => ({ ...prev, [key]: nextList }));
      await saveStudyData(key, { highlights: nextList }, { contentType: 'answer', answerIndex, category: currentQuestion.category ?? null, baseQuestionId: currentQuestion.id });
    },
    [currentQuestion, highlightsMap],
  );

  const handleRemoveAnswerHighlight = useCallback(
    async (answerIndex: number, id: string) => {
      if (!currentQuestion) return;
      const key = `${currentQuestion.id}_ans_${answerIndex}`;
      const nextList = (highlightsMap[key] || []).filter((h) => h.id !== id);
      setHighlightsMap((prev) => ({ ...prev, [key]: nextList }));
      await saveStudyData(key, { highlights: nextList }, { contentType: 'answer', answerIndex, category: currentQuestion.category ?? null, baseQuestionId: currentQuestion.id });
    },
    [currentQuestion, highlightsMap],
  );
  
  const handleSaveNote = useCallback(async () => {
    if (!currentQuestion) return;
    setSavingNote(true);
    setNotesMap(prev => ({ ...prev, [currentQuestion.id]: currentNote }));
    await saveStudyData(currentQuestion.id, { notes: currentNote });
    setIsNoteDrawerOpen(false);
    setSavingNote(false);
  }, [currentQuestion, currentNote]);

  const handleAnswer = (optionId: OptionKey) => {
    if (selectedAnswer !== null) return;
    if(pedagogicalQuestionId)pedagogicalCapture?.answer(pedagogicalQuestionId,'study',optionId,selectedAnswer);
    const nextSelected = [...selectedAnswers];
    nextSelected[currentIndex] = optionId;
    setSelectedAnswers(nextSelected);

    if (currentQuestion.correctAnswer && activityUserId && activityCurriculum && currentViewEventIdRef.current) {
      recordQuestionAnswer({
        userId: activityUserId,
        curriculum: activityCurriculum,
        eventId: currentViewEventIdRef.current,
        isCorrect: optionId === currentQuestion.correctAnswer,
      });
    }

    if (navigator.vibrate) {
      navigator.vibrate(currentQuestion.correctAnswer == null || optionId === currentQuestion.correctAnswer ? 10 : [10, 30, 10]);
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onFinish();
    }
  };

  const prevQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const answeredCount = selectedAnswers.filter((answer) => answer != null).length;
  const progress = questions.length > 0 ? answeredCount / questions.length * 100 : 0;

  if (!currentQuestion) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        {isBasque ? 'Ez dago galderarik kargatuta saio honetarako.' : 'No hay preguntas cargadas para esta sesión.'}
      </div>
    );
  }

  const hasNote = Boolean(notesMap[currentQuestion.id]?.trim());

  return (
    <div className="mx-auto max-w-5xl space-y-2.5 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24">
      <div className="px-2 sm:px-0">
        <div className="rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm sm:p-4 mt-2 sm:mt-0 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500">
                <PenTool size={14} className="text-indigo-600" />
                <span>{isBasque ? 'Ikasketa Modua' : 'Modo Estudio'}</span>
             </div>
          </div>
          <div className="flex items-center gap-3">
             <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                {currentIndex + 1} / {questions.length}
             </span>
             <button
               onClick={onCancel}
               className="text-xs mx-1 font-bold text-slate-600 transition-colors hover:text-slate-800"
             >
               {isBasque ? 'Irten' : 'Salir'}
             </button>
          </div>
        </div>
        <div role="progressbar" aria-label={isBasque ? "Erantzundako galderak" : "Preguntas respondidas"} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount} className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-indigo-600 transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="mx-2 sm:mx-0 flex flex-col bg-white transition-all duration-500 rounded-3xl sm:rounded-[2.25rem] border border-slate-100 shadow-sm sm:p-6 pb-4 sm:pb-6 relative overflow-x-clip">
        
        {/* Note button moved inside header for better visibility */}


        <div className="px-4 sm:px-0 pb-4 pt-4 sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-slate-100 sm:border-transparent transition-all">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="truncate text-[10px] font-black uppercase tracking-widest text-slate-500 max-w-[220px] sm:max-w-md">
              {currentIndex + 1} · {currentQuestion.category || (isBasque ? 'Praktika' : 'Práctica')}
            </span>
            <button
              onClick={() => {
                if(pedagogicalQuestionId&&hasNote)pedagogicalCapture?.hint(pedagogicalQuestionId,'study');
                setCurrentNote(notesMap[currentQuestion.id] || '');
                setIsNoteDrawerOpen(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm ${
                hasNote ? 'bg-amber-500 text-white shadow-amber-200' : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              <MessageSquare size={12} strokeWidth={3} />
              {hasNote ? (isBasque ? 'Oharrarekin' : 'Con Nota') : (isBasque ? 'Oharra' : 'Nota')}
            </button>
          </div>

          <div className="flex items-start gap-1.5 text-[17px] sm:text-[19px] font-extrabold leading-relaxed text-slate-800 pr-1 select-text">
            {currentQuestion.auditIncident && <span role="img" aria-label={isBasque ? 'Gorabehera duen galdera' : 'Pregunta con incidencia'} className="shrink-0 font-black text-amber-600">*</span>}
            <div className="min-w-0 flex-1">
              <HighlightableText
                text={currentQuestion.text}
                highlights={highlightsMap[currentQuestion.id] || []}
                onAddHighlight={handleAddHighlight}
                onRemoveHighlight={handleRemoveHighlight}
              />
            </div>
          </div>
          {currentQuestion.auditIncident && <p className="mt-2 text-sm font-medium text-amber-800">{isBasque ? 'Galderak auditoria-gorabehera du: gordetako gakoa mantendu da. Ikusi araudiari buruzko azalpena.' : 'Pregunta con incidencia: se conserva la clave registrada. Consulta la explicación normativa.'}</p>}
        </div>

        {currentQuestion.correctAnswer == null ? (
          <div className="mt-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
            {isBasque ? 'Galdera honek ez du erantzun esleiturik. Erantzun dezakezu, baina ez da ebaluatuko.' : 'Esta pregunta no tiene respuesta asignada. Puedes responderla, pero no se evaluará.'}
          </div>
        ) : null}

        <div className="flex flex-col flex-1 divide-y divide-slate-100 bg-slate-50/30 sm:rounded-2xl sm:border sm:border-slate-100 overflow-hidden mt-2">
          {currentQuestion.options.map((option, optionIndex) => {
            const isSelected = selectedAnswer === option.id;
            const isAnswerCorrect = option.id === currentQuestion.correctAnswer;
            
            let itemClass = 'relative flex w-full items-center justify-between overflow-hidden p-4 text-left transition-all duration-300 group sm:p-5 ';

            if (selectedAnswer === null) {
              itemClass += 'hover:bg-white hover:shadow-xl hover:-translate-y-0.5 cursor-pointer border-transparent';
            } else if (currentQuestion.correctAnswer == null) {
              itemClass += isSelected ? 'bg-indigo-50 text-indigo-900' : 'bg-white text-slate-700';
            } else if (isSelected) {
              itemClass += isAnswerCorrect
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200';
            } else if (isAnswerCorrect) {
              itemClass += 'bg-emerald-50/40 text-emerald-800 border-emerald-100/50';
            } else {
              itemClass += 'bg-white text-slate-700 border-transparent';
            }

            const OptionContainer = selectedAnswer === null ? 'button' : 'div';
            return (
              <OptionContainer
                key={option.id}
                type={selectedAnswer === null ? 'button' : undefined}
                role={selectedAnswer !== null ? 'group' : undefined}
                aria-label={selectedAnswer !== null ? `${option.id.toUpperCase()}. ${option.text}${currentQuestion.correctAnswer != null ? isAnswerCorrect ? (isBasque ? ' · Erantzun zuzena' : ' · Respuesta correcta') : isSelected ? (isBasque ? ' · Zure erantzun okerra' : ' · Tu respuesta incorrecta') : '' : ''}` : undefined}
                onClick={selectedAnswer === null ? () => handleAnswer(option.id) : undefined}
                className={itemClass}
              >
                <div className="relative z-10 flex items-center gap-4 sm:gap-5">
                  <span
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-sm font-black transition-all duration-500 ${
                      isSelected
                          ? currentQuestion.correctAnswer == null ? 'bg-indigo-600 text-white' : isAnswerCorrect
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                          : isAnswerCorrect && selectedAnswer !== null
                            ? 'bg-emerald-500 text-white scale-105 shadow-md shadow-emerald-100'
                            : selectedAnswer === null
                              ? 'bg-white text-slate-600 border border-slate-200 group-hover:border-indigo-400 group-hover:text-indigo-600'
                              : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {option.id.toUpperCase()}
                  </span>
                  <div
                    className={`text-[15px] sm:text-[17px] font-bold leading-snug transition-colors duration-300 ${
                      isSelected || (isAnswerCorrect && selectedAnswer !== null) ? 'text-inherit' : 'text-slate-600'
                    }`}
                    onMouseDown={(e) => {
                      if (selectedAnswer !== null) e.stopPropagation();
                    }}
                    onClick={(e) => {
                      const hasSelection =
                        typeof window !== 'undefined' &&
                        Boolean(window.getSelection()?.toString().trim());
                      if (selectedAnswer !== null || hasSelection) e.stopPropagation();
                    }}
                  >
                    <HighlightableText
                      text={option.text}
                      highlights={highlightsMap[answerHighlightKeys[optionIndex]] || []}
                      onAddHighlight={(hl) => void handleAddAnswerHighlight(optionIndex, hl)}
                      onRemoveHighlight={(id) => void handleRemoveAnswerHighlight(optionIndex, id)}
                      maxSelectionChars={90}
                      readOnly={selectedAnswer === null}
                    />
                  </div>
                </div>
                {selectedAnswer !== null && currentQuestion.correctAnswer != null ? (
                  isAnswerCorrect ? <CheckCircle2 size={22} className="shrink-0 text-emerald-700" aria-hidden="true" /> :
                  isSelected ? <XCircle size={22} className="shrink-0 text-rose-700" aria-hidden="true" /> : null
                ) : null}
              </OptionContainer>
            );
          })}
        </div>
        
        {/* Always show explanation in Study Mode once answered */}
        {selectedAnswer !== null && (
          <div className="mt-4 px-4 sm:px-0 animate-in fade-in slide-in-from-top-2 duration-500">
            <div className="rounded-2xl bg-indigo-50/50 border border-indigo-100 p-5">
              <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs uppercase tracking-widest mb-3">
                <Info size={16} aria-hidden="true" />
                {isBasque ? 'Zehaztapena' : 'Explicación detallada'}
              </div>
              <p role="status" className={`mb-3 text-sm font-semibold ${currentQuestion.correctAnswer == null ? 'text-slate-600' : selectedAnswer === currentQuestion.correctAnswer ? 'text-emerald-700' : 'text-rose-700'}`}>
                {currentQuestion.correctAnswer == null ? (isBasque ? 'Ebaluatu gabe' : 'Sin evaluar') : selectedAnswer === currentQuestion.correctAnswer ? (isBasque ? 'Zuzena' : 'Correcto') : (isBasque ? 'Okerra' : 'Incorrecto')}
              </p>
              <EditorialExplanation
                text={currentQuestion.explanation}
                highlights={highlightsMap[`${currentQuestion.id}_exp`] || []}
                onAddHighlight={(hl) => {
                   const fakeId = `${currentQuestion.id}_exp`;
                   const newHl = { ...hl, id: createId() };
                   const nextList = [...(highlightsMap[fakeId] || []), newHl];
                   setHighlightsMap(prev => ({ ...prev, [fakeId]: nextList }));
                   void saveStudyData(fakeId, { highlights: nextList });
                }}
                onRemoveHighlight={(id) => {
                   const fakeId = `${currentQuestion.id}_exp`;
                   const nextList = (highlightsMap[fakeId] || []).filter(h => h.id !== id);
                   setHighlightsMap(prev => ({ ...prev, [fakeId]: nextList }));
                   void saveStudyData(fakeId, { highlights: nextList });
                }}
                readOnly={false}
                emptyLabel={isBasque ? 'Ez dago azalpenik.' : 'Sin explicación disponible.'}
              />
            </div>
          </div>
        )}
      </div>

      <div className="hidden sm:flex items-center justify-between gap-4 px-4 sm:px-0 pt-2 mb-safe">
        <button
          type="button"
          onClick={prevQuestion}
          disabled={currentIndex === 0}
          className={`flex items-center gap-2 rounded-2xl px-6 py-4 font-bold transition-all ${
            currentIndex === 0
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-100 shadow-sm'
          }`}
        >
          <ChevronLeft size={20} aria-hidden="true" />
          <span>{isBasque ? 'Aurrekoa' : 'Anterior'}</span>
        </button>

        <button
          type="button"
          onClick={nextQuestion}
          className={`flex items-center gap-2 rounded-2xl px-8 py-4 font-bold transition-all shadow-lg ${
            selectedAnswer === null
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:-translate-y-0.5'
          }`}
        >
          <span>
            {currentIndex === questions.length - 1
              ? isBasque ? 'Amaitu' : 'Finalizar estudio'
              : isBasque ? 'Hurrengoa' : 'Siguiente'}
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 animate-in slide-in-from-bottom-8 fade-in duration-300 sm:hidden">
        <div className="flex items-center gap-2 rounded-2xl bg-white/95 p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.15)] backdrop-blur-xl ring-1 ring-slate-200">
          {currentIndex > 0 && (
            <button
              type="button"
              onClick={prevQuestion}
              aria-label={isBasque ? 'Aurreko galdera' : 'Pregunta anterior'}
              className="flex shrink-0 items-center justify-center rounded-xl p-3.5 text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft size={22} className="relative -left-[1px]" aria-hidden="true" />
            </button>
          )}
          
          <button
            type="button"
            onClick={nextQuestion}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold text-white shadow-md transition-all active:scale-[0.98] ${
              selectedAnswer === null ? 'bg-slate-800 shadow-slate-800/20' : 'bg-indigo-600 shadow-indigo-600/30'
            }`}
          >
            {currentIndex === questions.length - 1
              ? isBasque ? 'Amaitu' : 'Finalizar'
              : isBasque ? 'Hurrengoa' : 'Siguiente'}
            <ChevronRight size={20} className="relative left-[1px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isNoteDrawerOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => setIsNoteDrawerOpen(false)}
          />
          <div
            ref={noteDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="study-note-drawer-title"
            tabIndex={-1}
            className="absolute bottom-0 right-0 flex h-[70vh] w-full max-w-sm flex-col rounded-t-[2.5rem] bg-white shadow-2xl outline-none transition-transform animate-in slide-in-from-bottom sm:h-full sm:rounded-none sm:rounded-l-[2.5rem] sm:slide-in-from-right duration-300"
          >
             <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                <h2 id="study-note-drawer-title" className="flex items-center gap-2 text-slate-800 font-bold">
                  <MessageSquare size={18} className="text-amber-500" aria-hidden="true" />
                  {isBasque ? 'Nire apunteak' : 'Mis anotaciones personales'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsNoteDrawerOpen(false)}
                  aria-label={isBasque ? 'Oharren panela itxi' : 'Cerrar panel de notas'}
                  className="p-2 -mr-2 text-slate-600 hover:bg-slate-50 rounded-full"
                >
                  <X size={20} aria-hidden="true" />
                </button>
             </div>
             <div className="flex-1 p-6 overflow-hidden flex flex-col">
                <p className="text-xs text-slate-600 font-medium mb-4">
                  {isBasque ? 'Idatzi hemen galdera honi buruzko ohartxoak. Zuretzat bakarrik.' : 'Escribe aquí anotaciones, reglas mnemotécnicas o dudas sobre esta pregunta.'}
                </p>
                <textarea
                  aria-label={isBasque ? 'Galderaren ohar pertsonala' : 'Nota personal de la pregunta'}
                  className="flex-1 w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-700 font-medium text-sm resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-400"
                  placeholder={isBasque ? 'Idatzi zure oharra...' : 'Escribe tu nota...'}
                  value={currentNote}
                  onChange={(e) => setCurrentNote(e.target.value)}
                />
             </div>
             <div className="p-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={savingNote}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-slate-900 text-white font-bold py-4 hover:bg-slate-800 disabled:opacity-70 disabled:cursor-wait"
                >
                  {savingNote ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} aria-hidden="true" />}
                  {isBasque ? 'Gorde oharra' : 'Guardar nota'}
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}

