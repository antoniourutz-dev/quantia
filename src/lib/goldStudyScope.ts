import {isGoldTopicNumber} from './goldCurriculum';
import {goldManualHeading,type GoldCoachPlan,type GoldPlanItem,type GoldSectionChoice,type GoldEligible} from './goldCoachPlan';
import type {GoldJourney} from './goldJourneyApi';
import {isGoldExamDay} from './goldReview';

export type GoldStudySelection={topicNumber:number|null;epigraph?:string;anchor?:string;reviewOnly?:true;examDay?:string};
const key=(userId:string)=>'kuantia.gold-learning.scope.v1:gv_adm_c1_2026:'+userId;
const integral=():GoldStudySelection=>({topicNumber:null});
const prefix=(topic:number)=>'T'+String(topic).padStart(2,'0');
const epigraphCodes=(value:string)=>value.split('+');
export function isGoldStudySelection(value:unknown):value is GoldStudySelection{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const s=value as Record<string,unknown>;
 if(s.reviewOnly!==undefined&&s.reviewOnly!==true||s.examDay!==undefined&&!isGoldExamDay(s.examDay))return false;
 if(s.topicNumber===null)return s.epigraph===undefined&&s.anchor===undefined;
 if(typeof s.topicNumber!=='number'||!isGoldTopicNumber(s.topicNumber))return false;
 if(s.epigraph!==undefined&&(typeof s.epigraph!=='string'||!/^E\d{2}(?:\+E\d{2})*$/.test(s.epigraph)||
  new Set(epigraphCodes(s.epigraph)).size!==epigraphCodes(s.epigraph).length))return false;
 return s.anchor===undefined||(typeof s.anchor==='string'&&typeof s.epigraph==='string'&&
  new RegExp('^'+prefix(s.topicNumber)+'-E\\d{2}-R\\d{3}$').test(s.anchor)&&epigraphCodes(s.epigraph).includes(s.anchor.split('-')[1]));
}
export function goldStudyOptions(s:GoldStudySelection):{topicNumber?:number;epigraph?:string;anchor?:string;reviewOnly?:true;examDay?:string}{
 return {...(s.topicNumber===null?{}:{topicNumber:s.topicNumber,...(s.epigraph?{epigraph:s.epigraph}:{}),...(s.anchor?{anchor:s.anchor}:{})}),...(s.reviewOnly?{reviewOnly:true as const}:{}),...(s.examDay?{examDay:s.examDay}:{})};
}
/** A local study preference, never an authorization, assignment or learning record.
 * The former numeric preference remains readable. Only identifiers are persisted. */
export function readGoldStudySelection(userId:string):GoldStudySelection{
 if(!userId)return integral();
 try{
  const raw=localStorage.getItem(key(userId));
  if(!raw||raw==='integral')return integral();
  if(/^\d+$/.test(raw)){const topic=Number(raw);return isGoldTopicNumber(topic)?{topicNumber:topic}:integral();}
  const parsed:unknown=JSON.parse(raw);
  return isGoldStudySelection(parsed)?{topicNumber:parsed.topicNumber,...(parsed.epigraph?{epigraph:parsed.epigraph}:{}),...(parsed.anchor?{anchor:parsed.anchor}:{}),...(parsed.reviewOnly?{reviewOnly:true as const}:{}),...(parsed.examDay?{examDay:parsed.examDay}:{})}:integral();
 }catch{return integral();}
}
export function saveGoldStudySelection(userId:string,s:GoldStudySelection):boolean{
 if(!userId||!isGoldStudySelection(s))return false;
 try{localStorage.setItem(key(userId),s.topicNumber===null&&!s.reviewOnly&&!s.examDay?'integral':JSON.stringify(s));return true;}catch{return false;}
}
export function readGoldStudyScope(userId:string):number|null{return readGoldStudySelection(userId).topicNumber;}
export function saveGoldStudyScope(userId:string,topicNumber:number|null):boolean{return saveGoldStudySelection(userId,{topicNumber});}

/** Build only from eligible questions linked to the exact published manual.
 * An epigraph groups its verified knowledge anchors; headings are never guessed
 * from question text, answers, or internal family identifiers. */
