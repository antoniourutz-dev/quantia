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

// Replay the marked, answered subset as blanks while preserving the original denominator.
export function markedDecisions(rows:AnswerEvidence[],penalty:PenaltyRuleId){
  const answered=rows.filter(a=>a.flagged&&a.outcome!=='blank');
  if(!answered.length)return null;
  const right=answered.filter(a=>a.outcome==='right').length;
  const wrong=answered.length-right;
  const before=scenario(rows,penalty,0,0);
  const skipped=calculateNetScore({total:rows.length,correct:before.correct-right,incorrect:before.incorrect-wrong,
    unanswered:before.unanswered+answered.length,penaltyRule:penalty});
  return {right,wrong,skipped,original:before};
}

// A pacing guide only. The session owns the deadline, including restored attempts.
export function examPace(count:number,reviewPercent:number){
  const n=Math.max(1,Math.trunc(count));
  const seconds=n*90;
  const reserve=Math.round(seconds*Math.max(0,Math.min(25,reviewPercent))/100);
  const work=seconds-reserve;
  const milestones=[...new Set([.25,.5,.75,1].map(f=>Math.ceil(n*f)))].map(number=>({
    number,left:seconds-Math.round(work*number/n),
  }));
  return {reserve,seconds,average:Math.floor(work/n),milestones};
}
