import type { Topic } from './catalogue';
import { scope } from './progress';

type CardState={next:number;step:number};
export type RecallRecord=Record<string,CardState>;
export const recallKey=(uid:string)=>'kuantia.lab.cards.'+scope(uid);
export function readRecall(uid:string):RecallRecord{
  try{
    const rows=JSON.parse(localStorage.getItem(recallKey(uid))??'{}') as RecallRecord;
    return Object.fromEntries(Object.entries(rows).filter(([,v])=>v&&Number.isFinite(v.next)&&Number.isInteger(v.step)&&v.step>=0&&v.step<=4));
  }catch{return {};}
}
export function scheduleCard(old:CardState|undefined,recalled:boolean,now:number):CardState{
  if(!recalled)return {step:0,next:now+600000};
  // Rehearsing a card before its due date cannot promote it twice.
  if(old&&old.step>0&&old.next>now)return old;
  const step=Math.min(4,(old?.step??0)+1);
  return {step,next:now+[1,3,7,14][step-1]*86400000};
}
export function dueCards(topics:Topic[],record:RecallRecord,now:number){
  const active=new Map(topics.map(t=>[t.resources.find(r=>r.kind==='repaso')?.id,t.number]));
  return Object.entries(record).filter(([,r])=>r.next<=now).sort((a,b)=>a[1].next-b[1].next)
    .flatMap(([key])=>active.get(key.split(':')[0])??[]);
}
