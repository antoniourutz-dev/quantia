// Client-reported observations only. Never assign correctness, novelty, absence
// of help, objective credit or server timestamps. No persistent browser storage.
import {parsePedagogicalObservationBatch} from './goldPedagogicalEvents.mjs';

export function createTestPedagogicalCapture({sessionId,resumed=false,emit,uuid=()=>globalThis.crypto.randomUUID(),now=()=>new Date().toISOString()}){
 const selections=new Map();
 let visit=null,solutionSeen=false,hintSeen=false;
 function event(kind,questionId,surface,selectedOption){
  try{
   const raw={eventId:uuid(),sessionId,surface,kind,clientOccurredAt:now(),...(questionId?{questionId}:{}),...(selectedOption?{selectedOption}:{})};
   const parsed=parsePedagogicalObservationBatch([raw]);
   if(parsed.ok)emit(parsed.events[0]);
  }catch{/* Observations must never interrupt the test. */}
 }
 function key(questionId,surface){return JSON.stringify([surface,questionId]);}
 function expose(questionId,surface,restoredSelection=null){
  if(!questionId)return;
  const k=key(questionId,surface);
  if(restoredSelection&&!selections.has(k))selections.set(k,{last:restoredSelection,cleared:false});
  if(visit===k)return;
  visit=k;solutionSeen=false;hintSeen=false;
  event('question_exposed',questionId,surface);
 }
 return {
  expose,
  hide(){visit=null;solutionSeen=false;hintSeen=false;},
  answer(questionId,surface,option,previousSelection=null){
   if(!['a','b','c','d'].includes(option))return;
   expose(questionId,surface,previousSelection);
   const k=key(questionId,surface),previous=selections.get(k);
   if(previous&&!previous.cleared&&previous.last===option)return;
   selections.set(k,{last:option,cleared:false});
   // The restored blank could have been cleared before reload. Do not invent
   // a first response when the observation history at mount is incomplete.
   if(!previous&&resumed)return;
   event(previous?'answer_changed':'first_answer',questionId,surface,option);
  },
  clear(questionId,surface,previousSelection){
   if(!previousSelection)return;
   const k=key(questionId,surface);
   const previous=selections.get(k);
   selections.set(k,{last:previous?.last??previousSelection,cleared:true});
   // v1 has no answer_cleared event. Track in memory, never fabricate a
   // selection. The next accepted selection is a change, even to same letter.
  },
  solution(questionId,surface){
   expose(questionId,surface);
   if(solutionSeen)return;
   solutionSeen=true;event('solution_viewed',questionId,surface);
  },
  hint(questionId,surface){
   expose(questionId,surface);
   if(hintSeen)return;
   hintSeen=true;event('hint_opened',questionId,surface);
  },
  reviewStarted(){event('review_started',null,'mistake-review');}
 };
}

// Optional injected service. Context-bound batches, in-memory only, bounded
// and best-effort. No caller/transport exists by default in production.
// Authorize must consult the live owner/session gate; backend independently
// rechecks authorization, context, deduplication and data-retention policy.
export function createPedagogicalObservationService({authorize,send,maxPending=300,schedule=fn=>{void Promise.resolve().then(fn);}}){
 if(!Number.isInteger(maxPending)||maxPending<1||maxPending>1000)throw Error('invalid pending bound');
 let pending=[],running=false,scheduled=false,closed=false;
 const same=(a,b)=>a.userId===b.userId&&a.curriculum===b.curriculum&&a.sessionId===b.sessionId;
 const contextValid=c=>c&&typeof c.userId==='string'&&c.userId.length>0&&typeof c.curriculum==='string'&&c.curriculum.length>0&&typeof c.sessionId==='string'&&c.sessionId.length>0;
 function kick(){
  if(closed||running||scheduled||!pending.length)return;
  scheduled=true;
  try{schedule(()=>{scheduled=false;void flush();});}catch{scheduled=false;pending=[];}
 }
 async function flush(){
  if(closed||running)return;
  running=true;
  try{
   while(!closed&&pending.length){
    const context=pending[0].context;
    const batch=[];while(pending.length&&batch.length<100&&same(pending[0].context,context))batch.push(pending.shift().event);
    const parsed=parsePedagogicalObservationBatch(batch);
    if(!parsed.ok)continue;
    try{
     if(await authorize({...context})!==true||closed)continue;
     // A rejected or ambiguous send is dropped rather than retried indefinitely.
     // No missing observation can later establish verified novelty or assistance.
     await send({...context},parsed.events);
    }catch{/* best effort; never block scoring or persist unapproved data */}
   }
  }finally{running=false;if(pending.length&&!closed)kick();}
 }
 return {
  record(context,event){
   try{
    if(closed||pending.length>=maxPending||!contextValid(context)||event?.sessionId!==context.sessionId)return;
    const parsed=parsePedagogicalObservationBatch([event]);
    if(!parsed.ok)return;
    pending.push({context:{userId:context.userId,curriculum:context.curriculum,sessionId:context.sessionId},event:parsed.events[0]});
    kick();
   }catch{/* no impact on the existing test */}
  },
  close(){closed=true;pending=[];}
 };
}
