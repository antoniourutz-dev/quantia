import {buildGoldKnowledgeProfile} from './goldKnowledgeProfile';
import {goldStudyDay} from './goldStudyDay';
import type {ScoredActivity} from './c1CaseProgress';
import type {GoldCoachPlan,GoldEligible,GoldPlanItem} from './goldCoachPlan';
import type {GoldDailyBlock} from './goldDailyPlanner';

const DAY=86400000;
export function isGoldExamDay(value:unknown):value is string{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const at=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===value;
}
const dayNumber=(day:string)=>Date.parse(day+'T00:00:00Z')/DAY;
const unit=(q:GoldEligible)=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id;
export type GoldReviewOverview={
 dayKey:string;examDay?:string;daysToExam:number|null;examPriority:boolean;
 observed:number;due:number;available:number;deferred:number;blockedToday:number;activeBlocked:number;
 limitedEvidence:number;repeatedOnly:number;dueVariantAvailable:number;
 dates:Array<{day:string;count:number}>;later:number;afterExam:number;
};
type ReviewCandidate={questionId:string;topicNumber:number;family:string;dueAt:number;difficulty:boolean;limited:boolean;variant:boolean};
export type GoldReviewSnapshot={overview:GoldReviewOverview;candidates:ReviewCandidate[]};

/** Calendar and review queue share the canonical full family history. Scope
 * limits the executable questions, never the family's memory or cooldown. */
export function buildGoldReviewSnapshot(
 all:readonly GoldEligible[],scope:readonly GoldEligible[],activity:readonly ScoredActivity[],now:number,
 serverDeferred:ReadonlySet<string>,blocked:ReadonlySet<string>,examDay?:string
):GoldReviewSnapshot{
 const day=goldStudyDay(now),today=dayNumber(day.dayKey);
 const validExam=isGoldExamDay(examDay)?examDay:undefined;
 const daysToExam=validExam?dayNumber(validExam)-today:null;
 const examPriority=daysToExam!==null&&daysToExam>=0&&daysToExam<=14;
 const pool=[...new Map(all.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>[q.id,q])).values()];
 const byId=new Map(pool.map(q=>[q.id,q]));
 const local=new Map<string,GoldEligible[]>();
 for(const id of new Set(scope.map(q=>q.id))){
   const q=byId.get(id);if(!q)continue;
   const group=local.get(q.family)??[];group.push(q);local.set(q.family,group);
 }
 const profile=buildGoldKnowledgeProfile(pool,activity,now);
 const last=new Map<string,number>(),workedToday=new Set<string>();
 for(const a of activity){
   const q=byId.get(a.questionId),at=Date.parse(a.answeredAt);
   if(!q||!a.sessionId||typeof a.isCorrect!=='boolean'||!Number.isFinite(at)||at>now)continue;
   last.set(q.id,Math.max(last.get(q.id)??-Infinity,at));
   if(at>=day.start)workedToday.add(q.family);
 }
 const deferredFamilies=new Set(pool.filter(q=>serverDeferred.has(q.id)).map(q=>q.family));
 const blockedFamilies=new Set(pool.filter(q=>blocked.has(q.id)).map(q=>q.family));
 const overview:GoldReviewOverview={dayKey:day.dayKey,...(validExam?{examDay:validExam}:{}),daysToExam,examPriority,
  observed:0,due:0,available:0,deferred:0,blockedToday:0,activeBlocked:0,limitedEvidence:0,repeatedOnly:0,dueVariantAvailable:0,dates:[],later:0,afterExam:0};
 const calendar=new Map<string,number>(),candidates:ReviewCandidate[]=[];
 for(const f of profile){
   const members=local.get(f.family),dueAt=f.suggestedReviewAt;
   if(!members||f.status==='unseen'||dueAt===null)continue;
   overview.observed++;
   const limited=f.status==='initial'||f.status==='needs_confirmation';
   if(limited)overview.limitedEvidence++;
   if(f.status==='initial'&&f.observedSessions>=2)overview.repeatedOnly++;
   // The RPC only returns IDs for deferrals; do not invent a release date.
   if(deferredFamilies.has(f.family)){overview.deferred++;continue;}
   if(dueAt>now){
     const key=goldStudyDay(dueAt).dayKey;
     if(dayNumber(key)-today<=14)calendar.set(key,(calendar.get(key)??0)+1);else overview.later++;
     if(daysToExam!==null&&daysToExam>=0&&dayNumber(key)>dayNumber(validExam!))overview.afterExam++;
     continue;
   }
   overview.due++;
   if(blockedFamilies.has(f.family)){overview.activeBlocked++;continue;}
   if(workedToday.has(f.family)){overview.blockedToday++;continue;}
   const wrong=new Set(f.incorrectIds),used=new Set(f.questionIds.filter(id=>last.has(id)).map(id=>unit(byId.get(id)!)));
   const ordered=[...members].sort((a,b)=>(last.get(a.id)??-Infinity)-(last.get(b.id)??-Infinity)||a.id.localeCompare(b.id));
   const wrongItem=ordered.find(q=>wrong.has(q.id));
   const latestAt=Math.max(-Infinity,...f.questionIds.map(id=>last.get(id)??-Infinity));
   const latestUnits=new Set(f.questionIds.filter(id=>last.get(id)===latestAt).map(id=>unit(byId.get(id)!)));
   const latestOperations=new Set(f.questionIds.filter(id=>last.get(id)===latestAt).map(id=>byId.get(id)!.operation));
   const novel=ordered.filter(q=>!last.has(q.id)&&!used.has(unit(q)));
   const different=ordered.filter(q=>!latestUnits.has(unit(q)));
   const changesOperation=(q:GoldEligible)=>!!q.operation&&!latestOperations.has(q.operation);
   const variant=novel.find(changesOperation)??novel[0]??different.find(changesOperation)??different[0];
   // Correct the original unresolved item when it belongs to the scope. A
   // variant elsewhere cannot erase that error. Otherwise prefer independent
   // unseen units, then a different unit (and operation) from the last retrieval.
   const chosen=wrongItem??variant??ordered[0];
   if(!chosen)continue;
   const independent=chosen===variant;
   if(independent)overview.dueVariantAvailable++;
   candidates.push({questionId:chosen.id,topicNumber:chosen.topicNumber,family:f.family,dueAt,difficulty:f.status==='difficulty',limited,variant:independent});
 }
 overview.dates=[...calendar].sort(([a],[b])=>a.localeCompare(b)).map(([day,count])=>({day,count}));
 overview.available=candidates.length;
 candidates.sort((a,b)=>
   (examPriority?(Number(b.difficulty)-Number(a.difficulty)||Number(b.limited)-Number(a.limited)):0)||
   a.dueAt-b.dueAt||Number(b.difficulty)-Number(a.difficulty)||Number(b.variant)-Number(a.variant)||a.family.localeCompare(b.family));
 return {overview,candidates};
}

