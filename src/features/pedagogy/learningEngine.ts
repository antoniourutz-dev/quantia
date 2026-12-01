/** Common learning kernel. Pure functions: no React, database, network or topic-specific rules. */
export type EvidenceKind='recognition'|'recall'|'transfer'|'delayed';
export type Assessment='objective'|'self';
export type ConceptRef={curriculum:string;topic:string;manualVersionId:string;atlasVersion:string;anchor:string;conceptId:string};
export type ActivityRef={id:string;version:string;concept:ConceptRef;kind:EvidenceKind;assessment:Assessment;pool:'practice'|'reserved'};
export type EvidenceEvent={id:string;attemptId:string;activityId:string;activityVersion:string;concept:ConceptRef;at:string;result:'pass'|'fail'|'partial';assisted:boolean;previouslyExposed?:boolean};
export type ConceptState={
 concept:ConceptRef;dueDay:string|null;stage:number;lastObjectiveResult:'pass'|'fail'|'partial'|null;
 lastObjectiveAt:string|null;lastSeenAt:string|null;usedVariants:string[];
 counts:Record<EvidenceKind,{attempts:number;firstUnassistedPasses:number}>;
 delayedIndependentPasses:number;transferIndependentPasses:number;selfAttempts:number;
};
const intervals=[1,3,7,14] as const;
const kinds:EvidenceKind[]=['recognition','recall','transfer','delayed'];
const validId=(x:string)=>typeof x==='string'&&x.trim().length>0&&x.length<=200;
const canonicalRef=(r:ConceptRef)=>[r.curriculum,r.topic,r.manualVersionId,r.atlasVersion,r.anchor,r.conceptId];
export const conceptKey=(r:ConceptRef)=>JSON.stringify(canonicalRef(r));
export const activityKey=(a:Pick<ActivityRef,'id'|'version'|'concept'>)=>JSON.stringify([conceptKey(a.concept),a.id,a.version]);
const variantKey=(a:ActivityRef)=>JSON.stringify([a.id,a.version]);
function instant(at:string):number{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(at))throw Error('Use canonical UTC timestamps');
 const n=Date.parse(at);if(!Number.isFinite(n)||new Date(n).toISOString()!==at)throw Error('Invalid timestamp');return n;
}
export function localDay(at:string,timeZone:string):string{
 const date=new Date(instant(at));
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const part=(type:string)=>parts.find(p=>p.type===type)?.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
function addDays(day:string,days:number):string{
 const d=new Date(day+'T00:00:00.000Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
function fresh(concept:ConceptRef):ConceptState{
 return {concept,dueDay:null,stage:0,lastObjectiveResult:null,lastObjectiveAt:null,lastSeenAt:null,usedVariants:[],counts:{recognition:{attempts:0,firstUnassistedPasses:0},recall:{attempts:0,firstUnassistedPasses:0},transfer:{attempts:0,firstUnassistedPasses:0},delayed:{attempts:0,firstUnassistedPasses:0}},delayedIndependentPasses:0,transferIndependentPasses:0,selfAttempts:0};
}
function validRef(c:ConceptRef){return canonicalRef(c).every(validId)&&/^T\d{2}-E\d{2}-R\d{3}$/.test(c.anchor);}
function fingerprint(e:EvidenceEvent){return JSON.stringify([e.id,e.attemptId,e.activityId,e.activityVersion,conceptKey(e.concept),e.at,e.result,e.assisted,e.previouslyExposed??false]);}
/** One learner's events only. Caller authenticates and scopes the stream.
 * Recompute from immutable events, independent of delivery order; reject conflicts.
 * A calendar day is local to the configured zone, not an elapsed 24h duration. */
export function projectLearning(catalog:readonly ActivityRef[],events:readonly EvidenceEvent[],now:string,timeZone='Europe/Madrid'):ConceptState[]{
 const cutoff=instant(now);localDay(now,timeZone);
 const activities=new Map<string,ActivityRef>(),states=new Map<string,ConceptState>();
 for(const a of catalog){
  if(!validRef(a.concept)||!validId(a.id)||!validId(a.version)||!kinds.includes(a.kind)||!['objective','self'].includes(a.assessment)||!['practice','reserved'].includes(a.pool))throw Error('Invalid activity');
  if(a.pool==='reserved'&&(a.assessment!=='objective'||!['transfer','delayed'].includes(a.kind)))throw Error('Invalid reserved activity');
  const k=activityKey(a);if(activities.has(k))throw Error('Duplicate activity');activities.set(k,a);
  const c=conceptKey(a.concept);if(!states.has(c))states.set(c,fresh(a.concept));
 }
 const unique=new Map<string,EvidenceEvent>(),attempts=new Map<string,string>();
 for(const e of events){
  if(!validId(e.id)||!validId(e.attemptId)||!validId(e.activityId)||!validId(e.activityVersion)||!validRef(e.concept)||!['pass','fail','partial'].includes(e.result)||typeof e.assisted!=='boolean'||(e.previouslyExposed!==undefined&&typeof e.previouslyExposed!=='boolean')||instant(e.at)>cutoff)throw Error('Invalid evidence');
  const prior=unique.get(e.id);if(prior){if(fingerprint(prior)!==fingerprint(e))throw Error('Conflicting event ID');continue;}
  const a=activities.get(activityKey({id:e.activityId,version:e.activityVersion,concept:e.concept}));if(!a)throw Error('Unknown activity or obsolete version');
  const k=JSON.stringify([e.attemptId,conceptKey(e.concept)]);if(attempts.has(k))throw Error('Duplicate concept in attempt');attempts.set(k,e.id);unique.set(e.id,e);
 }
 for(const e of [...unique.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))){
  const a=activities.get(activityKey({id:e.activityId,version:e.activityVersion,concept:e.concept}))!;
  const s=states.get(conceptKey(e.concept))!,variant=variantKey(a),first=!s.usedVariants.includes(variant)&&!e.previouslyExposed;
  if(!s.usedVariants.includes(variant))s.usedVariants.push(variant);
  s.lastSeenAt=e.at;s.counts[a.kind].attempts++;
  if(a.assessment==='self'){s.selfAttempts++;continue;}
  if(e.assisted)continue;
  if(e.result==='pass'&&first)s.counts[a.kind].firstUnassistedPasses++;
  if(a.kind==='recognition')continue;
  const day=localDay(e.at,timeZone),due=s.dueDay!==null&&day>=s.dueDay;
  // A reserved item exposed before the due day is used, not independent evidence later.
  const independent=first&&a.pool==='reserved';
  if(a.kind==='transfer'&&independent&&e.result==='pass')s.transferIndependentPasses++;
  if(a.kind==='delayed'&&independent&&due&&e.result==='pass')s.delayedIndependentPasses++;
  // Repetition/assistance cannot clear a previously observed weakness.
  if(e.result!=='pass'){
   s.lastObjectiveResult=e.result;s.lastObjectiveAt=e.at;s.stage=0;s.dueDay=addDays(day,1);continue;
  }
  if(first){s.lastObjectiveResult='pass';s.lastObjectiveAt=e.at;}
  if(s.dueDay===null){s.stage=0;s.dueDay=addDays(day,intervals[0]);continue;}
  if(a.kind==='delayed'&&independent&&due){
   s.stage=Math.min(s.stage+1,intervals.length-1);s.dueDay=addDays(day,intervals[s.stage]);
  }
 }
 return [...states.values()];
}
export type Recommendation={concept:ConceptRef;reason:'recent-error'|'due'|'unassessed'|'transfer'|'scheduled';activity:ActivityRef|null;dueDay:string|null};
/** Deterministic plan. Never consumes an unused delayed variant before it is due.
 * If coverage is exhausted, returns null rather than pretending a known item is novel. */
export function learningPlan(catalog:readonly ActivityRef[],states:readonly ConceptState[],now:string,timeZone='Europe/Madrid'):Recommendation[]{
 const today=localDay(now,timeZone);
 const options=states.map(s=>{
  const available=catalog.filter(a=>conceptKey(a.concept)===conceptKey(s.concept)&&a.assessment==='objective');
  const unused=(a:ActivityRef)=>!s.usedVariants.includes(variantKey(a));
  const select=(kind:EvidenceKind,pool:ActivityRef['pool'],onlyNew:boolean)=>available.filter(a=>a.kind===kind&&a.pool===pool&&(!onlyNew||unused(a))).sort((a,b)=>Number(unused(b))-Number(unused(a))||a.id.localeCompare(b.id)||a.version.localeCompare(b.version))[0]??null;
  const due=s.dueDay!==null&&today>=s.dueDay;
  let reason:Recommendation['reason'],activity:ActivityRef|null;
  if(due){reason='due';activity=select('delayed','reserved',true);}
  else if(s.lastObjectiveResult==='fail'||s.lastObjectiveResult==='partial'){reason='recent-error';activity=select('recall','practice',false);}
  else if(s.lastObjectiveResult===null){reason='unassessed';activity=select('recall','practice',false)??select('recognition','practice',false);}
  else if(s.transferIndependentPasses===0){reason='transfer';activity=select('transfer','reserved',true);}
  else{reason='scheduled';activity=null;}
  return {concept:s.concept,reason,activity,dueDay:s.dueDay};
 });
 const rank={due:0,'recent-error':1,unassessed:2,transfer:3,scheduled:4};
 return options.sort((a,b)=>rank[a.reason]-rank[b.reason]||(a.dueDay??'9999').localeCompare(b.dueDay??'9999')||conceptKey(a.concept).localeCompare(conceptKey(b.concept)));
}
