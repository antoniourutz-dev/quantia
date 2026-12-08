import type {AnswerPresentationSnapshot,Question,TestAnswer,OptionKey} from '../types';
import { readAnswerPresentation } from './answerPresentation';
type Draft={ids:string[];answerOrderSeed?:string|null;answerPresentation?:AnswerPresentationSnapshot|null;currentIndex:number;answerDetails:Array<TestAnswer|null>;flaggedQuestionIds:string[]};
const key=(userId:string,sessionId:string)=>'kuantia.gold-practice.v1:'+encodeURIComponent(userId)+':'+encodeURIComponent(sessionId);
export function readGoldPracticeDraft(userId:string,sessionId:string,questions:Question[]):(Draft&{selectedAnswers:(OptionKey|null)[]})|null{
 try{
   const raw=localStorage.getItem(key(userId,sessionId));
   if(!raw)return null;
   const d=JSON.parse(raw) as Draft;
   if(!Array.isArray(d.ids)||d.ids.length!==questions.length||!d.ids.every((id,i)=>id===questions[i].id)||
      !Array.isArray(d.answerDetails)||d.answerDetails.length!==questions.length||
      !Number.isInteger(d.currentIndex)||d.currentIndex<0||d.currentIndex>=questions.length||
      !Array.isArray(d.flaggedQuestionIds)||!d.flaggedQuestionIds.every(id=>d.ids.includes(id)))return null;
   const answerPresentation=d.answerPresentation===undefined?undefined:readAnswerPresentation(d.answerPresentation);
   const answers=d.answerDetails.map((a,i)=>{
     if(a===null)return null;
     const q=questions[i];
     if(a.questionId!==q.id||!a.selectedOption||!q.options.some(o=>o.id===a.selectedOption)||!q.correctAnswer||!Number.isFinite(Date.parse(a.answeredAt)))throw Error('Borrador no válido');
     return {...a,correctOption:q.correctAnswer,isCorrect:a.selectedOption===q.correctAnswer};
   });
   return {...d,answerPresentation,answerDetails:answers,selectedAnswers:answers.map(a=>a?.selectedOption??null)};
 }catch{return null;}
}
export function saveGoldPracticeDraft(userId:string,sessionId:string,draft:Draft):boolean{
 try{localStorage.setItem(key(userId,sessionId),JSON.stringify(draft));return true;}catch{return false;}
}
export function clearGoldPracticeDraft(userId:string,sessionId:string){
 try{localStorage.removeItem(key(userId,sessionId));}catch{/* optional */}
}
