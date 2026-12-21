import type {Question} from '../types';
import type {ScoredActivity,CaseProgress} from './c1CaseProgress';
import {summarizeC1Concept,recommendC1Concept,selectC1ConceptMission} from './c1ConceptMastery';
import type {PracticalCase} from './practicalCases';
const DAY=86400000;
export type CoachConcept={id:string;topicNumber:number;title:string;questions:Question[];studyAnchor?:string};
export type CoachCase={case:PracticalCase;progress:CaseProgress;questionIds:string[]};
export type CoachTodayPlan={kind:'study'|'practice'|'waiting'|'empty';title:string;description:string;theory:Question[];case:PracticalCase|null;caseQuestionCount:number;study:{topicNumber:number;anchor:string}|null;todayCount:number;budget:number;estimatedMinutes:number;practicalUnavailable:boolean};
export function buildC1TodayPlan({questions,concepts,cases,activity,minutes,now=Date.now(),practicalUnavailable=false,examNear=false}:{questions:Question[];concepts:CoachConcept[];cases:CoachCase[];activity:ScoredActivity[];minutes:number;now?:number;practicalUnavailable?:boolean;examNear?:boolean}):CoachTodayPlan{
 const budget=Math.max(5,Math.min(60,Math.round(minutes)));
 const start=new Date(now);start.setHours(0,0,0,0);
 const eligible=[...new Map(questions.filter(q=>q.correctAnswer!==null).map(q=>[q.id,q])).values()];
 const ids=new Set(eligible.map(q=>q.id));
 const practicalIds=new Set(cases.flatMap(c=>c.questionIds));
 // Each concept only needs its own evidence. Preserve the order of attempts for
 // a given question so the mastery rules also handle tied timestamps identically.
 const today=new Set<string>();
 const byQuestion=new Map<string,ScoredActivity[]>();
 for(const event of activity){
   const ts=Date.parse(event.answeredAt);
   if(!Number.isFinite(ts)||ts>now)continue;
   if(ts>=start.getTime())today.add(event.questionId);
   if(!ids.has(event.questionId))continue;
   const rows=byQuestion.get(event.questionId);
   if(rows)rows.push(event);
   else byQuestion.set(event.questionId,[event]);
 }
 const related=(qs:Question[])=>qs.flatMap(q=>byQuestion.get(q.id)??[]);
 const theoryToday=[...today].filter(id=>ids.has(id)).length;
 const practicalToday=[...today].filter(id=>practicalIds.has(id)).length;
 // The chosen duration applies to each new session, never a daily cap.
 const remaining=budget;
 const base:CoachTodayPlan={kind:'waiting',title:'Tu repaso está al día',description:'Puedes continuar estudiando a tu ritmo.',theory:[],case:null,caseQuestionCount:0,study:null,todayCount:theoryToday+practicalToday,budget,estimatedMinutes:0,practicalUnavailable};
 if(!eligible.length&&!cases.length)return {...base,kind:'empty',title:'Aún no hay material disponible',description:'Consulta el temario disponible.'};
 const pool=eligible.filter(q=>!today.has(q.id));
 const byId=new Map(pool.map(q=>[q.id,q]));
 const assessed=concepts.map(c=>{const qs=c.questions.flatMap(q=>byId.get(q.id)?[byId.get(q.id)!]:[]);return {...c,questions:qs,mastery:summarizeC1Concept(qs,related(qs),now)};});
 const ranked=recommendC1Concept(assessed);
 const studyCandidate=!examNear&&theoryToday===0&&practicalToday===0&&!assessed.some(c=>c.mastery.ready>0&&(c.mastery.reinforce+c.mastery.due)>0)?assessed.find(c=>c.studyAnchor&&c.mastery.ready>0&&c.mastery.fresh===c.mastery.total):undefined;
 const focus=studyCandidate??ranked;
 const availableCase=practicalToday===0?cases.find(c=>{
   const p=c.progress;
   const age=p.lastAnsweredAt===null?Infinity:now-p.lastAnsweredAt;
   return c.questionIds.length>0&&c.questionIds.length*2<=remaining&&(!p.completeAttempts?age>=DAY:p.latestCompleteScore!==null&&p.latestCompleteScore<0.8?age>=DAY:age>=7*DAY);
 }):undefined;
 const caseCost=availableCase?availableCase.questionIds.length*2:0;
 const theoryLimit=remaining-caseCost;
 const focusBatch=focus&&theoryLimit>0?selectC1ConceptMission(focus.questions,related(focus.questions),theoryLimit,now):[];
 const focusIds=new Set(focusBatch.map(q=>q.id));
 const fill=theoryLimit>focusBatch.length?selectC1ConceptMission(pool.filter(q=>!focusIds.has(q.id)),activity,theoryLimit-focusBatch.length,now):[];
 const theory=[...focusBatch,...fill];
 if(!theory.length&&!availableCase){
   // A voluntary review remains available even if spaced consolidation is up to date.
   // It does not change the existing mastery intervals or award extra credit.
   const last=new Map<string,number>();
   for(const a of activity){
     const ts=Date.parse(a.answeredAt);
     if(ids.has(a.questionId)&&Number.isFinite(ts)&&ts<=now)last.set(a.questionId,Math.max(last.get(a.questionId)??-Infinity,ts));
   }
   const extra=[...eligible].sort((a,b)=>Number(today.has(a.id))-Number(today.has(b.id))||(last.get(a.id)??-Infinity)-(last.get(b.id)??-Infinity)).slice(0,budget);
   if(extra.length)return {...base,kind:'practice',title:'Repaso libre',description:extra.length+' preguntas · repaso adicional',theory:extra,estimatedMinutes:extra.length};
   const extraCase=cases.find(c=>c.questionIds.length>0&&c.questionIds.length*2<=budget);
   if(extraCase)return {...base,kind:'practice',title:'Repaso de un caso práctico',description:'Un caso completo · práctica adicional',case:extraCase.case,caseQuestionCount:extraCase.questionIds.length,estimatedMinutes:extraCase.questionIds.length*2};
   return {...base,title:'Elige más tiempo para practicar',description:'El caso completo necesita una sesión más larga.'};
 }
 const study=focus?.studyAnchor&&!availableCase&&!examNear&&focus.mastery.fresh===focus.mastery.total&&theoryToday===0&&practicalToday===0?{topicNumber:focus.topicNumber,anchor:focus.studyAnchor}:null;
 if(study&&focusBatch.length)return {...base,kind:'study',title:'Estudia y practica',description:'Tema '+focus!.topicNumber+' · '+focus!.title+'. Aún no has practicado las preguntas de este apartado.',study,theory:focusBatch,estimatedMinutes:focusBatch.length};
 const title=availableCase?(theory.length?'Repaso y aplicación práctica':'Resuelve un caso práctico'):focusBatch.length&&focus?'Tema '+focus.topicNumber+' · '+focus.title:'Repaso de hoy';
 const description=availableCase?(theory.length?theory.length+' preguntas + un caso completo':'Un caso completo'):theory.length+' preguntas'+(focusBatch.length&&fill.length?' · incluye repaso de otros apartados':'');
 const selectedMastery=summarizeC1Concept(theory,related(theory),now);
 const reason=selectedMastery.reinforce+selectedMastery.due>0
   ? 'Incluye preguntas que te toca repasar.'
   : selectedMastery.fresh>0 ? 'Incluye preguntas que aún no has practicado.' : availableCase?.progress.reason;
 return {...base,kind:'practice',title,description:reason?description+'. '+reason:description,theory,case:availableCase?.case??null,caseQuestionCount:availableCase?.questionIds.length??0,estimatedMinutes:theory.length+caseCost};
}
