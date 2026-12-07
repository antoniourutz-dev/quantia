// APRENDIZAJE-02.7A — validation of client observation DTOs only.
// Not a writer, authorization boundary, evidence validator or scorer.
// The trusted server must derive owner, curriculum, origin, receipt time and
// attempt/metadata context; a client can never set a proof or trust flag.
export const PEDAGOGICAL_EVENT_CONTRACT=Object.freeze({
 version:'1',maxBatch:100,
 kinds:Object.freeze(['question_exposed','first_answer','answer_changed','hint_opened','solution_viewed','manual_section_viewed','tutor_assistance','review_started']),
 surfaces:Object.freeze(['test','question-bank','mistake-review','study','tutor','case','assessment'])
});
const required=['eventId','sessionId','surface','kind'];
const optional=['attemptId','questionId','manualVersionId','manualAnchor','selectedOption','legacyActivityEventId','clientOccurredAt'];
const allowed=new Set([...required,...optional]);
const qKinds=new Set(['question_exposed','first_answer','answer_changed','hint_opened','solution_viewed']);
const aKinds=new Set(['first_answer','answer_changed']);
const uuid=v=>typeof v==='string'&&v.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const eventUuid=v=>uuid(v)&&v[14]==='4'&&/^[89ab]$/i.test(v[19]);
const id=v=>typeof v==='string'&&v.length>=1&&v.length<=200&&!/[^A-Za-z0-9._:/-]/.test(v);
const utc=v=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v))return false;
 const n=Date.parse(v);return Number.isFinite(n)&&new Date(n).toISOString()===v;
};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function parseOne(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||![Object.prototype,null].includes(Object.getPrototypeOf(raw)))return null;
 if(Object.keys(raw).some(k=>!allowed.has(k))||required.some(k=>!own(raw,k)))return null;
 if(!eventUuid(raw.eventId)||!id(raw.sessionId)||!PEDAGOGICAL_EVENT_CONTRACT.surfaces.includes(raw.surface)||!PEDAGOGICAL_EVENT_CONTRACT.kinds.includes(raw.kind))return null;
 for(const k of ['attemptId','manualVersionId'])if(own(raw,k)&&!uuid(raw[k]))return null;
 for(const k of ['questionId','manualAnchor','legacyActivityEventId'])if(own(raw,k)&&!id(raw[k]))return null;
 if(own(raw,'clientOccurredAt')&&!utc(raw.clientOccurredAt))return null;
 if(own(raw,'selectedOption')&&!['a','b','c','d'].includes(raw.selectedOption))return null;
 if((own(raw,'attemptId')||qKinds.has(raw.kind))&&!own(raw,'questionId'))return null;
 if(aKinds.has(raw.kind)!==own(raw,'selectedOption'))return null;
 if(own(raw,'manualAnchor')&&!own(raw,'manualVersionId'))return null;
 if(raw.kind==='manual_section_viewed'&&(!own(raw,'manualVersionId')||!own(raw,'manualAnchor')))return null;
 if(raw.kind==='tutor_assistance'&&!own(raw,'questionId')&&(!own(raw,'manualVersionId')||!own(raw,'manualAnchor')))return null;
 const result={eventId:raw.eventId.toLowerCase(),sessionId:raw.sessionId,surface:raw.surface,kind:raw.kind};
 for(const k of optional)if(own(raw,k))result[k]=(k==='attemptId'||k==='manualVersionId')?raw[k].toLowerCase():raw[k];
 return result;
}
export function parsePedagogicalObservationBatch(raw){
 if(!Array.isArray(raw)||raw.length===0||raw.length>PEDAGOGICAL_EVENT_CONTRACT.maxBatch)return {ok:false,reason:'invalid_batch'};
 const byId=new Map();
 for(const input of raw){
  const event=parseOne(input);
  if(!event)return {ok:false,reason:'invalid_event'};
  const previous=byId.get(event.eventId);
  if(previous&&JSON.stringify(previous)!==JSON.stringify(event))return {ok:false,reason:'conflicting_event_id'};
  if(!previous)byId.set(event.eventId,event);
 }
 return {ok:true,events:[...byId.values()]};
}
