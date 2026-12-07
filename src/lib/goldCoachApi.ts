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
import {createGoldGuidedRoutePlanner} from './goldGuidedRoute';
import {buildGoldSectionChoices,isGoldStudySelection} from './goldStudyScope';
import {buildGoldKnowledgeMap} from './goldKnowledgeMap';
import {buildGoldReviewSnapshot,buildGoldReviewPlan} from './goldReview';
import type {GoldSectionChoice} from './goldCoachPlan';

export async function checkGoldPilotAccess(userId:string):Promise<boolean>{
 if(!userId||(await getSafeSupabaseSession())?.user.id!==userId){clearGoldPlanningIndex();return false;}
 const {data,error}=await supabase.from('gold_pilot_access_v1').select('enabled').single();
 if(error){clearGoldPlanningIndex();throw error;}
 const allowed=data?.enabled===true&&(await getSafeSupabaseSession())?.user.id===userId;
 if(!allowed)clearGoldPlanningIndex();
 return allowed;
}
async function assertGoldPilotAccess(userId:string){
 if(!await checkGoldPilotAccess(userId))throw Error('Acceso GOLD-LEARNING no autorizado.');
}

// Reuse the same protected view, permissions and editorial metadata.
// Neither statements, options nor correct answers are transferred for planning.
export const GOLD_PLANNING_COLUMNS='id,study_topic_id,curriculum_key,opposition_id,audit_status,private_owner_user_id,question_origin,audit_metadata' as const;
const PLANNING_TEXT_COLUMNS=['pregunta','opcion_a','opcion_b','opcion_c','opcion_d'] as const;
// One short-lived in-memory slot, never persisted. No answers, question text,
// history or permission decisions are cached. Every consumer rechecks access.
export const GOLD_PLANNING_INDEX_TTL_MS=60_000;
type IndexSnapshot={key:string;expiresAt:number;rows:Promise<GoldRow[]>};
let indexSnapshot:IndexSnapshot|null=null;
export function clearGoldPlanningIndex(){indexSnapshot=null;}
function planningSnapshot(key:string,origins:string[],fresh:boolean):IndexSnapshot{
 const now=Date.now();
 if(!fresh&&indexSnapshot?.key===key&&indexSnapshot.expiresAt>now)return indexSnapshot;
 const entry:IndexSnapshot={key,expiresAt:now+GOLD_PLANNING_INDEX_TTL_MS,rows:readBankRows(origins,true)};
 indexSnapshot=entry;
 void entry.rows.catch(()=>{if(indexSnapshot===entry)clearGoldPlanningIndex();});
 return entry;
}
async function readBankRows(origins:string[],compact:boolean):Promise<GoldRow[]>{
 const pageSize=500,maxConcurrentPages=3;
 const readPage=async(offset:number):Promise<{rows:GoldRow[];count:number|null}>=>{
   const source=supabase.from('gold_training_questions_v1');
   // Separate literal selects keep PostgREST's type-level parser sound.
   if(compact){
     let query=source.select(GOLD_PLANNING_COLUMNS,{count:'exact'}).in('question_origin',origins);
     for(const column of PLANNING_TEXT_COLUMNS)query=query.not(column,'match','^[[:space:]]*$');
     query=query.filter('respuesta_correcta','imatch','^[[:space:]]*[a-d1-4][[:space:]]*$');
     const {data,error,count}=await query.order('id',{ascending:true}).range(offset,offset+pageSize-1);
     if(error)throw error;
     return {rows:data??[],count};
   }
   const {data,error,count}=await source.select('*',{count:'exact'}).in('question_origin',origins)
     .order('id',{ascending:true}).range(offset,offset+pageSize-1);
   if(error)throw error;
   return {rows:data??[],count};
 };
 const first=await readPage(0);
 const expected=first.count;
 if(expected===null||!Number.isSafeInteger(expected)||expected<0)throw Error('El banco ha cambiado durante la lectura.');
 const rows:GoldRow[]=[],seen=new Set<string>();
 const consume=(page:Awaited<ReturnType<typeof readPage>>,offset:number)=>{
   if(page.count!==expected)throw Error('El banco ha cambiado durante la lectura.');
   if(page.rows.length!==Math.min(pageSize,expected-offset))throw Error('Lectura incompleta del banco experimental.');
   for(const row of page.rows){
     const id=String(row.id??'');
     if(seen.has(id))throw Error('Lectura inconsistente del banco experimental.');
     seen.add(id);rows.push(row);
   }
 };
 consume(first,0);
 for(let offset=pageSize;offset<expected;offset+=pageSize*maxConcurrentPages){
   const offsets=Array.from({length:maxConcurrentPages},(_,i)=>offset+i*pageSize).filter(n=>n<expected);
   const pages=await Promise.all(offsets.map(readPage));
   pages.forEach((page,i)=>consume(page,offsets[i]));
 }
 if(rows.length!==expected)throw Error('Lectura incompleta del banco experimental.');
 return rows;
}
export const loadGoldSequentialCoach=(userId:string,minutes:number,deferred:ReadonlySet<string>=new Set(),deferredFocusIds:ReadonlySet<string>=new Set(),options:{freshIndex?:boolean;topicNumber?:number;epigraph?:string;anchor?:string;mapDeferredFocusIds?:ReadonlySet<string>;reviewOnly?:true;examDay?:string}={})=>
 loadGoldCoach<GoldPlanningItem>(userId,minutes,deferred,deferredFocusIds,true,true,row=>({id:String(row.id),planningOnly:true}),options.freshIndex===true,options.topicNumber,options.epigraph,options.anchor,options.mapDeferredFocusIds,options.reviewOnly,options.examDay);
