import {isGoldTopicNumber} from './goldCurriculum';
import {goldManualHeading,type GoldCoachPlan,type GoldPlanItem,type GoldSectionChoice,type GoldEligible} from './goldCoachPlan';
import type {GoldJourney} from './goldJourneyApi';

export type GoldStudySelection={topicNumber:number|null;epigraph?:string;anchor?:string};
const key=(userId:string)=>'kuantia.gold-learning.scope.v1:gv_adm_c1_2026:'+userId;
const integral=():GoldStudySelection=>({topicNumber:null});
const prefix=(topic:number)=>'T'+String(topic).padStart(2,'0');
export function isGoldStudySelection(value:unknown):value is GoldStudySelection{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const s=value as Record<string,unknown>;
 if(s.topicNumber===null)return s.epigraph===undefined&&s.anchor===undefined;
 if(typeof s.topicNumber!=='number'||!isGoldTopicNumber(s.topicNumber))return false;
 if(s.epigraph!==undefined&&(typeof s.epigraph!=='string'||!/^E\d{2}$/.test(s.epigraph)))return false;
 return s.anchor===undefined||(typeof s.anchor==='string'&&typeof s.epigraph==='string'&&
  new RegExp('^'+prefix(s.topicNumber)+'-'+s.epigraph+'-R\\d{3}$').test(s.anchor));
}
export function goldStudyOptions(s:GoldStudySelection):{topicNumber?:number;epigraph?:string;anchor?:string}{
 return s.topicNumber===null?{}:{topicNumber:s.topicNumber,...(s.epigraph?{epigraph:s.epigraph}:{}),...(s.anchor?{anchor:s.anchor}:{})};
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
  return isGoldStudySelection(parsed)?{topicNumber:parsed.topicNumber,...(parsed.epigraph?{epigraph:parsed.epigraph}:{}),...(parsed.anchor?{anchor:parsed.anchor}:{})}:integral();
 }catch{return integral();}
}
export function saveGoldStudySelection(userId:string,s:GoldStudySelection):boolean{
 if(!userId||!isGoldStudySelection(s))return false;
 try{localStorage.setItem(key(userId),s.topicNumber===null?'integral':JSON.stringify(s));return true;}catch{return false;}
}
export function readGoldStudyScope(userId:string):number|null{return readGoldStudySelection(userId).topicNumber;}
export function saveGoldStudyScope(userId:string,topicNumber:number|null):boolean{return saveGoldStudySelection(userId,{topicNumber});}

/** Build only from eligible questions linked to the exact published manual.
 * An epigraph groups its verified knowledge anchors; headings are never guessed
 * from question text, answers, or internal family identifiers. */
export function buildGoldSectionChoices(body:string,topicNumber:number,versionId:string,metadata:readonly GoldEligible[]):GoldSectionChoice[]{
 const eligible=new Set(metadata.filter(q=>q.topicNumber===topicNumber&&q.versionId===versionId&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment&&q.manualAnchor).map(q=>q.manualAnchor!));
 const headings=new Map<string,string|null>();
 for(const line of body.split(/\r?\n/)){
   const h=line.match(/^#{1,6}\s+(.+?)\s*\((E\d{2})\)\s*(?:#+\s*)?$/)??line.match(/^\*\*([^*]+?)\s*\((E\d{2})\)\*\*\s*$/);
   if(h){const label=h[1].trim();if(label&&label.length<=300)headings.set(h[2],headings.has(h[2])?null:label);}
 }
 const groups=new Map<string,GoldSectionChoice>();
 for(const m of body.matchAll(/<a id="(T\d{2}-(E\d{2})-R\d{3})"><\/a>/g)){
   const [ ,anchor,epigraph]=m;
   if(!anchor.startsWith(prefix(topicNumber)+'-')||!eligible.has(anchor))continue;
   const title=goldManualHeading(body,anchor);if(!title)continue;
   const group=groups.get(epigraph)??{epigraph,title:headings.get(epigraph)??'Apartado '+Number(epigraph.slice(1)),knowledge:[]};
   if(!group.knowledge.some(k=>k.anchor===anchor))group.knowledge.push({anchor,title});
   groups.set(epigraph,group);
 }
 return [...groups.values()];
}

/** An active assignment created concurrently wins over the requested plan.
 * Do not auto-launch it as if it were the student's new scoped choice. */
export function matchesGoldScopedPlan(journey:GoldJourney,plan:GoldCoachPlan<GoldPlanItem>,topicNumber:number|null,epigraph?:string,anchor?:string):boolean{
 if(topicNumber===null)return !epigraph&&!anchor;
 const manual=plan.gold.manual;
 if(!manual||manual.topicNumber!==topicNumber||epigraph&&manual.anchor.split('-')[1]!==epigraph||anchor&&manual.anchor!==anchor)return false;
 if(journey.kind==='focus')return plan.kind==='study'&&journey.topic_number===topicNumber&&
  journey.manual_version_id===manual.versionId&&journey.manual_anchor===manual.anchor&&
  String(journey.focus_question_id)===plan.gold.intervention?.questionId;
 if(plan.kind!=='practice'||journey.question_ids.length!==plan.theory.length)return false;
 const ids=new Set(plan.theory.map(q=>q.id));
 return ids.size===plan.theory.length&&new Set(journey.question_ids).size===journey.question_ids.length&&journey.question_ids.every(id=>ids.has(String(id)));
}
