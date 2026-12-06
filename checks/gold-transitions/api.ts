import type {GoldJourney} from '../../src/lib/goldJourneyApi';
import {delay} from './study';
export const manual={topicNumber:1,versionId:'v1',anchor:'T01-E01-R001'};
export const questions=[1,2,3].map(id=>({id:String(id),number:id,text:'Pregunta sintética '+id,options:[{id:'a',text:'Correcta'},{id:'b',text:'Incorrecta'}],correctAnswer:'a',explanation:'Explicación',syllabus:'specific',category:'Tema 1',questionScope:'specific'}));
const reading:GoldJourney={id:'j1',kind:'focus',phase:'reading',focus_question_id:1,family:'GF-T01-TEST',topic_number:1,manual_version_id:'v1',manual_anchor:manual.anchor,question_ids:[1,2,3],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
let journey:GoldJourney|null=location.hash?{...reading}:null;
export async function getGoldJourney(){await delay();return {journey};}
const plan={kind:'study',title:'Apartado de destino',description:'Lee el apartado y después comprueba lo aprendido.',theory:questions,case:null,caseQuestionCount:0,study:{topicNumber:1,anchor:manual.anchor},todayCount:0,budget:20,estimatedMinutes:6,practicalUnavailable:false,gold:{eligible:3,families:1,reasons:{repair:0,confirm:0,discover:3,retention:0},manual,objectiveLabel:'Apartado de destino',intervention:{key:'fixture',family:'GF-T01-TEST',questionId:'1',failures:0,lastErrorAt:0,manual}}};
export async function loadGuidedGoldCoach(){await delay();return {journey,plan:journey?null:plan};}
export async function beginGoldJourney(){await delay();journey={...reading};return journey;}
export async function verifyGoldManual(){await delay();return manual;}
export const verifyGoldRouteManual=verifyGoldManual;
export const journeyManual=(j:GoldJourney)=>j.kind==='focus'?manual:null;
export const sameGoldManual=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export async function reviewGoldJourney(){await delay();journey={...journey!,phase:'ready',reviewed_at:'2026-12-05'};return journey;}
export async function launchGoldJourney(){await delay();journey={...journey!,phase:'practicing',session_id:'s1',launched_at:'2026-12-05T12:00:00Z'};return {journey,launch:{journeyId:journey.id,sessionId:'s1',startedAt:journey.launched_at,questions,title:'GOLD-LEARNING · Práctica sintética'}};}
export function finish(){journey={...journey!,phase:'feedback',session_id:location.search.includes('stale')?'different-saved-session':'s1',correct_count:location.search.includes('reinforce')?1:3,answered_count:3};}
export async function advanceGoldJourney(){await delay();journey=journey!.correct_count===3?null:{...reading,id:'j2',round:2};return {journey};}
