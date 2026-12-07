// FF-04: read only the server-authorized GOLD pool. Never fall back to the
// ordinary question bank, including when authorization or a page fails.
import {getSafeSupabaseSession,supabase} from './supabaseClient';
import {loadC1ConceptActivity} from './c1TrainingProgressApi';
import {loadC1PracticalQuestionIds} from './c1QuestionKind';
import {getQuestionOriginContext,allowedQuestionOrigins} from './questionOriginPreference';
import {listStudyTopics,getStudyVersionBody} from '../features/studyTopics/studyTopicsApi';
import {mapQuestion} from './quantiaMappers';
import type {Question} from '../types';
import {isGoldTopicNumber} from './goldCurriculum';
import {GOLD_CURRICULUM,goldEligibleRow,hasGoldManualAnchor,goldManualHeading,buildGoldCoachPlan,type GoldManual,type GoldEligible,type GoldCoachPlan,type GoldPlanItem,type GoldPlanningItem,type GoldRow} from './goldCoachPlan';
import {buildGoldGuidedRoutePlan} from './goldGuidedRoute';

export async function checkGoldPilotAccess(userId:string):Promise<boolean>{
 if(!userId||(await getSafeSupabaseSession())?.user.id!==userId)return false;
 const {data,error}=await supabase.from('gold_pilot_access_v1').select('enabled').single();
 if(error)throw error;
 return data?.enabled===true&&(await getSafeSupabaseSession())?.user.id===userId;
}
async function assertGoldPilotAccess(userId:string){
 if(!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
}

// Reuse the same protected view, permissions and editorial metadata.
// Neither statements, options nor correct answers are transferred for planning.
export const GOLD_PLANNING_COLUMNS='id,study_topic_id,curriculum_key,opposition_id,audit_status,private_owner_user_id,question_origin,audit_metadata' as const;
const PLANNING_TEXT_COLUMNS=['pregunta','opcion_a','opcion_b','opcion_c','opcion_d'] as const;
export const loadGoldSequentialCoach=(userId:string,minutes:number,deferred:ReadonlySet<string>=new Set(),deferredFocusIds:ReadonlySet<string>=new Set())=>
 loadGoldCoach<GoldPlanningItem>(userId,minutes,deferred,deferredFocusIds,true,true,row=>({id:String(row.id),planningOnly:true}));
// Preserve the full-object contract of the existing non-guided adapter.
export function loadGoldPersonalCoach(userId:string,minutes:number,deferred:ReadonlySet<string>=new Set(),deferredFocusIds:ReadonlySet<string>=new Set(),sequential=false):Promise<GoldCoachPlan>{
 return loadGoldCoach<Question>(userId,minutes,deferred,deferredFocusIds,sequential,false,mapQuestion);
}
async function loadGoldCoach<Q extends GoldPlanItem>(userId:string,minutes:number,deferred:ReadonlySet<string>,deferredFocusIds:ReadonlySet<string>,sequential:boolean,compact:boolean,mapPlanRow:(row:GoldRow)=>Q|null):Promise<GoldCoachPlan<Q>>{
 await assertGoldPilotAccess(userId);
 const origin=await getQuestionOriginContext();
 if(origin.userId!==userId)throw Error('Contexto de preguntas no válido.');
 const [activity,catalog,practicalIds]=await Promise.all([
   loadC1ConceptActivity(userId,{confirmedOnly:true}),listStudyTopics(GOLD_CURRICULUM),loadC1PracticalQuestionIds(),
 ]);
 const manuals=new Map<string,GoldManual>();
 for(const t of catalog){
   const version=t.documents.find(d=>d.kind==='manual')?.current;
   if(t.status==='published'&&isGoldTopicNumber(t.topicNumber)&&version?.status==='published'){
     manuals.set(t.id,{topicId:t.id,topicNumber:t.topicNumber,versionId:version.id});
   }
 }
 const questions:Q[]=[],metadata:GoldEligible[]=[];
 const seen=new Set<string>();
 if(manuals.size){
   // Keep exact-count and eligibility checks. Bound concurrency to avoid
   // serial network waits without flooding the protected bank endpoint.
   const pageSize=500,maxConcurrentPages=3;
   const readPage=async(offset:number)=>{
     let query=supabase.from('gold_training_questions_v1').select(compact?GOLD_PLANNING_COLUMNS:'*',{count:'exact'})
       .in('question_origin',allowedQuestionOrigins(origin.preference));
     if(compact){
       // Server-side executable-content checks. Nulls and blank content fail
       // the regex predicates; canonical answer keys are checked but not read.
       // Actual assigned questions still undergo mapQuestion at launch.
       for(const column of PLANNING_TEXT_COLUMNS)query=query.not(column,'match','^[[:space:]]*$');
       query=query.filter('respuesta_correcta','imatch','^[[:space:]]*[a-d1-4][[:space:]]*$');
     }
     const {data,error,count}=await query.order('id',{ascending:true}).range(offset,offset+pageSize-1);
     if(error)throw error;
     return {rows:data??[],count};
   };
   const first=await readPage(0);
   const expected=first.count;
   if(expected===null||!Number.isSafeInteger(expected)||expected<0)throw Error('El banco ha cambiado durante la lectura.');
   let read=0;
   const consume=(page:Awaited<ReturnType<typeof readPage>>,offset:number)=>{
     if(page.count!==expected)throw Error('El banco ha cambiado durante la lectura.');
     if(page.rows.length!==Math.min(pageSize,expected-offset))throw Error('Lectura incompleta del banco experimental.');
     read+=page.rows.length;
     for(const row of page.rows){
       const id=String(row.id??'');
       if(seen.has(id))throw Error('Lectura inconsistente del banco experimental.');
       seen.add(id);
       const manual=manuals.get(String(row.study_topic_id));
       if(!manual)continue;
       const item=goldEligibleRow(row,manual,practicalIds);
       const question=mapPlanRow(row);
       if(!item||!question||question.id!==item.id||('correctAnswer' in question&&question.correctAnswer===null))continue;
       metadata.push(item);questions.push(question);
     }
   };
   consume(first,0);
   for(let offset=pageSize;offset<expected;offset+=pageSize*maxConcurrentPages){
     const offsets=Array.from({length:maxConcurrentPages},(_,i)=>offset+i*pageSize).filter(n=>n<expected);
     const pages=await Promise.all(offsets.map(readPage));
     pages.forEach((page,i)=>consume(page,offsets[i]));
   }
   if(read!==expected)throw Error('Lectura incompleta del banco experimental.');
 }
 const planningNow=Date.now();
 let plan=buildGoldCoachPlan(questions,metadata,activity,minutes,planningNow,deferred,deferredFocusIds);
 const adaptiveBase=plan;
 if(sequential)plan=buildGoldGuidedRoutePlan(adaptiveBase,questions,metadata,activity,planningNow,deferredFocusIds);
 const target=plan.gold.manual;
 if(target){
   try{
     const body=await getStudyVersionBody(target.versionId);
     if(sequential&&!hasGoldManualAnchor(body,target.anchor))throw Error('Anclaje no disponible');
     if(sequential){
       const anchors=[...body.matchAll(/<a id="(T\d{2}-E\d{2}-R\d{3})"><\/a>/g)].map(m=>m[1]).filter(anchor=>hasGoldManualAnchor(body,anchor));
       plan=buildGoldGuidedRoutePlan(adaptiveBase,questions,metadata,activity,planningNow,deferredFocusIds,anchors);
     }
     const current=plan.gold.manual;
     if(!current||!hasGoldManualAnchor(body,current.anchor))throw Error('Anclaje no disponible');
     const label=goldManualHeading(body,current.anchor);if(label)plan.gold.objectiveLabel=label;
   }catch{
     if(sequential)throw Error('No se puede verificar el apartado del recorrido. Reintenta sin cambiar de tema.');
     if(plan.gold.intervention)plan=buildGoldCoachPlan(questions,metadata,activity,minutes,planningNow,new Set([...deferred,plan.gold.intervention.key]),deferredFocusIds);
     plan.gold.manual=null;
   }
 }
 const finalOrigin=await getQuestionOriginContext();
 if((await getSafeSupabaseSession())?.user.id!==userId||finalOrigin.userId!==userId||finalOrigin.preference!==origin.preference)
   throw Error('El contexto de estudio ha cambiado.');
 // A revoked grant or global shutdown must reject the entire in-flight plan,
 // even if earlier pages were successfully authorized.
 await assertGoldPilotAccess(userId);
 return plan;
}
