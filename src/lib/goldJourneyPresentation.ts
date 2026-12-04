import type {GoldJourney} from './goldJourneyApi';
import type {GoldCoachPlan} from './goldCoachPlan';

export type GoldStepStatus='done'|'current'|'pending'|'skipped'|'scheduled';
export type GoldStep={label:string;status:GoldStepStatus;detail:string};
export function goldJourneySteps(journey:GoldJourney|null,plan:GoldCoachPlan|null,surface:'coach'|'manual'|'results'):GoldStep[]{
 if(!journey&&(!plan||!['study','practice'].includes(plan.kind)))return [];
 if(journey&&['closed','invalidated'].includes(journey.phase))return [];
 const focused=journey?journey.kind==='focus':plan?.kind==='study';
 const phase=journey?.phase??(focused?'reading':'ready');
 const reading=phase==='reading',feedback=phase==='feedback';
 const confirming=surface==='results'&&phase==='practicing';
 const needsReinforcement=feedback&&focused&&journey?.round===1&&journey.correct_count!==journey.question_ids.length;
 const reviewDate=feedback&&focused&&!needsReinforcement&&journey?.revisit_after?new Date(journey.revisit_after).toLocaleDateString('es-ES'):null;
 return [
  {label:'Diagnóstico',status:'done',detail:'Objetivo identificado'},
  {label:'Estudio dirigido',status:!focused||journey?.deferred_at?'skipped':reading?'current':journey?.reviewed_at?'done':'pending',
   detail:!focused?'No requerido':journey?.deferred_at?'Lectura aplazada':reading?'Siguiente paso':journey?.reviewed_at?'Lectura confirmada por ti':'Sin confirmación'},
  {label:'Práctica específica',status:feedback?'done':confirming?'done':reading?'pending':'current',
   detail:feedback?'Respuestas registradas':confirming?'Envío pendiente de confirmar':reading?'Pendiente':phase==='practicing'?'Bloque en curso':'Preparada'},
  {label:'Comprobación',status:feedback?'done':confirming?'current':'pending',detail:feedback?'Resultado confirmado':confirming?'Verificar guardado':'Pendiente'},
  {label:'Refuerzo y repaso',status:reviewDate?'scheduled':needsReinforcement?'current':'pending',detail:reviewDate?'Previsto: '+reviewDate:needsReinforcement?'Nuevo refuerzo':feedback&&!focused?'Según próximo objetivo':'Pendiente'}
 ];
}
