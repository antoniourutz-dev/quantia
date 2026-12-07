import {buildGoldCoachPlan,type GoldEligible,type GoldCoachPlan} from '../../src/lib/goldCoachPlan';
import {buildGoldGuidedRoutePlan,createGoldGuidedRoutePlanner} from '../../src/lib/goldGuidedRoute';
import {buildGoldReviewSnapshot,buildGoldReviewPlan} from '../../src/lib/goldReview';
import {buildGoldKnowledgeMap} from '../../src/lib/goldKnowledgeMap';
import type {GoldCoachLoadOptions} from '../../src/lib/goldJourneyApi';
import type {GoldJourney} from '../../src/lib/goldJourneyApi';
import type {ScoredActivity} from '../../src/lib/c1CaseProgress';
import type {Question} from '../../src/types';
const state=new URLSearchParams(location.search).get('state')??'initial';
const now=Date.parse('2026-12-05T12:00:00Z');
const metadata:GoldEligible[]=Array.from({length:8},(_,i)=>({id:String(i+1),family:'F'+Math.floor(i/2),topicNumber:i<6?1:2,versionId:i<6?'v1':'v2',manualAnchor:i<4?'T01-E01-R001':i<6?'T01-E01-R002':'T02-E01-R001',direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown'}));
const questions:Question[]=metadata.map(q=>({id:q.id,number:null,text:'Pregunta sintética '+q.id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
const event=(id:string,correct=true,days=0):ScoredActivity=>({questionId:id,sessionId:'s'+id,answeredAt:new Date(now-days*86400000).toISOString(),isCorrect:correct});
const history:ScoredActivity[]=state==='partial'?[event('1')]:state==='error-pending'?[event('1',false)]:state==='checked'?['1','2','3','4'].map(id=>event(id)):state==='review'?[...['1','2','3','4'].map(id=>event(id,true,10)),event('5',false)]:[];
const thematic=state.startsWith('thematic');
const topicChoices=Array.from({length:34},(_,i)=>({topicNumber:i+1,title:i===29?'El acto administrativo':'Tema sintético '+(i+1)}));
const make=(id:number,topicNumber:number,family:string,rule:string,operation?:string):GoldEligible=>({
 id:String(id),topicNumber,family,versionId:'v'+topicNumber,manualAnchor:rule,operation,
 direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown'
});
const all=[...topicChoices.filter(t=>t.topicNumber!==30).map(t=>make(t.topicNumber,t.topicNumber,'F'+t.topicNumber,'T'+String(t.topicNumber).padStart(2,'0')+'-E01-R001')),
 make(3001,30,'F30A','T30-E01-R001','reconocimiento'),make(3002,30,'F30A','T30-E01-R001','aplicacion'),
 make(3003,30,'F30B','T30-E01-R002','reconocimiento'),make(3004,30,'F30B','T30-E01-R002','aplicacion')];
const allQuestions:Question[]=all.map(q=>({id:q.id,number:null,text:'Pregunta sintética '+q.id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
const allHistory=state==='thematic-fresh'?[]:[event('3001',true,8),event('3002',true,5),event('3003',false,3)];
const sections=[{epigraph:'E01',title:'Concepto y requisitos',knowledge:[{anchor:'T30-E01-R001',title:'Concepto del acto'},{anchor:'T30-E01-R002',title:'Requisitos del acto administrativo'}]}];
const saved:GoldJourney={id:'saved-synthetic',kind:'focus',phase:'reading',focus_question_id:1,family:'F1',topic_number:1,manual_version_id:'v1',manual_anchor:'T01-E01-R001',question_ids:[1],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
let journey:GoldJourney|null=state==='thematic-active'?saved:null;
export async function loadGuidedGoldCoach(_user:string,minutes:number,options:GoldCoachLoadOptions={}){
 if(thematic){
   const scope=all.filter(q=>(options.topicNumber===undefined||q.topicNumber===options.topicNumber)&&(!options.anchor||q.manualAnchor===options.anchor));
   const ids=new Set(scope.map(q=>q.id)),qs=allQuestions.filter(q=>ids.has(q.id)),activity=allHistory.filter(a=>ids.has(a.questionId));
   const blocked=new Set((journey?.question_ids??[]).map(String));
   const base=buildGoldCoachPlan(qs,scope,activity,minutes,now,new Set(),blocked);
   const review=buildGoldReviewSnapshot(all,scope,allHistory,now,new Set(),blocked,options.examDay);
   const plan=options.reviewOnly?buildGoldReviewPlan(base,qs,review):createGoldGuidedRoutePlanner(base,qs,scope,activity,now,blocked,{metadata:all,activity:allHistory})();
   const detail=options.topicNumber===30?sections:options.topicNumber? [{epigraph:'E01',title:'Apartado sintético',knowledge:scope.filter(q=>q.manualAnchor).map(q=>({anchor:q.manualAnchor!,title:'Regla sintética'}))}]:undefined;
   const map=buildGoldKnowledgeMap(all,allHistory,now,new Set(),topicChoices,options.topicNumber,detail);
   plan.gold.topicChoices=topicChoices;plan.gold.sectionChoices=detail;plan.gold.knowledgeMap=map;plan.gold.reviewOverview=review.overview;
   return {journey,plan:journey?null:plan,dailyPlan:plan.gold.planner,topicChoices,sectionChoices:detail,knowledgeMap:map,reviewOverview:review.overview};
 }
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
 if(thematic&&plan.kind==='practice'){
   journey={...saved,id:'review-synthetic',kind:'mixed',phase:'ready',focus_question_id:null,family:null,topic_number:null,manual_version_id:null,manual_anchor:null,question_ids:plan.theory.map(q=>Number(q.id))};return journey;
 }
 const target=plan.gold.manual!;
 journey={id:'synthetic',kind:'focus',phase:'reading',focus_question_id:Number(plan.gold.intervention!.questionId),family:plan.gold.intervention!.family,topic_number:target.topicNumber,manual_version_id:target.versionId,manual_anchor:target.anchor,question_ids:plan.theory.map(q=>Number(q.id)),round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};return journey;
};
const noWrite=async()=>{throw Error('No external writes from the fixture');};
export const reviewGoldJourney=noWrite,advanceGoldJourney=noWrite;
export const launchGoldJourney=async(_user:string,j:GoldJourney)=>{
 if(!thematic||j.kind!=='mixed')return noWrite();
 journey={...j,phase:'practicing',session_id:'synthetic-review-session',launched_at:new Date(now).toISOString()};
 return {journey,launch:{journeyId:journey.id,sessionId:journey.session_id,startedAt:journey.launched_at,questions:allQuestions.filter(q=>j.question_ids.includes(Number(q.id))),title:'GOLD-LEARNING · Práctica sintética'}};
};
