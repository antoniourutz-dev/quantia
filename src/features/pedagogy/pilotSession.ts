import { parseStudyAtlas } from '../studyTopics/atlas';
import t01 from '../studyTopics/fixtures/T01_ESKEMA_v0.6.json';
import t09 from './fixtures/T09_source_excerpt.json';
import t12 from './fixtures/T12_source_excerpt.json';
import spatial from './fixtures/T12_SPATIAL_EV11.json';
import { bindConcept,activityFor,gradeMultiCase,type BoundConcept,type CaseTarget,type CaseAnswer } from './atlasLearningAdapter';
import { activityKey,conceptKey,projectLearning,learningPlan,localDay,type ActivityRef,type EvidenceEvent } from './learningEngine';

function atlas(raw:typeof t01|typeof t09|typeof t12){
 const parsed=parseStudyAtlas(raw,{topicId:raw.topic_id,topicCode:raw.topic_code});
 if(!parsed)throw Error('Invalid pilot atlas');return parsed;
}
const a01=atlas(t01),a09=atlas(t09),a12=atlas(t12);
const guarantee=bindConcept(a01,{id:'reinforced-protection',sheetId:'T01-ESK-001',anchor:'T01-E01-R011',label:'Tutela reforzada y amparo'});
const clocks=bindConcept(a09,{id:'three-clocks',sheetId:'T09-ESK-017',anchor:'T09-E04-R026',label:'Tres relojes disciplinarios'});
const chair=bindConcept(a12,{id:'chair',sheetId:'T12-ESK-009',anchor:'T12-E01-R010',label:'Asiento'});
const keyboard=bindConcept(a12,{id:'keyboard',sheetId:'T12-ESK-009',anchor:'T12-E01-R010',label:'Teclado'});
const footrest=bindConcept(a12,{id:'footrest',sheetId:'T12-ESK-009',anchor:'T12-E01-R010',label:'Reposapiés'});
export const pilotConcepts=[guarantee,clocks,chair,keyboard,footrest];
type Option={id:string;label:string};
export type PilotItem={ref:ActivityRef;format:'decision'|'clock'|'spatial';prompt:string;options:Option[];correctId:string;feedback:string};
const item=(c:BoundConcept,id:string,format:PilotItem['format'],kind:ActivityRef['kind'],pool:ActivityRef['pool'],prompt:string,options:string[],correct:number,feedback:string):PilotItem=>({ref:activityFor(c,{id,version:'1',kind,pool,assessment:'objective'}),format,prompt,options:options.map((label,i)=>({id:String(i),label})),correctId:String(correct),feedback});
const chairRule=spatial.points.find(p=>p.id==='chair')!.rule;
const keyboardRule=spatial.points.find(p=>p.id==='keyboard')!.rule;
const footrestRule=spatial.points.find(p=>p.id==='footrest')!.rule;
// Authored pilot items, not existing bank IDs. Each reserved item varies the facts.
export const pilotItems:PilotItem[]=[
 item(guarantee,'g-r','decision','recall','practice','¿Qué protección añade el art. 53.2 a la garantía general para el art. 14?',['Tutela preferente y sumaria y eventual amparo','Solo reserva de ley orgánica','Reforma agravada'],0,'Según lámina 001, art. 14: 53.1 y 53.2; no equivale por sí solo a reserva de LO ni reforma agravada.'),
 item(guarantee,'g-t','decision','transfer','reserved','Una persona invoca la objeción de conciencia del art. 30.2. ¿Se extienden ambas vías reforzadas?',['Ambas','Solo la extensión expresa del amparo','Ninguna'],1,'El 53.2 extiende el amparo, no la tutela judicial preferente y sumaria.'),
 item(guarantee,'g-d','decision','delayed','reserved','Una persona confunde la igualdad del art. 14 con la pertenencia a la sección primera. ¿Qué consecuencia es correcta?',['La reforma del art. 14 es necesariamente agravada','El art. 14 queda fuera del amparo','Tiene tutela reforzada, pero no por ello reserva de LO de desarrollo'],2,'Distinguir tutela del 53.2 y el régimen de los arts. 81.1 y 168.'),
 item(clocks,'c-r','clock','recall','practice','¿Qué hecho inicia el reloj de cancelación de la anotación?',['Comisión de la falta','Firmeza de la sanción','Cumplimiento de la sanción'],2,'T09-ESK-017: cancelación desde cumplimiento.'),
 item(clocks,'c-t','clock','transfer','reserved','Sanción leve firme en enero y cumplida en abril. ¿Qué hecho inicia cada reloj?',['Prescripción de sanción: enero; cancelación: abril','Ambos en enero','Ambos en abril'],0,'Prescripción de sanción desde firmeza en vía administrativa; cancelación desde cumplimiento. No es cálculo de vencimientos.'),
 item(clocks,'c-d','clock','delayed','reserved','Una falta continuada cesa en marzo. ¿Desde qué hecho se cuenta la prescripción de esa falta?',['Desde firmeza','Desde cese de comisión','Desde cumplimiento'],1,'La prescripción de la falta continuada parte de su cese; no confundir con los otros relojes.'),
 item(chair,'s-r','spatial','recall','practice','¿Qué debe poder regularse en el asiento y respaldo?',['Solo el asiento','Altura del asiento y del respaldo, y reclinación del respaldo','Solo reclinación'],1,chairRule),
 item(chair,'s-t','spatial','transfer','reserved','Una silla estable tiene altura regulable, pero respaldo de altura fija. ¿Basta la estabilidad?',['Sí','Sí si hay reposapiés','No, falta ajuste de altura del respaldo'],2,chairRule),
 item(chair,'s-d','spatial','delayed','reserved','El respaldo se reclina y cambia de altura, pero el asiento tiene altura fija. ¿Qué exigencia falta?',['Altura regulable del asiento','Altura de la pantalla','Reposapiés obligatorio'],0,chairRule),
 item(keyboard,'k-r','spatial','recall','practice','¿Qué requiere el teclado en relación con la pantalla?',['Independencia e inclinación','Integración fija','Solo símbolos visibles'],0,keyboardRule),
 item(keyboard,'k-t','spatial','transfer','reserved','El teclado es legible y mate, pero no permite apoyar brazos y manos delante. ¿Qué falta?',['Nada','Espacio suficiente de apoyo','Brillo de teclas'],1,keyboardRule),
 item(keyboard,'k-d','spatial','delayed','reserved','Un teclado inclinado e independiente produce reflejos molestos. ¿Qué requisito hay que revisar?',['Altura legal de 30 mm','Reposapiés','Superficie mate'],2,keyboardRule),
 item(footrest,'f-r','spatial','recall','practice','¿A quién debe ofrecerse reposapiés?',['A quienes lo deseen','Solo a quienes tengan lesión','A nadie si la silla se regula'],0,footrestRule),
 item(footrest,'f-t','spatial','transfer','reserved','Se ofrece reposapiés a quien lo solicita, pero otra persona no lo utiliza. ¿La falta de uso implica por sí sola incumplimiento?',['Sí','No','Solo si supera cuatro horas'],1,footrestRule),
 item(footrest,'f-d','spatial','delayed','reserved','En una oficina se prohíbe ofrecer reposapiés incluso si se solicita. ¿Qué regla se incumple?',['Uso universal obligatorio','Distancia de pantalla','Disponibilidad para quien lo desee'],2,footrestRule)
];
export const multiTargets:CaseTarget[]=[{id:'chair',concept:chair.ref,violation:true,expectedRuleId:'chair'},{id:'keyboard',concept:keyboard.ref,violation:true,expectedRuleId:'keyboard'},{id:'footrest',concept:footrest.ref,violation:false}];
export const multiFacts=[
 {id:'chair',label:'Asiento',fact:'Altura fija y respaldo reclinable.'},
 {id:'keyboard',label:'Teclado',fact:'Superficie brillante, con espacio suficiente delante.'},
 {id:'footrest',label:'Reposapiés',fact:'Disponible para quien lo desea; no se utiliza en este puesto.'}
];
export const caseActivities=pilotConcepts.filter(c=>multiTargets.some(t=>conceptKey(t.concept)===conceptKey(c.ref))).map(c=>activityFor(c,{id:'inspection-office-b',version:'1',kind:'transfer',assessment:'objective',pool:'reserved'}));
export const pilotCatalog=[...pilotItems.map(i=>i.ref),...caseActivities];
export type PilotAttempt={id:string;activityKey:string;at:string;assisted:boolean;answerId:string};
/** Preview only: in production the server validates results. Exposure is tracked separately
 * by an explicit ledger, even when the learner abandons. */
