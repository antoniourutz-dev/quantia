import type {FamilyQuestion} from './goldFamilyEvidence';
import type {ScoredActivity} from './c1CaseProgress';

const DAY=86400000;
export const GOLD_MEMORY_INTERVALS=[1,3,7,14,30] as const;
export type GoldMemoryInterval=typeof GOLD_MEMORY_INTERVALS[number];
export type GoldMemoryEntry={
 family:string;lastEvidenceAt:number;nextReviewAt:number;intervalDays:GoldMemoryInterval;
 successfulRetrievals:number;independentUnits:number;variedAcrossSessions:boolean;
 due:boolean;lastOutcome:'correct'|'incorrect';unresolvedErrors:number;
};
const unit=(q:FamilyQuestion)=>q.redundancyGroup?'group:'+q.redundancyGroup:'id:'+q.id;
type Episode={sessionId:string;at:number;events:Map<string,ScoredActivity>};
/**
 * Reconstruct a review schedule from synced activity without writing another
 * copy of the learner's history. A family/session is at most one episode.
 * Early repeats cannot extend the interval. Any error resets the ladder.
 * The server's existing journey deferrals remain an independent hard gate.
 */
export function buildGoldMemory(questions:readonly FamilyQuestion[],activity:readonly ScoredActivity[],now:number):Map<string,GoldMemoryEntry>{
 const result=new Map<string,GoldMemoryEntry>();
 if(!Number.isFinite(now))return result;
 const pool=new Map(questions.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>[q.id,q]));
 const families=new Map<string,Map<string,Episode>>();
 for(const event of activity){
   const q=pool.get(event.questionId),at=Date.parse(event.answeredAt);
   if(!q||!event.sessionId||!Number.isFinite(at)||at>now||typeof event.isCorrect!=='boolean')continue;
   const sessions=families.get(q.family)??new Map<string,Episode>();
   const ep=sessions.get(event.sessionId)??{sessionId:event.sessionId,at,events:new Map<string,ScoredActivity>()};
   const previous=ep.events.get(q.id);
   if(!previous||at>Date.parse(previous.answeredAt)||(at===Date.parse(previous.answeredAt)&&!event.isCorrect))ep.events.set(q.id,event);
   ep.at=Math.max(ep.at,at);sessions.set(event.sessionId,ep);families.set(q.family,sessions);
 }
 for(const [family,sessions] of families){
   const failed=(e:Episode)=>[...e.events.values()].some(a=>!a.isCorrect);
   // Sessions may overlap or resume later. Apply each answer at its own time,
   // then credit an entirely correct session once, at its final observation.
   // Ordering whole sessions by their end could resurrect an earlier error.
   const timeline=new Map<number,{answers:ScoredActivity[];completed:Episode[]}>();
   const tick=(at:number)=>{
     const value=timeline.get(at)??{answers:[],completed:[]};
     timeline.set(at,value);return value;
   };
   for(const ep of sessions.values()){
     for(const e of ep.events.values())tick(Date.parse(e.answeredAt)).answers.push(e);
     if(!failed(ep))tick(ep.at).completed.push(ep);
   }
   const moments=[...timeline].sort(([a],[b])=>a-b);
   let interval:GoldMemoryInterval=1,dueAt:number|null=null,successful=0,varied=false;
   const unresolved=new Set<string>(),credited=new Set<string>(),recognition=new Set<string>(),application=new Set<string>();
   let lastOutcome:GoldMemoryEntry['lastOutcome']='correct';
   for(const [at,moment] of moments){
     // A contradictory response at exactly the same instant remains an error.
     for(const e of moment.answers.filter(e=>e.isCorrect))unresolved.delete(e.questionId);
     for(const e of moment.answers.filter(e=>!e.isCorrect))unresolved.add(e.questionId);
     lastOutcome=moment.answers.some(e=>!e.isCorrect)?'incorrect':'correct';
     if(lastOutcome==='incorrect'){
       successful=0;credited.clear();recognition.clear();application.clear();varied=false;
       interval=1;dueAt=at+DAY;continue;
     }
     // A successful answer to a different item does not erase unresolved errors
     // or postpone their already-due review. The family stays pending until the
     // original difficulty receives new evidence of its own.
     if(unresolved.size){interval=1;continue;}
     for(const ep of moment.completed.sort((a,b)=>a.sessionId.localeCompare(b.sessionId))){
       if(dueAt!==null&&at<dueAt)continue;
       // Earlier answers in a session crossing the due date cannot contribute
       // evidence of spaced retrieval to the later credit.
       const events=[...ep.events.values()].filter(e=>Date.parse(e.answeredAt)>=(dueAt??-Infinity));
       successful++;
       const nextRecognition=new Set<string>(),nextApplication=new Set<string>();
       for(const e of events){
         const q=pool.get(e.questionId)!,u=unit(q);
         credited.add(u);
         if(q.operation==='reconocimiento')nextRecognition.add(u);
         if(q.operation==='aplicacion')nextApplication.add(u);
       }
       if([...nextRecognition].some(u=>[...application].some(v=>u!==v))||
          [...nextApplication].some(u=>[...recognition].some(v=>u!==v)))varied=true;
       for(const u of nextRecognition)recognition.add(u);
       for(const u of nextApplication)application.add(u);
       // At most 3 days for one repeated unit; at most 7 without varied,
       // independent recognition/application across separate credited sessions.
       const cap=credited.size<2?1:varied?4:2;
       interval=GOLD_MEMORY_INTERVALS[Math.min(Math.max(0,successful-1),cap)];
       dueAt=at+interval*DAY;
     }
   }
   if(dueAt===null)continue;
   result.set(family,{family,lastEvidenceAt:moments[moments.length-1][0],nextReviewAt:dueAt,intervalDays:interval,
     successfulRetrievals:successful,independentUnits:credited.size,variedAcrossSessions:varied,due:dueAt<=now,lastOutcome,unresolvedErrors:unresolved.size});
 }
 return result;
}
