import {activityKey, conceptKey, localDay, projectLearning, learningPlan,type ActivityRef,type EvidenceEvent} from './learningEngine';

/** Database rows are read through the authenticated owner's RLS policy.
 * No client-generated scores or timestamps are accepted by the write API. */
export type MemoryRow={
 user_id:string;attempt_id:string;catalog_id:string;
 curriculum:string;topic:string;manual_version_id:string;atlas_version_id:string;atlas_version:string;
 anchor:string;concept_id:string;activity_id:string;activity_version:string;
 kind:ActivityRef['kind'];assessment:ActivityRef['assessment'];pool:ActivityRef['pool'];
 source_kind:'atlas'|'laboratory'|'bank';exposed_at:string;previously_exposed:boolean;assisted:boolean;
 completed_at:string|null;result:EvidenceEvent['result']|null;selected_option:string|null;
};
export function memoryRef(row:MemoryRow):ActivityRef{
 return {id:row.activity_id,version:row.activity_version,concept:{curriculum:row.curriculum,topic:row.topic,manualVersionId:row.manual_version_id,atlasVersion:row.atlas_version,anchor:row.anchor,conceptId:row.concept_id},kind:row.kind,assessment:row.assessment,pool:row.pool};
}
function iso(at:string){const d=new Date(at);if(!Number.isFinite(d.getTime()))throw Error('Invalid database timestamp');return d.toISOString();}
export type PublishedBinding={ref:ActivityRef;catalogId:string;atlasVersionId:string};
/** Archive obsolete versions, don't silently transfer their evidence to a new source.
 * The current catalog must come from a trusted source with authorized published bindings. */
export function restoreMemory(userId:string,current:readonly PublishedBinding[],rows:readonly MemoryRow[],now:string,zone='Europe/Madrid'){
 if(!userId)throw Error('Authentication required');
 const catalog=current.map(c=>c.ref),byId=new Map(current.map(c=>[c.catalogId,c]));
 if(byId.size!==current.length||new Set(catalog.map(activityKey)).size!==catalog.length)throw Error('Duplicate catalog binding');
 const active:MemoryRow[]=[],archived:MemoryRow[]=[],events:EvidenceEvent[]=[];
 const seen=new Set<string>();
 for(const row of rows){
  if(row.user_id!==userId)throw Error('Foreign learner row');
  if(seen.has(row.attempt_id))throw Error('Duplicate attempt');seen.add(row.attempt_id);
  const c=byId.get(row.catalog_id);
  const ref=memoryRef(row);
  if(!c||activityKey(c.ref)!==activityKey(ref)||c.atlasVersionId!==row.atlas_version_id||c.ref.kind!==ref.kind||c.ref.assessment!==ref.assessment||c.ref.pool!==ref.pool){archived.push(row);continue;}
  const exposure=iso(row.exposed_at);
  if(exposure>now)throw Error('Future exposure');
  active.push(row);
  if(row.completed_at===null){if(row.result!==null||row.selected_option!==null)throw Error('Invalid unfinished attempt');continue;}
  if(!row.result||row.selected_option===null)throw Error('Missing outcome');
  const at=iso(row.completed_at);
  if(at<exposure||at>now)throw Error('Invalid completion date');
  events.push({id:row.attempt_id,attemptId:row.attempt_id,activityId:ref.id,activityVersion:ref.version,concept:ref.concept,at,result:row.result,assisted:row.assisted,
   previouslyExposed:row.previously_exposed||(ref.kind==='delayed'&&localDay(exposure,zone)!==localDay(at,zone))});
 }
 const states=projectLearning(catalog,events,now,zone);
 // The server records an exposure even if there is no completed response.
 for(const row of active){
  const ref=memoryRef(row),state=states.find(s=>conceptKey(s.concept)===conceptKey(ref.concept));
  const variant=JSON.stringify([ref.id,ref.version]);
  if(state&&!state.usedVariants.includes(variant))state.usedVariants.push(variant);
 }
 return {states,plan:learningPlan(catalog,states,now,zone),active,archived,events};
}