export type Exposure={activityKey:string;at:string;attemptId:string};
export type PilotLedger={exposures:Exposure[];events:EvidenceEvent[]};
export const emptyLedger=():PilotLedger=>({exposures:[],events:[]});
function ensureDate(at:string){localDay(at,'Europe/Madrid');}
export function expose(ledger:PilotLedger,key:string,attemptId:string,at:string):PilotLedger{
 ensureDate(at);
 if(!pilotCatalog.some(a=>activityKey(a)===key)||!attemptId.trim()||attemptId.length>150)throw Error('Unknown activity');
 if(ledger.exposures.some(e=>e.attemptId===attemptId&&e.activityKey!==key&&(!caseActivities.some(a=>activityKey(a)===e.activityKey)||!caseActivities.some(a=>activityKey(a)===key))))throw Error('Attempt already assigned');
 const old=ledger.exposures.find(e=>e.attemptId===attemptId&&e.activityKey===key);
 if(old){if(old.at!==at)throw Error('Conflicting exposure');return ledger;}
 if(ledger.events.some(e=>e.attemptId===attemptId))throw Error('Completed attempt');
 return {...ledger,exposures:[...ledger.exposures,{activityKey:key,at,attemptId}]};
}
function priorExposure(ledger:PilotLedger,key:string,attemptId:string){
 return ledger.exposures.some(e=>e.activityKey===key&&e.attemptId!==attemptId);
}
function evaluate(ledger:PilotLedger,ref:ActivityRef,attemptId:string,at:string,result:EvidenceEvent['result'],assisted:boolean):EvidenceEvent{
 ensureDate(at);const key=activityKey(ref);
 const own=ledger.exposures.find(e=>e.activityKey===key&&e.attemptId===attemptId);
 if(ledger.events.some(e=>e.attemptId===attemptId&&conceptKey(e.concept)===conceptKey(ref.concept)))throw Error('Completed attempt');
 if(!own||at<own.at)throw Error('Missing exposure or invalid order');
 // Previously exposed variants can be practiced, but cannot count as independent.
 return {id:JSON.stringify([attemptId,pilotCatalog.findIndex(a=>activityKey(a)===key)]),attemptId,activityId:ref.id,activityVersion:ref.version,concept:ref.concept,at,result,assisted,previouslyExposed:priorExposure(ledger,key,attemptId)||(ref.kind==='delayed'&&localDay(own.at,'Europe/Madrid')!==localDay(at,'Europe/Madrid'))};
}
function append(ledger:PilotLedger,events:EvidenceEvent[],at:string){
 const next={...ledger,events:[...ledger.events,...events]};
 projectLearning(pilotCatalog,next.events,at);return next;
}
export function submitItem(ledger:PilotLedger,attempt:PilotAttempt){
 const item=pilotItems.find(i=>activityKey(i.ref)===attempt.activityKey);
 if(!item||!item.options.some(o=>o.id===attempt.answerId))throw Error('Invalid answer');
 const pass=item.correctId===attempt.answerId;
 const ev=evaluate(ledger,item.ref,attempt.id,attempt.at,pass?'pass':'fail',attempt.assisted);
 return {ledger:append(ledger,[ev],attempt.at),pass,feedback:item.feedback};
}
export function exposeCase(ledger:PilotLedger,attemptId:string,at:string){
 return caseActivities.reduce((l,a)=>expose(l,activityKey(a),attemptId,at),ledger);
}
export function submitCase(ledger:PilotLedger,attemptId:string,at:string,answers:CaseAnswer[]){
 const report=gradeMultiCase(multiTargets,answers);
 const events=report.outcomes.map(o=>{
  const ref=caseActivities.find(a=>conceptKey(a.concept)===conceptKey(o.concept))!;
  return evaluate(ledger,ref,attemptId,at,['correct','correct-rejection'].includes(o.kind)?'pass':o.kind==='wrong-rule'?'partial':'fail',false);
 });
 return {ledger:append(ledger,events,at),report};
}
export function pilotPlan(ledger:PilotLedger,now:string){
 ensureDate(now);
 const states=projectLearning(pilotCatalog,ledger.events,now);
 if(ledger.exposures.some(e=>e.at>now))throw Error('Future exposure');
 // Include abandoned exposures in selection exclusion without fabricating a scored event.
 for(const state of states){
  for(const a of pilotCatalog.filter(a=>conceptKey(a.concept)===conceptKey(state.concept))){
   if(ledger.exposures.some(e=>e.activityKey===activityKey(a))){
    const variant=JSON.stringify([a.id,a.version]);if(!state.usedVariants.includes(variant))state.usedVariants.push(variant);
   }
  }
 }
 return {states,plan:learningPlan(pilotCatalog,states,now)};
}
