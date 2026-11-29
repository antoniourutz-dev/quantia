import type { ActivePracticeSession, Question, TestAnswer } from '../types';

export const isPrivatePreviewQuestion=(question:Pick<Question,'id'>)=>question.id.startsWith('external-preview:');
export const hasPrivatePreviewQuestions=(questions:Question[])=>questions.some(isPrivatePreviewQuestion);

/** Private source material must never be placed in the public attempt queue. */
export function filterPersistablePractice(session:ActivePracticeSession,answers:TestAnswer[]){
  const questions=session.questions.filter(q=>!isPrivatePreviewQuestion(q));
  const ids=new Set(questions.map(q=>q.id));
  return {session:{...session,questions},answers:answers.filter(a=>ids.has(a.questionId))};
}
