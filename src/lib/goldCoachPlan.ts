// GL-04: pure adapter for the existing C1 coach. No persistence or user identifiers.
import type {Question} from '../types';
import type {ScoredActivity} from './c1CaseProgress';
import type {CoachTodayPlan} from './c1PersonalCoach';
import {buildGoldStudyPriority,classifyIvapSignal,type PriorityQuestion,type PriorityReason} from './goldStudyPriority';
export const GOLD_CURRICULUM='gv_adm_c1_2026';
export const GOLD_OPPOSITION='d6414eb0-9de5-4180-a01f-ad2ce932166f';
export type GoldManual={topicId:string;topicNumber:number;versionId:string};
export type GoldRow=Record<string,unknown>;
export type GoldEligible=PriorityQuestion & {topicNumber:number;versionId:string};
export type GoldCoachPlan=CoachTodayPlan & {gold:{eligible:number;families:number;reasons:Record<PriorityReason,number>;manual:{topicNumber:number;anchor:string;versionId:string}|null}};
const object=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const has=(x:Record<string,unknown>,k:string)=>Object.prototype.hasOwnProperty.call(x,k);
// Only the approved shared training release is admitted; caller separately
// intersects the user's normal question snapshot and practical exclusion list.
export function goldEligibleRow(row:GoldRow,manual:GoldManual,practicalIds:ReadonlySet<string>):GoldEligible|null{
 const a=object(row.audit_metadata),g=object(a.gold_families_v1);
 const id=String(row.id??''),topic=manual.topicNumber;
 const prefix='T'+String(topic).padStart(2,'0');
 if(!Number.isInteger(topic)||topic<1||topic>11||!(/^[1-9]\d*$/.test(id))||row.study_topic_id!==manual.topicId||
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
// Only a heading containing the explicit anchor is accepted by the reader.
export function hasGoldManualAnchor(body:string,anchor:string):boolean{
 if(!/^T\d{2}-E\d{2}-R\d{3}$/.test(anchor))return false;
 return body.split(/\r?\n/).some(line=>/^#{1,6}\s/.test(line)&&line.includes('<a id="'+anchor+'"></a>'));
}
export function buildGoldCoachPlan(questions:Question[],metadata:GoldEligible[],activity:ScoredActivity[],minutes:number,now:number):GoldCoachPlan{
 if(!Number.isFinite(now)||!Number.isFinite(minutes))throw Error('Sesión experimental no válida.');
 const budget=Math.max(5,Math.min(60,Math.round(minutes)));
 const byId=new Map(questions.filter(q=>q.correctAnswer!==null).map(q=>[q.id,q]));
 const pool=metadata.filter(q=>byId.has(q.id));
 const queue=buildGoldStudyPriority(pool,activity,budget,now);
 const reasons:Record<PriorityReason,number>={repair:0,confirm:0,discover:0,retention:0};
 for(const c of queue)reasons[c.reason]++;
 const first=queue.find(c=>c.reason==='repair'||c.reason==='confirm')??queue[0];
 const target=first?pool.find(q=>q.id===first.questionId):undefined;
 const manual=target?.manualAnchor?{topicNumber:target.topicNumber,anchor:target.manualAnchor,versionId:target.versionId}:null;
 const theory=queue.map(c=>byId.get(c.questionId)!).filter(Boolean);
 const start=new Date(now);start.setHours(0,0,0,0);
 const ids=new Set(pool.map(q=>q.id));
 const todayCount=new Set(activity.filter(a=>ids.has(a.questionId)&&typeof a.isCorrect==='boolean'&&Number.isFinite(Date.parse(a.answeredAt))&&Date.parse(a.answeredAt)>=start.getTime()&&Date.parse(a.answeredAt)<=now).map(a=>a.questionId)).size;
 const desc=[reasons.repair+' refuerzo',reasons.confirm+' comprobación',reasons.discover+' nuevos',reasons.retention+' repaso'].join(' · ');
 return {kind:theory.length?'practice':pool.length?'waiting':'empty',title:theory.length?'Aprendizaje dirigido':pool.length?'Sin preguntas pendientes en el piloto':'Piloto sin material disponible',
 description:theory.length?desc:'Puedes volver al entrenador habitual. No se añadirán preguntas fuera del piloto.',
 theory,case:null,caseQuestionCount:0,study:null,todayCount,budget,estimatedMinutes:theory.length,practicalUnavailable:false,
 gold:{eligible:pool.length,families:new Set(pool.map(q=>q.family)).size,reasons,manual}};
}
