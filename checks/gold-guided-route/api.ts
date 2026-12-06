import {buildGoldCoachPlan,type GoldEligible,type GoldCoachPlan} from '../../src/lib/goldCoachPlan';
import {buildGoldGuidedRoutePlan} from '../../src/lib/goldGuidedRoute';
import type {GoldJourney} from '../../src/lib/goldJourneyApi';
import type {ScoredActivity} from '../../src/lib/c1CaseProgress';
import type {Question} from '../../src/types';
const state=new URLSearchParams(location.search).get('state')??'initial';
const now=Date.parse('2026-12-05T12:00:00Z');
const metadata:GoldEligible[]=Array.from({length:8},(_,i)=>({id:String(i+1),family:'F'+Math.floor(i/2),topicNumber:i<6?1:2,versionId:i<6?'v1':'v2',manualAnchor:i<4?'T01-E01-R001':i<6?'T01-E01-R002':'T02-E01-R001',direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown'}));
const questions:Question[]=metadata.map(q=>({id:q.id,number:null,text:'Pregunta sintética '+q.id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
const event=(id:string,correct=true,days=0):ScoredActivity=>({questionId:id,sessionId:'s'+id,answeredAt:new Date(now-days*86400000).toISOString(),isCorrect:correct});
const history:ScoredActivity[]=state==='partial'?[event('1')]:state==='error-pending'?[event('1',false)]:state==='checked'?['1','2','3','4'].map(id=>event(id)):state==='review'?[...['1','2','3','4'].map(id=>event(id,true,10)),event('5',false)]:[];
let journey:GoldJourney|null=null;
export async function loadGuidedGoldCoach(_user:string,minutes:number){
 if(state==='loading')await new Promise(()=>{});if(state==='unavailable')throw Error('Synthetic unavailable manual');
 const base=buildGoldCoachPlan(questions,metadata,history,minutes,now);
 const plan=buildGoldGuidedRoutePlan(base,questions,metadata,history,now,state==='waiting'?new Set(['1','3']):new Set());
 plan.gold.objectiveLabel=(state==='long-title'?'Una explicación muy extensa del apartado que debe permanecer disponible sin desplazar la acción principal '.repeat(3):plan.gold.manual?.anchor==='T01-E01-R002'?'Derechos y garantías':'Organización y funciones');
 if(state==='extra'){plan.gold.planner!.estimatedCompletedMinutes=100;plan.gold.planner!.answeredToday=59;plan.gold.planner!.additionalMode=true;}
 return {journey,plan:journey?null:plan,dailyPlan:plan.gold.planner};
}
export const getGoldJourney=async()=>({journey});
export const journeyManual=(j:GoldJourney)=>j.kind==='focus'?{topicNumber:j.topic_number,versionId:j.manual_version_id,anchor:j.manual_anchor}:null;
export const sameGoldManual=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const verifyGoldManual=async(_user:string,j:GoldJourney)=>journeyManual(j);
export const verifyGoldRouteManual=async(_user:string,target:unknown)=>target;
export const beginGoldJourney=async(_user:string,plan:GoldCoachPlan)=>{
 const target=plan.gold.manual!;
 journey={id:'synthetic',kind:'focus',phase:'reading',focus_question_id:Number(plan.gold.intervention!.questionId),family:plan.gold.intervention!.family,topic_number:target.topicNumber,manual_version_id:target.versionId,manual_anchor:target.anchor,question_ids:plan.theory.map(q=>Number(q.id)),round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};return journey;
};
const noWrite=async()=>{throw Error('No external writes from the fixture');};
export const reviewGoldJourney=noWrite,launchGoldJourney=noWrite,advanceGoldJourney=noWrite;