export function buildGoldSectionChoices(body:string,topicNumber:number,versionId:string,metadata:readonly GoldEligible[]):GoldSectionChoice[]{
 const eligible=new Set(metadata.filter(q=>q.topicNumber===topicNumber&&q.versionId===versionId&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment&&q.manualAnchor).map(q=>q.manualAnchor!));
 const headings=new Map<string,{key:string;title:string}|null>();
 for(const line of body.split(/\r?\n/)){
   const h=line.match(/^#{1,6}\s+(.+?)\s*\((E\d{2}(?:\s*(?:y|,|\/|\+)\s*E\d{2})*)\)\s*(?:#+\s*)?$/)??
     line.match(/^\*\*([^*]+?)\s*\((E\d{2}(?:\s*(?:y|,|\/|\+)\s*E\d{2})*)\)\*\*\s*$/);
   if(h){
     const label=h[1].trim(),codes=[...new Set(h[2].match(/E\d{2}/g)??[])];
     if(label&&label.length<=300){
       const entry={key:codes.sort().join('+'),title:label};
       for(const code of codes)headings.set(code,headings.has(code)?null:entry);
     }
   }
 }
 const groups=new Map<string,GoldSectionChoice>();
 for(const m of body.matchAll(/<a id="(T\d{2}-(E\d{2})-R\d{3})"><\/a>/g)){
   const [ ,anchor,epigraph]=m;
   if(!anchor.startsWith(prefix(topicNumber)+'-')||!eligible.has(anchor))continue;
   const raw=goldManualHeading(body,anchor);if(!raw)continue;
   const title=raw.replace(/(?:\s+R\d{3})+$/,'').trim()||raw;
   const heading=headings.get(epigraph);
   const verified=heading&&epigraphCodes(heading.key).every(code=>headings.get(code)?.key===heading.key)?heading:null;
   const key=verified?.key??epigraph;
   const group=groups.get(key)??{epigraph:key,title:verified?.title??'Apartado '+Number(epigraph.slice(1)),knowledge:[]};
   if(!group.knowledge.some(k=>k.anchor===anchor))group.knowledge.push({anchor,title});
   groups.set(key,group);
 }
 // Disambiguate literal anchors sharing a published heading with the real code.
 return [...groups.values()].map(group=>{
   const counts=new Map<string,number>();
   for(const k of group.knowledge)counts.set(k.title,(counts.get(k.title)??0)+1);
   return {...group,knowledge:group.knowledge.map(k=>(counts.get(k.title)??0)>1?{...k,title:k.title+' · '+k.anchor.slice(-4)}:k)};
 });
}

/** An active assignment created concurrently wins over the requested plan.
 * Do not auto-launch it as if it were the student's new scoped choice. */
export function matchesGoldScopedPlan(journey:GoldJourney,plan:GoldCoachPlan<GoldPlanItem>,topicNumber:number|null,epigraph?:string,anchor?:string):boolean{
 // A mixed review must match the exact fresh proposal even in global mode.
 if(plan.gold.reviewOnly){
   const ids=new Set(plan.theory.map(q=>q.id));
   return journey.kind==='mixed'&&plan.kind==='practice'&&ids.size>0&&ids.size===plan.theory.length&&
     journey.question_ids.length===ids.size&&new Set(journey.question_ids).size===ids.size&&journey.question_ids.every(id=>ids.has(String(id)));
 }
 if(topicNumber===null)return !epigraph&&!anchor;
 const manual=plan.gold.manual;
 if(!manual||manual.topicNumber!==topicNumber||epigraph&&!epigraphCodes(epigraph).includes(manual.anchor.split('-')[1])||anchor&&manual.anchor!==anchor)return false;
 if(journey.kind==='focus')return plan.kind==='study'&&journey.topic_number===topicNumber&&
  journey.manual_version_id===manual.versionId&&journey.manual_anchor===manual.anchor&&
  String(journey.focus_question_id)===plan.gold.intervention?.questionId;
 if(plan.kind!=='practice'||journey.question_ids.length!==plan.theory.length)return false;
 const ids=new Set(plan.theory.map(q=>q.id));
 return ids.size===plan.theory.length&&new Set(journey.question_ids).size===journey.question_ids.length&&journey.question_ids.every(id=>ids.has(String(id)));
}
