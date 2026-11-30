import {buildC1MasteryMission} from './c1MasteryMission';
import type {ScoredActivity} from './c1CaseProgress';
export type ConceptMastery={total:number;mastered:number;fresh:number;reinforce:number;due:number;waiting:number;ready:number;percent:number|null;readyIds:string[]};
export function summarizeC1Concept<T extends {id:string}>(questions:T[],activity:ScoredActivity[],now=Date.now()):ConceptMastery{
 const state=buildC1MasteryMission(questions,activity,now,questions.length);
 return {total:state.total,mastered:state.mastered,fresh:state.fresh,reinforce:state.reinforce,due:state.due,waiting:state.waiting,ready:state.batch.length,percent:state.total?Math.round(100*state.mastered/state.total):null,readyIds:state.batch.map(q=>q.id)};
}
export function recommendC1Concept<T extends {id:string;mastery:ConceptMastery}>(concepts:T[]):T|null{
 return [...concepts].filter(c=>c.mastery.ready>0&&c.mastery.total>0).sort((a,b)=>{
   const x=a.mastery,y=b.mastery;
   return (y.reinforce+y.due)/y.total-(x.reinforce+x.due)/x.total ||
     x.mastered/x.total-y.mastered/y.total || y.ready-x.ready;
 })[0]??null;
}
export function selectC1ConceptMission<T extends {id:string}>(questions:T[],activity:ScoredActivity[],limit:number,now=Date.now()):T[]{
 return buildC1MasteryMission(questions,activity,now,limit||questions.length).batch;
}
