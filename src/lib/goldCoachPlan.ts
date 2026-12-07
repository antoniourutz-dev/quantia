// GL-04: pure adapter for the existing C1 coach. No persistence or user identifiers.
import type {Question} from '../types';
import type {GoldKnowledgeMap} from './goldKnowledgeMap';
import type {GoldReviewOverview} from './goldReview';
import type {ScoredActivity} from './c1CaseProgress';
import type {CoachTodayPlan} from './c1PersonalCoach';
import {buildGoldKnowledgeProfile,summarizeGoldKnowledge,type GoldKnowledgeSummary} from './goldKnowledgeProfile';
import {buildGoldDailyPlan,type GoldDailyPlan} from './goldDailyPlanner';
import {goldStudyDay} from './goldStudyDay';
import {isGoldTopicNumber} from './goldCurriculum';
import {diagnoseGoldTeachingDemand,type GoldTeachingDiagnosis} from './goldTeaching';
import {buildGoldStudyPriority,classifyIvapSignal,findGoldStudyIntervention,type PriorityQuestion,type PriorityReason} from './goldStudyPriority';
export const GOLD_CURRICULUM='gv_adm_c1_2026';
export const GOLD_OPPOSITION='d6414eb0-9de5-4180-a01f-ad2ce932166f';
export type GoldTopicChoice={topicNumber:number;title:string};
export type GoldSectionChoice={epigraph:string;title:string;knowledge:Array<{anchor:string;title:string}>};
export type GoldManual={topicId:string;topicNumber:number;versionId:string};
export type GoldRow=Record<string,unknown>;
export type GoldEligible=PriorityQuestion & {topicNumber:number;versionId:string};
export type GoldManualTarget={topicNumber:number;anchor:string;versionId:string};
export type GoldIntervention={key:string;family:string;questionId:string;failures:number;lastErrorAt:number;manual:GoldManualTarget;basis?:'item_streak'|'family_errors';diagnosis?:GoldTeachingDiagnosis};
export type GoldLearningRoute={stage:'learning'|'review'|'waiting'|'complete'|'unavailable';checkedSections:number;totalSections:number;position:number;topicNumber:number|null;anchor:string|null;versionId:string|null;pendingFamilies:number};
// Planning-only items cannot be passed to a test as full Question objects.
export type GoldPlanningItem={id:string;planningOnly:true};
export type GoldPlanItem=Question|GoldPlanningItem;
export type GoldCoachPlan<Q extends GoldPlanItem=Question>=Omit<CoachTodayPlan,'theory'> & {theory:Q[];gold:{topicChoices?:GoldTopicChoice[];sectionChoices?:GoldSectionChoice[];knowledgeMap?:GoldKnowledgeMap;reviewOverview?:GoldReviewOverview;reviewOnly?:true;eligible:number;families:number;reasons:Record<PriorityReason,number>;manual:GoldManualTarget|null;objectiveLabel?:string;route?:GoldLearningRoute;intervention?:GoldIntervention|null;knowledge?:GoldKnowledgeSummary;memory?:{due:number;selectedDue:number;scheduled:number;deferred:number;nextReviewAt:number|null};planner?:GoldDailyPlan}};
// A local deferral is not a reading or mastery event. It only suppresses
// the exact recommendation until a newer error or manual revision.
export function goldInterventionKey(q:GoldEligible,lastErrorAt:number):string{
 return JSON.stringify([q.family,q.id,q.versionId,q.manualAnchor,lastErrorAt]);
}
const object=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const has=(x:Record<string,unknown>,k:string)=>Object.prototype.hasOwnProperty.call(x,k);
// Only the approved shared training release is admitted; caller separately
// intersects the user's normal question snapshot and practical exclusion list.
export function goldEligibleRow(row:GoldRow,manual:GoldManual,practicalIds:ReadonlySet<string>):GoldEligible|null{
 const a=object(row.audit_metadata),g=object(a.gold_families_v1);
 const id=String(row.id??''),topic=manual.topicNumber;
 const prefix='T'+String(topic).padStart(2,'0');
 if(!isGoldTopicNumber(topic)||!(/^[1-9]\d*$/.test(id))||row.study_topic_id!==manual.topicId||
 row.curriculum_key!==GOLD_CURRICULUM||row.opposition_id!==GOLD_OPPOSITION||row.audit_status!=='approved'||row.private_owner_user_id!==null||
 !['own','academy','official'].includes(String(row.question_origin))||practicalIds.has(id)||
 g.release!=='GOLD-FAMILIES-'+prefix+'-0.1.0'||g.map_version!=='GOLD-MAP-0.5.0'||g.activation_status!=='staged'||
 g.link_status!=='direct'||g.source_version_id!==manual.versionId||
 ['normative_reservation','documentary_reservation'].some(k=>has(g,k))||
 ['normative_reservations','regulatory_reserve','reserve','assessment','assessment_reserved','usage_kind'].some(k=>has(a,k))||
 typeof g.canonical_family_key!=='string'||!g.canonical_family_key.startsWith('GF-'+prefix+'-')||
 typeof g.rule_id!=='string'||!new RegExp('^'+prefix+'-E[0-9]{2}-R[0-9]{3}$').test(g.rule_id))return null;
 const redundancy=object(g.redundancy_candidate);
 return {id,family:g.canonical_family_key,operation:typeof g.cognitive_operation==='string'?g.cognitive_operation:null,
 redundancyGroup:typeof redundancy.group_id==='string'?redundancy.group_id:null,
 direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:classifyIvapSignal(a),
 manualAnchor:g.rule_id,topicNumber:topic,versionId:manual.versionId};
}
// Published manuals also have standalone bold titles. Accept only that exact
// title shape, never an anchor attached to ordinary prose or a guessed section.
// Keep this contract aligned with the server's published-anchor predicate.
function goldManualAnchorLine(body:string,anchor:string):string|null{
 if(!/^T\d{2}-E\d{2}-R\d{3}$/.test(anchor))return null;
 const tag='<a id="'+anchor+'"></a>';
 if(body.split(tag).length!==2)return null;
 const line=body.split(/\r?\n/).find(candidate=>candidate.includes(tag));
 if(!line)return null;
 if(/^#{1,6}\s/.test(line))return line;
 const bold=line.match(/^\*\*([^*<>`\r\n]+)\*\*[ \t]+<a id="(T\d{2}-E\d{2}-R\d{3})"><\/a>(?:[ \t]*`(R\d{3})`)?[ \t]*$/);
 return bold&&bold[1].trim()&&bold[2]===anchor&&(!bold[3]||bold[3]===anchor.slice(-4))?line:null;
}
export function hasGoldManualAnchor(body:string,anchor:string):boolean{
 return goldManualAnchorLine(body,anchor)!==null;
}
// Use the exact published heading, not a guessed concept or a question answer.
export function goldManualHeading(body:string,anchor:string):string|null{
 const line=goldManualAnchorLine(body,anchor);
 if(!line)return null;
 const label=line?.replace(/^#{1,6}\s+/,'').replace(/<[^>]*>/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[*_`]/g,'').replace(/\s+#+\s*$/,'').replace(/\s+/g,' ').trim();
 const suffix=' '+anchor.slice(-4);
 const readable=label?.endsWith(suffix)?label.slice(0,-suffix.length).trim():label;
 return readable&&readable.length<=300?readable:null;
}
// The server still authorizes and assigns the actual questions. Guided plans
// prioritize unresolved evidence rather than padding a block with correct items.
export type GoldSectionSelection={
 pendingFamilies:ReadonlySet<string>;
 deferredFamilies:ReadonlySet<string>;
 unansweredIds:ReadonlySet<string>;
 incorrectIds:ReadonlySet<string>;
};
export function goldTeachingSection(pool:readonly GoldEligible[],focus:GoldEligible,selection?:GoldSectionSelection):string[]{
 const units=new Map<string,GoldEligible>();
 const rank=(q:GoldEligible)=>!selection?0:selection.incorrectIds.has(q.id)?0:selection.unansweredIds.has(q.id)?1:2;
 const compare=(a:GoldEligible,b:GoldEligible)=>Number(b.id===focus.id)-Number(a.id===focus.id)||
  Number(b.family===focus.family)-Number(a.family===focus.family)||rank(a)-rank(b)||Number(a.id)-Number(b.id);
 for(const q of pool.filter(q=>q.topicNumber===focus.topicNumber&&q.versionId===focus.versionId&&q.manualAnchor===focus.manualAnchor&&
  (!selection||q.id===focus.id||(selection.pendingFamilies.has(q.family)&&!selection.deferredFamilies.has(q.family)&&rank(q)<2))).sort(compare)){
  const unit=q.redundancyGroup||'id:'+q.id;
  if(!units.has(unit))units.set(unit,q);
 }
 const focused=[...units.values()].filter(q=>q.family===focus.family).sort(compare).slice(0,3);
 const others=new Map<string,GoldEligible>();
 for(const q of [...units.values()].filter(q=>q.family!==focus.family).sort((a,b)=>rank(a)-rank(b)||Number(a.id)-Number(b.id)))if(!others.has(q.family))others.set(q.family,q);
 return [...focused,...others.values()].sort(compare).slice(0,5)
  .sort((a,b)=>Number(a.id===focus.id)-Number(b.id===focus.id)||Number(b.family===focus.family)-Number(a.family===focus.family)||Number(a.id)-Number(b.id)).map(q=>q.id);
}
export function buildGoldCoachPlan<Q extends GoldPlanItem>(questions:Q[],metadata:GoldEligible[],activity:ScoredActivity[],minutes:number,now:number,deferred:ReadonlySet<string>=new Set(),deferredFocusIds:ReadonlySet<string>=new Set()):GoldCoachPlan<Q>{
 if(!Number.isFinite(now)||!Number.isFinite(minutes))throw Error('Sesión experimental no válida.');
 const budget=Math.max(5,Math.min(60,Math.round(minutes)));
 const byId=new Map(questions.filter(q=>!('correctAnswer' in q)||q.correctAnswer!==null).map(q=>[q.id,q]));
 const pool=metadata.filter(q=>byId.has(q.id)&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment);
 const deferredFamilies=new Set(pool.filter(q=>deferredFocusIds.has(q.id)).map(q=>q.family));
 const available=pool.filter(q=>!deferredFamilies.has(q.family));
 const profile=buildGoldKnowledgeProfile(pool,activity,now);
 const knowledge=summarizeGoldKnowledge(profile,deferredFamilies);
 const candidates=buildGoldStudyPriority(available,activity,pool.length,now);
 const candidateFamilies=new Set(candidates.map(c=>c.family));
 // A new plan may not reopen a family answered today. An already saved second
 // round remains under the server's existing two-round limit.
 const pending=findGoldStudyIntervention(available.filter(q=>candidateFamilies.has(q.family)),activity,now);
 const focus=pending?pool.find(q=>q.id===pending.questionId):undefined;
 const key=focus&&pending?goldInterventionKey(focus,pending.lastErrorAt):null;
 const teaching=focus&&pending&&key&&!deferred.has(key)?{
  family:focus.family,questionId:focus.id,questionIds:goldTeachingSection(pool,focus),
 }:null;
 const planner=buildGoldDailyPlan({questions:pool,activity,minutes:budget,now,deferredFamilies,teaching,allowAdditional:true});
 const block=planner.blocks[0];
 const queue=block?candidates.filter(c=>block.questionIds.includes(c.questionId)):[];
 const reasons:Record<PriorityReason,number>={repair:0,confirm:0,discover:0,retention:0};
 for(const c of queue)reasons[c.reason]++;
 const scheduled=profile.filter(f=>!deferredFamilies.has(f.family)&&f.suggestedReviewAt!==null&&!f.reviewDue);
 const selectedFamilies=new Set((block?.questionIds??[]).map(id=>pool.find(q=>q.id===id)!.family));
 const memory={due:knowledge.reviewDue,selectedDue:profile.filter(f=>f.reviewDue&&selectedFamilies.has(f.family)).length,
  scheduled:scheduled.length,deferred:knowledge.deferred,nextReviewAt:scheduled.length?Math.min(...scheduled.map(f=>f.suggestedReviewAt!)):null};
 const first=block&&pool.find(q=>q.id===block.questionIds[0]);
 const manual=first?.manualAnchor?{topicNumber:first.topicNumber,anchor:first.manualAnchor,versionId:first.versionId}:null;
 const theory=(block?.questionIds??[]).map(id=>byId.get(id)!).filter(Boolean);
 const start=goldStudyDay(now).start;
 const ids=new Set(pool.map(q=>q.id));
 const todayCount=new Set(activity.filter(a=>ids.has(a.questionId)&&a.sessionId&&typeof a.isCorrect==='boolean'&&Number.isFinite(Date.parse(a.answeredAt))&&Date.parse(a.answeredAt)>=start&&Date.parse(a.answeredAt)<=now).map(a=>a.questionId)).size;
 const title=block?block.kind==='review'?'Repaso de hoy':block.kind==='repair'?'Corregir dificultades':'Avanzar por el temario':
  planner.state==='complete'?'Objetivo orientativo de hoy cubierto':pool.length?'Tu plan está al día':'Piloto sin material disponible';
 const description=block?block.reason:planner.state==='complete'?'Has alcanzado el objetivo orientativo. No quedan bloques guiados elegibles ahora. Si quieres seguir estudiando, puedes utilizar el entrenador habitual.':
  'No hay bloques guiados elegibles ahora. Puedes continuar con el entrenador habitual; GOLD respetará las próximas revisiones y las exclusiones.';
 const base:GoldCoachPlan<Q>={kind:theory.length?'practice':pool.length?'waiting':'empty',title,description,
 theory,case:null,caseQuestionCount:0,study:null,todayCount,budget,estimatedMinutes:block?.estimatedMinutes??0,practicalUnavailable:false,
 gold:{eligible:pool.length,families:new Set(pool.map(q=>q.family)).size,reasons,manual,intervention:null,knowledge,memory,planner}};
 if(block?.mode!=='study'||!focus||!pending||!key||!focus.manualAnchor)return base;
 const targetManual={topicNumber:focus.topicNumber,anchor:focus.manualAnchor,versionId:focus.versionId};
 const focusItem=byId.get(focus.id)!;
 return {...base,kind:'study',title:'Repasa antes de practicar',
 description:'Revisa el apartado del Tema '+focus.topicNumber+' y después comprueba tu comprensión. El plan reserva hasta '+block.reservedMinutes+' minutos orientativos para las dos posibles rondas.',
 study:{topicNumber:targetManual.topicNumber,anchor:targetManual.anchor},
 gold:{...base.gold,manual:targetManual,intervention:{key,family:focus.family,questionId:focus.id,failures:pending.failures,lastErrorAt:pending.lastErrorAt,manual:targetManual,basis:pending.basis,diagnosis:'text' in focusItem?diagnoseGoldTeachingDemand(focusItem.text,focus.operation):undefined}}};
}
