// APRENDIZAJE-02.6: pure experimental objective evidence, not a score or scheduler.
// Inputs MUST originate in a current, owner-scoped, server-authorized snapshot.
// Never supply staged links, reserved assessments, case items or client claims as proof.
export const OBJECTIVE_EVIDENCE_POLICY = Object.freeze({version:'0.1.0',retentionMinDays:7,retentionStrongDays:14});
const DAY=86400000;
const operations=['reconocimiento','comprension','contraste','aplicacion'];
const dimOps={recognition:'reconocimiento',understanding:'comprension',discrimination:'contraste',applicationPractice:'aplicacion'};
const asDate=v=>typeof v==='string'&&v.trim()?Date.parse(v):NaN;
const text=v=>typeof v==='string'&&v.trim().length>0;
const unique=xs=>[...new Set(xs)];
function hasIndependentPair(events){
  return events.some(a=>events.some(b=>a.item.independenceKey!==b.item.independenceKey&&a.sessionId!==b.sessionId&&a.at!==b.at));
}
function dimension(available,observations,strong,minGap=0){
  const latest=new Map(), firstProof=new Map();
  // At identical timestamps, wrong results win independently of input order.
  for(const e of observations){
    const u=e.item.independenceKey;
    if(!e.isCorrect){latest.set(u,e);firstProof.delete(u);}
    else if(!(latest.get(u)?.isCorrect===false&&(latest.get(u).at===e.at||e.assistance!=='none'))){latest.set(u,e);}
  }
  // Strong proof is a first unaided retrieval, after any error on that unit.
  const lastError=new Map();
  for(const e of observations)if(!e.isCorrect)lastError.set(e.item.independenceKey,e.at);
  for(const e of strong){
    const u=e.item.independenceKey;
    if(e.isCorrect&&e.at>(lastError.get(u)??-Infinity)&&!firstProof.has(u))firstProof.set(u,e);
  }
  const proofs=[...firstProof.values()];
  const wrong=[...latest.values()].filter(e=>!e.isCorrect);
  const maxGapDays=proofs.reduce((n,e)=>Math.max(n,e.gapDays??0),0);
  const supported=hasIndependentPair(proofs)&&maxGapDays>=minGap;
  const state=!available.length?'not_assessable':wrong.length?'needs_review':supported?'supported':proofs.length?'initial_evidence':observations.length?'practice_only':'unobserved';
  return {state,availableUnits:unique(available.map(i=>i.independenceKey)).length,observedUnits:latest.size,
    independentProofUnits:proofs.length,observedSessions:unique(observations.map(e=>e.sessionId)).length,
    unresolvedWrongUnits:wrong.length,lastEvidenceAt:observations.length?observations[observations.length-1].at:null,
    maxVerifiedGapDays:maxGapDays};
}
/** A version change deliberately invalidates old evidence for this definition.
 * A separate reviewed migration can certify equivalence later. This function
 * consumes current approved primary full links only; no automatic secondary credit.
 */