// Preserve the full-object contract of the existing non-guided adapter.
export function loadGoldPersonalCoach(userId:string,minutes:number,deferred:ReadonlySet<string>=new Set(),deferredFocusIds:ReadonlySet<string>=new Set(),sequential=false):Promise<GoldCoachPlan>{
 return loadGoldCoach<Question>(userId,minutes,deferred,deferredFocusIds,sequential,false,mapQuestion);
}
async function loadGoldCoach<Q extends GoldPlanItem>(userId:string,minutes:number,deferred:ReadonlySet<string>,deferredFocusIds:ReadonlySet<string>,sequential:boolean,compact:boolean,mapPlanRow:(row:GoldRow)=>Q|null,freshIndex=false,topicNumber?:number,epigraph?:string,anchor?:string,mapDeferredFocusIds?:ReadonlySet<string>,reviewOnly?:true,examDay?:string):Promise<GoldCoachPlan<Q>>{
 if(topicNumber!==undefined&&!isGoldTopicNumber(topicNumber))throw Error('Tema GOLD no válido.');
 if(!isGoldStudySelection({topicNumber:topicNumber??null,epigraph,anchor,reviewOnly,examDay}))throw Error('Ámbito de estudio GOLD no válido.');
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
 let questions:Q[]=[],metadata:GoldEligible[]=[];
 const availableTopicIds=new Set<string>();
 const fullMapPool:GoldEligible[]=[];
 const origins=allowedQuestionOrigins(origin.preference);
 const indexKey=JSON.stringify([userId,origin.preference,[...origins].sort(),
   [...manuals.values()].map(m=>[m.topicId,m.topicNumber,m.versionId]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),
   [...practicalIds].sort()]);
 let snapshot:IndexSnapshot|null=null;
 if(compact&&indexSnapshot?.key!==indexKey)clearGoldPlanningIndex();
 if(manuals.size){
   snapshot=compact?planningSnapshot(indexKey,origins,freshIndex):null;
   const rows=await (snapshot?snapshot.rows:readBankRows(origins,false));
   if(snapshot&&indexSnapshot!==snapshot)throw Error('El contexto de estudio ha cambiado.');
   for(const row of rows){
     const manual=manuals.get(String(row.study_topic_id));
     // Scope the eligible pool before building either the knowledge profile or route.
     // Keep the authorized index shared, so topic changes do not reload the bank.
     if(!manual)continue;
     const item=goldEligibleRow(row,manual,practicalIds);
     const question=mapPlanRow(row);
     if(!item||!question||question.id!==item.id||('correctAnswer' in question&&question.correctAnswer===null))continue;
     availableTopicIds.add(manual.topicId);
     if(mapDeferredFocusIds!==undefined||reviewOnly||topicNumber!==undefined)fullMapPool.push(item);
     if(topicNumber!==undefined&&manual.topicNumber!==topicNumber)continue;
     metadata.push(item);questions.push(question);
   }
 }
 // Load at most the selected topic's published manual, including when no
 // next block remains. Never fall back to another rule if a selection is stale.
 let sectionChoices:GoldSectionChoice[]|undefined;
 let selectedBody:{versionId:string;body:string}|undefined;
 if(topicNumber!==undefined){
   sectionChoices=[];
   const versions=[...new Set(metadata.map(q=>q.versionId))];
   if(versions.length>1)throw Error('No se puede identificar un manual GOLD único para este tema.');
   if(versions.length===1){
     const versionId=versions[0];
     try{
       const body=await getStudyVersionBody(versionId);
       selectedBody={versionId,body};
       sectionChoices=buildGoldSectionChoices(body,topicNumber,versionId,metadata);
     }catch{throw Error('No se puede verificar el apartado del recorrido. Reintenta sin cambiar de tema.');}
   }
   if(epigraph!==undefined){
     const available=new Set(sectionChoices.filter(s=>s.epigraph===epigraph).flatMap(s=>s.knowledge)
       .filter(k=>anchor===undefined||k.anchor===anchor).map(k=>k.anchor));
     metadata=metadata.filter(q=>q.manualAnchor&&available.has(q.manualAnchor));
     const ids=new Set(metadata.map(q=>q.id));
     questions=questions.filter(q=>ids.has(q.id));
   }
 }
 const planningNow=Date.now();
 const scopedIds=topicNumber===undefined?null:new Set(metadata.map(q=>q.id));
 const scopedActivity=scopedIds?activity.filter(e=>scopedIds.has(e.questionId)):activity;
 let plan=buildGoldCoachPlan(questions,metadata,scopedActivity,minutes,planningNow,deferred,deferredFocusIds);
 const review=mapDeferredFocusIds!==undefined||reviewOnly?buildGoldReviewSnapshot(fullMapPool,metadata,activity,planningNow,mapDeferredFocusIds??deferredFocusIds,deferredFocusIds,examDay):undefined;
 if(reviewOnly&&review)plan=buildGoldReviewPlan(plan,questions,review);
 const adaptiveBase=plan;
 const guided=sequential&&!reviewOnly?createGoldGuidedRoutePlanner(adaptiveBase,questions,metadata,scopedActivity,planningNow,deferredFocusIds,topicNumber!==undefined?{metadata:fullMapPool,activity}:undefined):null;
 if(guided)plan=guided();
 const target=plan.gold.manual;
 if(target){
   try{
     const body=selectedBody?.versionId===target.versionId?selectedBody.body:await getStudyVersionBody(target.versionId);
     if(sequential&&!hasGoldManualAnchor(body,target.anchor))throw Error('Anclaje no disponible');
     if(guided){
       const anchors=[...body.matchAll(/<a id="(T\d{2}-E\d{2}-R\d{3})"><\/a>/g)].map(m=>m[1]).filter(anchor=>hasGoldManualAnchor(body,anchor));
       plan=guided(anchors);
     }
     const current=plan.gold.manual;
     if(!current||!hasGoldManualAnchor(body,current.anchor))throw Error('Anclaje no disponible');
     const label=goldManualHeading(body,current.anchor);if(label)plan.gold.objectiveLabel=label;
   }catch{
     if(sequential)throw Error('No se puede verificar el apartado del recorrido. Reintenta sin cambiar de tema.');
     if(plan.gold.intervention)plan=buildGoldCoachPlan(questions,metadata,scopedActivity,minutes,planningNow,new Set([...deferred,plan.gold.intervention.key]),deferredFocusIds);
     plan.gold.manual=null;
   }
 }
 // A verified, fully checked rule remains readable without forcing another
 // attempt or treating reading as scored evidence.
 if(anchor&&topicNumber!==undefined&&selectedBody&&plan.gold.route?.stage==='complete'){
   const choice=sectionChoices?.flatMap(s=>s.knowledge).find(k=>k.anchor===anchor);
   if(choice)plan.gold={...plan.gold,manual:{topicNumber,anchor,versionId:selectedBody.versionId},objectiveLabel:choice.title};
 }
 const finalOrigin=await getQuestionOriginContext();
 if((await getSafeSupabaseSession())?.user.id!==userId||finalOrigin.userId!==userId||finalOrigin.preference!==origin.preference||snapshot&&indexSnapshot!==snapshot){
   if(snapshot&&indexSnapshot===snapshot)clearGoldPlanningIndex();
   throw Error('El contexto de estudio ha cambiado.');
 }
 // A revoked grant or global shutdown must reject the entire in-flight plan,
 // even if earlier pages were successfully authorized.
 await assertGoldPilotAccess(userId);
 if(snapshot&&indexSnapshot!==snapshot)throw Error('El contexto de estudio ha cambiado.');
 // Only published topics with protected, executable material can be selected.
 plan.gold.topicChoices=[...new Map(catalog.filter(t=>manuals.has(t.id)&&availableTopicIds.has(t.id))
  .map(t=>[t.topicNumber,{topicNumber:t.topicNumber,title:t.title?.trim()||'Tema '+t.topicNumber}] as const)).values()]
  .sort((a,b)=>a.topicNumber-b.topicNumber);
 if(sectionChoices!==undefined)plan.gold.sectionChoices=sectionChoices;
 if(review)plan.gold.reviewOverview=review.overview;
 if(mapDeferredFocusIds!==undefined){
   const published=[...new Map(catalog.filter(t=>manuals.has(t.id)).map(t=>[t.topicNumber,{topicNumber:t.topicNumber,title:t.title?.trim()||'Tema '+t.topicNumber}] as const)).values()];
   plan.gold.knowledgeMap=buildGoldKnowledgeMap(fullMapPool,activity,planningNow,mapDeferredFocusIds,published,topicNumber,sectionChoices);
 }
 if(topicNumber!==undefined&&plan.gold.planner)plan.gold.planner={...plan.gold.planner,topics:plan.gold.planner.topics.filter(t=>t.topicNumber===topicNumber)};
 return plan;
}
