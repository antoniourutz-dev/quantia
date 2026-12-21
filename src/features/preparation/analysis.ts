import {calculateNetScore, type PenaltyRuleId} from '../../lib/netScore';

export type AnswerEvidence={
  number:number;
  topic:string;
  outcome:'wrong'|'right'|'blank';
  flagged?:boolean;
  changedFromCorrect?:boolean;
  time?:number|null;
};
export function analyze(answers:AnswerEvidence[]){
  const errors=answers.filter(a=>a.outcome==='wrong');
  const blanks=answers.filter(a=>a.outcome==='blank');
  const doubts=answers.filter(a=>a.outcome==='right'&&a.flagged);
  const changes=errors.filter(a=>a.changedFromCorrect);
  const measured=answers.filter(a=>a.outcome!=='blank'&&Number.isFinite(a.time)&&(a.time??0)>0);
  const seconds=measured.map(a=>a.time!/1000).sort((a,b)=>a-b);
  const n=seconds.length;
  const median=n>=3?(seconds[Math.floor((n-1)/2)]+seconds[Math.floor(n/2)])/2:null;
  const groups=new Map<string,{problem:AnswerEvidence;count:number}>();
  for(const a of errors){
    const row=groups.get(a.topic)??{problem:a,count:0};
    row.count++;
    if(a.changedFromCorrect||a.flagged&&!row.problem.changedFromCorrect)row.problem=a;
    groups.set(a.topic,row);
  }
  const main=[...groups.values()].sort((a,b)=>b.count-a.count)[0];
  const picks=[main?.problem,changes[0],blanks[0],doubts[0],...errors,...blanks,...doubts];
  const priority:AnswerEvidence[]=[];
  for(const a of picks)if(a&&!priority.includes(a)){
    priority.push(a);
    if(priority.length===4)break;
  }
  return {errors,blanks,doubts,changes,median,priority,main};
}
export function scenario(rows:AnswerEvidence[],penaltyRule:PenaltyRuleId,repair:number,resolve:number){
  const count=(type:AnswerEvidence['outcome'])=>rows.filter(r=>r.outcome===type).length;
  const limit=(v:number,n:number)=>Number.isFinite(v)?Math.max(0,Math.min(n,Math.trunc(v))):0;
  const incorrect=count('wrong');
  const unanswered=count('blank');
  const a=limit(repair,incorrect),b=limit(resolve,unanswered);
  return calculateNetScore({correct:count('right')+a+b,incorrect:incorrect-a,unanswered:unanswered-b,total:rows.length,penaltyRule});
}