/** Uses the existing mixed-practice server contract, no synthetic attempts,
 * no new material and no early review simply because an exam is close. */
export function buildGoldReviewPlan<Q extends GoldPlanItem>(base:GoldCoachPlan<Q>,questions:readonly Q[],snapshot:GoldReviewSnapshot):GoldCoachPlan<Q>{
 const byId=new Map(questions.map(q=>[q.id,q]));
 const chosen=snapshot.candidates.filter(c=>byId.has(c.questionId)).slice(0,Math.min(5,base.budget));
 const ids=chosen.map(c=>c.questionId),topics=[...new Set(chosen.map(c=>c.topicNumber))];
 const o=snapshot.overview;
 const description=ids.length?'Recupera conocimientos cuyo repaso ya corresponde. '+(chosen.some(c=>c.variant)?'Se han elegido variantes independientes cuando están disponibles. ':'')+(o.examPriority?'Se priorizan dificultades y evidencia insuficiente por la proximidad del examen.':'No se adelantan los intervalos de memoria.'):
  o.due>0||o.deferred>0?'Las comprobaciones pendientes están temporalmente bloqueadas. Se respetan los aplazamientos y la actividad de hoy.':o.observed?'No hay repasos vencidos disponibles en este ámbito. Consulta el calendario.':'Todavía no hay conocimientos evaluados en este ámbito. Utiliza el modo aprendizaje para empezar.';
 const blocks:GoldDailyBlock[]=ids.length?[{id:'review-only',kind:'review',mode:'practice',estimatedMinutes:ids.length,reservedMinutes:ids.length,questionIds:ids,topicNumbers:topics,reason:description}]:[];
 const planner=base.gold.planner;
 const resultPlanner=planner?{...planner,learningRoute:undefined,blocks,nextBlockId:blocks[0]?.id??null,
   state:ids.length?'ready' as const:base.gold.eligible?'waiting' as const:'empty' as const,
   plannedMinutes:ids.length,unallocatedMinutes:Math.max(0,planner.remainingMinutes-ids.length),dueRemaining:Math.max(0,o.available-ids.length),
   signature:JSON.stringify(['review-only-v1',planner.dayKey,o.examDay??null,base.budget,ids,chosen.map(c=>c.dueAt)]),
   topics:planner.topics.map(t=>({...t,plannedQuestions:chosen.filter(c=>c.topicNumber===t.topicNumber).length})),
   lanes:planner.lanes.map(l=>({...l,plannedMinutes:l.kind==='review'?ids.length:0,questionCount:l.kind==='review'?ids.length:0,allocatedMinutes:l.completedMinutes+(l.kind==='review'?ids.length:0)}))}:undefined;
 return {...base,kind:ids.length?'practice':base.gold.eligible?'waiting':'empty',title:ids.length?'Tu próximo repaso':'Repaso al día',description,theory:ids.map(id=>byId.get(id)!),study:null,estimatedMinutes:ids.length,
   gold:{...base.gold,reviewOnly:true,reviewOverview:o,manual:null,objectiveLabel:undefined,route:undefined,intervention:null,planner:resultPlanner}};
}
