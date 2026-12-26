import { useMemo,type ComponentProps } from 'react';
import { selectC1ConceptMission } from '../../lib/c1ConceptMastery';
import type { Context } from '../kuantia3/record';
import type { Question } from '../../types';
import ReaderCore from '../studyTopics/ReaderCore';
import { manualPanel } from '../studyTopics/ManualPracticeView';
import { inlinePanel } from '../studyTopics/InlinePracticeView';
import { questionsForManualPractice } from '../studyTopics/manualPracticeBridge';

type Props=Omit<ComponentProps<typeof ReaderCore>,'InlineManualPractice'|'ManualPracticePanel'|'onPracticeSection'>&{
  bank:Context;
  practice:(title:string,questions:Question[])=>void;
  warn:(message:string)=>void;
};
export default function StudyReader({bank,practice,warn,...props}:Props){
  const sections=useMemo(()=>{
    const topicQuestions=(n:number)=>bank.questions.filter(q=>q.category?.startsWith('Tema '+n+'.'));
    const load=async({topic_number:n}:{topic_number:number})=>topicQuestions(n);
    return {topicQuestions,manual:manualPanel(load,async()=>bank.activity),inline:inlinePanel(load)};
  },[bank]);
  return <ReaderCore {...props} ManualPracticePanel={sections.manual} InlineManualPractice={sections.inline}
    onPracticeSection={(topic,selection)=>{
      const current=topic.documents.find(d=>d.kind==='manual')?.current;
      if(!current||current.id!==selection.versionId||current.version!==selection.version){
        warn('El manual ha cambiado. Vuelve a abrir el tema.');return;
      }
      const linked=questionsForManualPractice(topic.topicNumber,selection,sections.topicQuestions(topic.topicNumber));
      const picked=selection.mode==='ready'?selectC1ConceptMission(linked,bank.activity,selection.limit):linked.slice(0,selection.limit||linked.length);
      if(!picked.length){
        warn(linked.length?'El repaso de esta regla aún no toca. Puedes practicar el tema completo.':'Este apartado aún no tiene preguntas vinculadas.');
        return;
      }
      if(picked.length>120){warn('Elige un bloque más corto para este apartado.');return;}
      practice(selection.title,picked);
    }}/>;
}
