// GL-04: uses the same authenticated session, question origin and reader APIs
// as the current C1 coach. No new endpoint, grants, or persistent statistics.
import {getSafeSupabaseSession,supabase} from './supabaseClient';
import {loadC1ConceptActivity} from './c1TrainingProgressApi';
import {getQuestionSnapshotFromTables} from './quantia/questionQueries';
import {loadC1PracticalQuestionIds} from './c1QuestionKind';
import {getQuestionOriginContext,allowedQuestionOrigins} from './questionOriginPreference';
import {listStudyTopics,getStudyVersionBody} from '../features/studyTopics/studyTopicsApi';
import {mapQuestion} from './quantiaMappers';
import {GOLD_CURRICULUM,GOLD_OPPOSITION,goldEligibleRow,hasGoldManualAnchor,buildGoldCoachPlan,goldPracticeFallback,type GoldManual,type GoldEligible,type GoldCoachPlan} from './goldCoachPlan';

export async function loadGoldPersonalCoach(userId:string,minutes:number,deferred:ReadonlySet<string>=new Set()):Promise<GoldCoachPlan>{
 if(!userId||(await getSafeSupabaseSession())?.user.id!==userId)throw Error('Sesión de estudio no válida.');
 const origin=await getQuestionOriginContext();
 if(origin.userId!==userId)throw Error('Contexto de preguntas no válido.');
 const [questions,activity,catalog,practicalIds]=await Promise.all([
   getQuestionSnapshotFromTables({curriculum:GOLD_CURRICULUM,maxQuestions:5000,questionScope:'all',contentKind:'theory'}),
   loadC1ConceptActivity(userId),listStudyTopics(GOLD_CURRICULUM),loadC1PracticalQuestionIds(),
 ]);
 const manuals=new Map<string,GoldManual>();
 for(const t of catalog){
   const version=t.documents.find(d=>d.kind==='manual')?.current;
   if(t.status==='published'&&t.topicNumber>=1&&t.topicNumber<=11&&version?.status==='published'){
     manuals.set(t.id,{topicId:t.id,topicNumber:t.topicNumber,versionId:version.id});
   }
 }
 const authorized=new Map(questions.filter(q=>q.correctAnswer!==null).map(q=>[q.id,q]));
 const metadata:GoldEligible[]=[];
 if(manuals.size){
   // Private intake and assessment material are never read from the browser.
   // The current allowlisted staged releases were audited to have zero linked
   // assessment rows. A live server-side assessment gate is required before rollout.
   let expected:number|null=null,read=0;
   for(let offset=0;;offset+=500){
     const {data,error,count}=await supabase.from('preguntas').select('*',{count:'exact'})
       .eq('curriculum_key',GOLD_CURRICULUM).eq('opposition_id',GOLD_OPPOSITION)
       .eq('audit_status','approved').is('private_owner_user_id',null)
       .in('question_origin',allowedQuestionOrigins(origin.preference))
       .in('study_topic_id',[...manuals.keys()]).order('id').range(offset,offset+499);
     if(error)throw error;
     if(count===null||(expected!==null&&count!==expected))throw Error('El banco ha cambiado durante la lectura.');
     expected=count;
     const page=data??[];read+=page.length;
     for(const row of page){
       const manual=manuals.get(String(row.study_topic_id));
       if(!manual)continue;
       const item=goldEligibleRow(row,manual,practicalIds);
       if(!item)continue;
       const snapshot=authorized.get(item.id);
       const fresh=mapQuestion(row);
       // Never launch a question whose visible answer or alternatives changed
       // between the authorized snapshot and the metadata read.
       if(!snapshot||!fresh||fresh.correctAnswer!==snapshot.correctAnswer||fresh.text!==snapshot.text||
         JSON.stringify(fresh.options)!==JSON.stringify(snapshot.options))continue;
       metadata.push(item);
     }
     if(page.length<500)break;
   }
   if(read!==expected)throw Error('Lectura incompleta del banco experimental.');
 }
 let plan=buildGoldCoachPlan(questions,metadata,activity,minutes,Date.now(),deferred);
 const target=plan.gold.manual;
 if(target){
   try{
     const body=await getStudyVersionBody(target.versionId);
     if(!hasGoldManualAnchor(body,target.anchor))throw Error('Anclaje no disponible');
   }catch{
     if(plan.gold.intervention)plan=goldPracticeFallback(plan);
     plan.gold.manual=null;
   } // no unverified link or mandatory study route
 }
 const finalOrigin=await getQuestionOriginContext();
 if((await getSafeSupabaseSession())?.user.id!==userId||finalOrigin.userId!==userId||finalOrigin.preference!==origin.preference)
   throw Error('El contexto de estudio ha cambiado.');
 return plan;
}
