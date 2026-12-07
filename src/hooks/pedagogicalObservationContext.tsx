import {createContext,useContext,useEffect,useMemo,useRef,type ReactNode} from 'react';
import {createId} from '../lib/id';
import {parsePedagogicalObservationBatch,type PedagogicalObservation,type PedagogicalSurface} from '../lib/goldPedagogicalEvents.mjs';
import {createTestPedagogicalCapture,type PedagogicalCaptureContext,type PedagogicalObservationSink} from '../lib/goldTestPedagogicalCapture.mjs';
import type {Question} from '../types';

type SharedObservationScope={userId:string;curriculum:string;sink:PedagogicalObservationSink};
const Context=createContext<SharedObservationScope|null>(null);
export function PedagogicalObservationProvider({userId,curriculum,sink,children}:{userId:string;curriculum:string;sink?:PedagogicalObservationSink|null;children:ReactNode}){
 const value=useMemo(()=>sink&&userId&&curriculum==='gv_adm_c1_2026'?{userId,curriculum,sink}:null,[sink,userId,curriculum]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
// A private preview is never a candidate for the shared observation pipeline.
// This UI filter is not authorization; case/reserved eligibility requires server verification.
export function isPedagogicalQuestion(q:Pick<Question,'id'|'correctAnswer'|'auditIncident'|'practiceSource'|'originLabel'>|null|undefined):boolean{
 return Boolean(q?.correctAnswer&&!q.auditIncident&&q.practiceSource!=='official'&&q.originLabel!=='Externo'&&!q.id.startsWith('external-preview:'));
}
export function usePedagogicalSink(userId:string|null|undefined,curriculum:string|null|undefined){
 const scope=useContext(Context);
 return scope&&scope.userId===userId&&scope.curriculum===curriculum?scope.sink:null;
}
export function usePedagogicalSurfaceSession(prefix:string){
 const ref=useRef<string|null>(null);
 if(ref.current===null)ref.current=prefix+'-'+createId();
 return ref.current;
}
type Fields=Pick<PedagogicalObservation,'kind'|'surface'|'questionId'|'manualVersionId'|'manualAnchor'|'selectedOption'>;
export function usePedagogicalReporter(userId:string|null|undefined,curriculum:string|null|undefined,sessionId:string|null|undefined,explicitSink?:PedagogicalObservationSink|null){
 const shared=usePedagogicalSink(userId,curriculum);
 const sink=explicitSink??shared;
 return useMemo(()=>{
  if(!sink||!userId||curriculum!=='gv_adm_c1_2026'||!sessionId)return null;
  const context:PedagogicalCaptureContext={userId,curriculum,sessionId};
  return (fields:Fields)=>{
   try{
    const parsed=parsePedagogicalObservationBatch([{...fields,eventId:createId(),sessionId,clientOccurredAt:new Date().toISOString()}]);
    if(parsed.ok)sink.record(context,parsed.events[0]);
   }catch{/* never block learning */}
  };
 },[sink,userId,curriculum,sessionId]);
}
export function useStudyPedagogicalCapture(userId:string|null|undefined,curriculum:string|null|undefined,sessionId:string|null|undefined){
 const sink=usePedagogicalSink(userId,curriculum);
 return useMemo(()=>{
  if(!sink||!userId||curriculum!=='gv_adm_c1_2026'||!sessionId)return null;
  const context={userId,curriculum,sessionId};
  return createTestPedagogicalCapture({sessionId,emit:event=>sink.record(context,event)});
 },[sink,userId,curriculum,sessionId]);
}
export function usePedagogicalReview(userId:string|null|undefined,curriculum:string|null|undefined,sessionId:string|null|undefined,questionId:string|null,surface:PedagogicalSurface,solution:boolean){
 // Effect callers report only after the actual question/result is mounted.
 const report=usePedagogicalReporter(userId,curriculum,sessionId);
 const previous=useRef<{report:typeof report;key:string;solution:boolean}|null>(null);
 useEffect(()=>{
  if(!report||!questionId){previous.current=null;return;}
  const key=surface+':'+questionId;
  const visit=previous.current;
  const same=visit?.report===report&&visit.key===key;
  if(!same)report({kind:'question_exposed',surface,questionId});
  if(solution&&(!same||!visit?.solution))report({kind:'solution_viewed',surface,questionId});
  previous.current={report,key,solution};
 },[report,questionId,surface,solution]);
}