export function buildObjectiveEvidence(objectives,items,activity,now){
  if(!Number.isFinite(now))return [];
  const definitions=new Map(), ambiguousDefs=new Set();
  for(const o of objectives){
    if(!text(o.id)||!text(o.sourceVersionId))continue;
    if(definitions.has(o.id)){ambiguousDefs.add(o.id);continue;}
    definitions.set(o.id,o);
  }
  for(const id of ambiguousDefs)definitions.delete(id);
  const itemIndex=new Map(),ambiguousItems=new Set(), seenItems=new Set();
  for(const i of items){
    if(!text(i.id))continue;
    if(seenItems.has(i.id)){ambiguousItems.add(i.id);continue;} seenItems.add(i.id);
    const o=definitions.get(i.objectiveId);
    if(o?.status!=='approved'||i.sourceVersionId!==o.sourceVersionId||!text(i.revisionId)||
      !text(i.independenceKey)||i.linkStatus!=='approved_primary_full'||i.eligible!==true||
      i.reserved!==false||i.inCase!==false||i.assessment!==false||!operations.includes(i.operation))continue;
    itemIndex.set(i.id,i);
  }
  for(const id of ambiguousItems)itemIndex.delete(id);
  const poolByObjective=new Map(),eventsByObjective=new Map();
  for(const i of itemIndex.values()){
    const list=poolByObjective.get(i.objectiveId)??[];list.push(i);poolByObjective.set(i.objectiveId,list);
  }
  const responses=new Map();
  for(const a of activity){
    const i=itemIndex.get(a.questionId),at=asDate(a.answeredAt);
    if(!i||a.confirmed!==true||a.sourceVersionId!==i.sourceVersionId||a.revisionId!==i.revisionId||
      !text(a.sessionId)||!Number.isFinite(at)||at>now||typeof a.isCorrect!=='boolean'||a.firstResponse!==true||
      !['none','used','unknown'].includes(a.assistance)||!['verified_unseen','seen','unknown'].includes(a.novelty)||
      !['practice','transfer','retention'].includes(a.purpose))continue;
    const k=JSON.stringify([a.questionId,a.sessionId]);
    const old=responses.get(k),e={...a,item:i,at};
    // A conflicting duplicate must never manufacture independence, novelty or proof.
    if(!old)responses.set(k,e);
    else if(old.at!==at||old.isCorrect!==a.isCorrect||old.assistance!==a.assistance||old.novelty!==a.novelty||
      old.purpose!==a.purpose||old.gapVerified!==a.gapVerified||old.retentionAnchorAt!==a.retentionAnchorAt){
      const first=old.at<=at?old:e;
      responses.set(k,{...first,isCorrect:old.isCorrect&&a.isCorrect,assistance:'unknown',novelty:'unknown',purpose:'practice',gapVerified:false,retentionAnchorAt:undefined});
    }
  }
  const firstUnitAt=new Map(),firstUnitCount=new Map();
  for(const e of responses.values()){
    const id=e.item.objectiveId,list=eventsByObjective.get(id)??[];list.push(e);eventsByObjective.set(id,list);
    // Independence keys are globally namespaced by the authoritative catalog.
    const u=e.item.independenceKey,old=firstUnitAt.get(u);
    if(old===undefined||e.at<old){firstUnitAt.set(u,e.at);firstUnitCount.set(u,1);}
    else if(old===e.at)firstUnitCount.set(u,(firstUnitCount.get(u)??0)+1);
  }
  return [...definitions.values()].map(o=>{
    const pool=poolByObjective.get(o.id)??[];
    const events=(eventsByObjective.get(o.id)??[]).sort((a,b)=>a.at-b.at||Number(b.isCorrect)-Number(a.isCorrect)||a.item.id.localeCompare(b.item.id)||a.sessionId.localeCompare(b.sessionId));
    const priorCorrect=[];
    // Never infer novelty from an absent scored event. Require server proof,
    // and reject it if the local authorized snapshot contradicts that proof.
    const strong=e=>e.assistance==='none'&&e.novelty==='verified_unseen'&&firstUnitAt.get(e.item.independenceKey)===e.at&&firstUnitCount.get(e.item.independenceKey)===1;
    const transfer=[],retention=[];
    for(const e of events){
      const separate=p=>p.sessionId!==e.sessionId&&p.item.independenceKey!==e.item.independenceKey&&p.at<e.at;
      if(e.purpose==='transfer'&&e.item.operation==='aplicacion'&&strong(e)&&priorCorrect.some(separate))transfer.push(e);
      if(e.purpose==='retention'&&strong(e)&&e.gapVerified===true){
        const anchor=asDate(e.retentionAnchorAt);
        const gap=(e.at-anchor)/DAY;
        // Anchor must identify a real, prior, independent correct retrieval;
        // a scored event after the anchor contradicts the asserted study gap.
        if(Number.isFinite(anchor)&&gap>=OBJECTIVE_EVIDENCE_POLICY.retentionMinDays&&
          priorCorrect.some(p=>p.at===anchor&&separate(p))&&
          !events.some(p=>(p.at===anchor&&!p.isCorrect)||(p.at>anchor&&p.at<e.at)))retention.push({...e,gapDays:gap});
      }
      if(e.isCorrect&&e.assistance==='none'&&e.purpose==='practice')priorCorrect.push(e);
      else if(e.isCorrect&&transfer.includes(e))priorCorrect.push(e);
      else if(e.isCorrect&&retention.some(r=>r.item.id===e.item.id&&r.sessionId===e.sessionId))priorCorrect.push(e);
    }
    const dimensions={};
    for(const [name,op] of Object.entries(dimOps)){
      const observed=events.filter(e=>e.item.operation===op);
      dimensions[name]=dimension(pool.filter(i=>i.operation===op),observed,observed.filter(strong));
    }
    const canProbe=unique(pool.map(i=>i.independenceKey)).length>=2;
    // A later first response to an already tested probe unit can invalidate or
    // repair its error. It can never become new transfer/retention proof.
    const followups=probes=>{
      const first=new Map();
      for(const p of probes){const u=p.item.independenceKey;if(!first.has(u))first.set(u,p.at);}
      const qualified=new Map(probes.map(p=>[JSON.stringify([p.item.id,p.sessionId]),p]));
      return events.filter(e=>first.has(e.item.independenceKey)&&e.at>=first.get(e.item.independenceKey))
        .map(e=>qualified.get(JSON.stringify([e.item.id,e.sessionId]))??e);
    };
    dimensions.transfer=dimension(canProbe?pool.filter(i=>i.operation==='aplicacion'):[],followups(transfer),transfer);
    dimensions.retention=dimension(canProbe?pool:[],followups(retention),retention,OBJECTIVE_EVIDENCE_POLICY.retentionStrongDays);
    // Expose an objective-level caution separately from dimension-level evidence.
    const allLatest=new Map();for(const e of events){
      const u=e.item.independenceKey,previous=allLatest.get(u);
      if(e.isCorrect&&previous?.isCorrect===false&&(previous.at===e.at||e.assistance!=='none'))continue;
      allLatest.set(u,e);
    }
    const reviewRequired=[...allLatest.values()].some(e=>!e.isCorrect);
    return {objectiveId:o.id,sourceVersionId:o.sourceVersionId,editorialStatus:o.status,
      eligibleQuestions:pool.length,reviewRequired,dimensions,policyVersion:OBJECTIVE_EVIDENCE_POLICY.version};
  });
}
