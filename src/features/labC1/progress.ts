import type { PracticeSessionSummary } from '../../types';
import type { Attempt } from '../kuantia3/record';
import { examCalendarDays } from '../../lib/dailyExamStrategy';
import type { Trial } from './route';
export type Progress={history:boolean;date:string;trials:Trial[];attempts:Attempt[];sessions:PracticeSessionSummary[]};
export const initial=():Progress=>({history:true,date:'',trials:[],attempts:[],sessions:[]});
export const scope=(uid:string)=>'lab.c1.'+uid;
const key=(uid:string)=>'kuantia.lab.v1.'+uid;
export function readProgress(uid:string):Progress{
  try{
    const raw=JSON.parse(localStorage.getItem(key(uid))??'null');
    if(!raw||!Array.isArray(raw.trials)||!Array.isArray(raw.attempts)||!Array.isArray(raw.sessions))return initial();
    return {history:raw.history!==false,date:typeof raw.date==='string'&&examCalendarDays(raw.date)!==null?raw.date:'',
      trials:raw.trials.filter((e:Trial)=>e&&typeof e.questionId==='string'&&typeof e.isCorrect==='boolean'&&Number.isFinite(Date.parse(e.answeredAt))),
      attempts:raw.attempts.filter((a:Attempt)=>a&&typeof a.family==='string'&&Number.isFinite(Date.parse(a.finished_at))),
      sessions:raw.sessions.filter((s:PracticeSessionSummary)=>s&&typeof s.id==='string'&&Number.isFinite(Date.parse(s.finishedAt)))};
  }catch{return initial();}
}
// Keep only lab evidence. No question text, answer options, credentials or copied cloud events.
export function persist(uid:string,state:Progress){
  try{
    const {date,history}=state;
    const trials=state.trials.slice(-30000).map(({sessionId,questionId,answeredAt,isCorrect,blank,doubt,position,timeMs,confidence})=>
      ({sessionId,questionId,answeredAt,isCorrect,blank,doubt,position,timeMs,confidence}));
    const attempts=state.attempts.slice(-400).map(({family,outcome,duration_ms,finished_at})=>({family,outcome,duration_ms,finished_at}));
    const sessions=state.sessions.slice(0,300).map(({id,mode,score,total,startedAt,finishedAt})=>
      ({id,mode,score,total,startedAt,finishedAt,title:mode==='simulacro'?'Simulacro C1':'Práctica C1'}));
    localStorage.setItem(key(uid),JSON.stringify({date,history,trials,attempts,sessions}));return true;
  }catch{return false;}
}
export function clearLocal(uid:string){
  localStorage.removeItem(key(uid));
  const id=scope(uid);
  for(const key of ['kuantia.lab.draft.','kuantia.lab.series.','kuantia.lab.study.','kuantia.lab.notebook.','kuantia.lab.prefs.','kuantia.plan.v1.','quantia.memory.v01.','quantia.memory.dictionary.','kuantia.lab.cards.','kuantia.lab.marks.','kuantia.lab.edits.','kuantia.lab.read.'])
    localStorage.removeItem(key+id);
  for(const key of Object.keys(localStorage))
    if(key.startsWith('kuantia.audio.v1:'+id+':')||key.startsWith('kuantia.study.pending:'+id+':'))localStorage.removeItem(key);
}
