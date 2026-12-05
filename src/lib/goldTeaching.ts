// Deterministic teaching strategies. A task demand is observable; a learner's
// cognitive cause is not. Never diagnose a misconception from a wrong answer.
export type GoldTeachingKind='negative'|'deadline'|'competence'|'exception'|'literal'|'application'|'contrast'|'general';
export type GoldTeachingDiagnosis={kind:GoldTeachingKind;label:string;instruction:string;alternative:string};
const strategies:Record<GoldTeachingKind,Omit<GoldTeachingDiagnosis,'kind'>>={
 negative:{label:'Identificar la opción incorrecta',instruction:'Antes de elegir, localiza la instrucción del enunciado. Comprueba qué opciones son verdaderas y cuál es la que se solicita.',alternative:'Sin mirar la solución, intenta recordar la regla. Después compara cada opción con ella y comprueba si te piden la verdadera o la falsa.'},
 deadline:{label:'Precisar un plazo',instruction:'Localiza la regla y distingue duración, unidad de tiempo y momento inicial. Comprueba si hay condiciones o excepciones.',alternative:'Aparta el texto e intenta recuperar duración, unidad y punto de partida. Contrasta cada elemento con el apartado antes de practicar.'},
 competence:{label:'Identificar quién actúa',instruction:'Distingue quién realiza la actuación, qué función tiene y en qué condiciones. No confundas órganos con funciones parecidas.',alternative:'Intenta recordar primero el órgano y después su función. Contrasta en el manual quién actúa y quién no tiene esa atribución.'},
 exception:{label:'Distinguir regla y excepción',instruction:'Separa la regla general de los supuestos en los que deja de aplicarse. Revisa las condiciones exactas.',alternative:'Explica de memoria la regla general y el supuesto excepcional. Comprueba después qué requisito los diferencia.'},
 literal:{label:'Reconocer la formulación normativa',instruction:'Compara el significado y las palabras que utiliza el texto. Presta atención a términos parecidos que cambian el alcance.',alternative:'Intenta reconstruir la formulación sin mirar. Contrasta únicamente las palabras que cambian el sentido; evita memorizar la letra de una opción.'},
 application:{label:'Aplicar una regla',instruction:'Identifica los hechos relevantes y la regla que los regula. Comprueba si se cumplen todos sus requisitos.',alternative:'Resume los hechos, recupera la regla de memoria y justifica por qué se aplica o no antes de revisar el texto.'},
 contrast:{label:'Comparar conceptos',instruction:'Localiza qué características distinguen los conceptos y qué elementos comparten.',alternative:'Describe sin mirar una diferencia decisiva entre los conceptos y comprueba después si está respaldada por el manual.'},
 general:{label:'Recuperar el conocimiento',instruction:'Localiza la regla central y sus condiciones. Explica con tus propias palabras qué establece.',alternative:'Esta vez no te limites a releer: intenta explicar la regla de memoria, identifica lo que falta y vuelve al texto solo para comprobarlo.'}
};
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
/** Classifies explicit demands, not distractors, answer letters or legal facts. */
export function diagnoseGoldTeachingDemand(stem:string,operation?:string|null):GoldTeachingDiagnosis{
 const s=normalize(stem);
 let kind:GoldTeachingKind='general';
 if(/\b(?:senale|indique|identifique|seleccione|marque|elija|escoja|cual)\b[^.!?]{0,160}\b(?:incorrect[ao]s?|fals[ao]s?)\b/.test(s)||
    /\b(?:que|cual|quien)\s+(?:de\s+[^.!?]{1,60}\s+)?no\s+(?:figura|se recoge|se incluye|forma parte|corresponde|se exige|esta incluid[ao]|aparece|es correct[ao])\b/.test(s))kind='negative';
 else if(/\b(?:en|de|por|durante|hasta)?\s*(?:que|cual(?: es el)?)\s+plazo\b|\bcuant[oa]s?\s+(?:tiempo|dias|meses|anos|horas)\b|\bplazo\s+(?:maximo|minimo)\b/.test(s))kind='deadline';
 else if(/\b(?:a quien corresponde|quien es competente|que organo|cual es el organo|que autoridad|que institucion)\b/.test(s))kind='competence';
 else if(/\b(?:que excepcion|cual es la excepcion|en que supuesto excepcional|que requisito[^.!?]{0,60}esa excepcion)\b/.test(s))kind='exception';
 else if(/\b(?:literalmente|tenor literal|redaccion literal|formulacion literal)\b/.test(s))kind='literal';
 else if(operation==='aplicacion')kind='application';
 else if(operation==='contraste')kind='contrast';
 return {kind,...strategies[kind]};
}
export type GoldTeachingQuestion={id:string;stem:string;operation?:string|null;explanation?:string|null;reference?:string|null;isFocus:boolean};
export type GoldTeachingObservation={questionId:string;sessionId:string;answeredAt:string;isCorrect:boolean};
export type GoldTeachingSupportModel={
 diagnosis:GoldTeachingDiagnosis;strategy:string;
 basis:'target'|'confirmed_result'|'recorded_error';
 focus:boolean;explanation:string|null;reference:string|null;
};
export function buildGoldTeachingSupport(input:{
 phase:'reading'|'feedback';round:number;focusQuestionId:string;questions:readonly GoldTeachingQuestion[];
 observations?:readonly GoldTeachingObservation[];confirmed?:readonly {question_id:string;correct:boolean}[];now:number;
}):GoldTeachingSupportModel|null{
 const questions=[...new Map(input.questions.map(q=>[q.id,q])).values()];
 const focus=questions.find(q=>q.id===input.focusQuestionId&&q.isFocus);
 if(!focus)return null;
 let target=focus,basis:GoldTeachingSupportModel['basis']='target';
 if(input.phase==='feedback'){
   const wrong=new Set((input.confirmed??[]).filter(e=>e.correct===false).map(e=>String(e.question_id)));
   const error=questions.find(q=>q.isFocus&&wrong.has(q.id))??questions.find(q=>wrong.has(q.id));
   if(!error)return null;
   target=error;basis='confirmed_result';
 }else if(input.round>=2){
   const ids=new Set(questions.map(q=>q.id)),latest=new Map<string,GoldTeachingObservation>();
   for(const e of input.observations??[]){
     const at=Date.parse(e.answeredAt),old=latest.get(e.questionId);
     if(!ids.has(e.questionId)||!e.sessionId||!Number.isFinite(at)||at>input.now||typeof e.isCorrect!=='boolean')continue;
     // In a tie, prefer uncertainty over an unsupported success.
     if(!old||at>Date.parse(old.answeredAt)||(at===Date.parse(old.answeredAt)&&!e.isCorrect))latest.set(e.questionId,e);
   }
   const wrong=questions.filter(q=>latest.get(q.id)?.isCorrect===false).sort((a,b)=>Number(b.isFocus)-Number(a.isFocus)||Date.parse(latest.get(b.id)!.answeredAt)-Date.parse(latest.get(a.id)!.answeredAt)||a.id.localeCompare(b.id))[0];
   if(wrong){target=wrong;basis='recorded_error';}
 }
 const diagnosis=diagnoseGoldTeachingDemand(target.stem,target.operation);
 // The original explanation may be consulted only after a recorded wrong result,
 // never as part of the unattempted first teaching recommendation.
 const explanation=basis!=='target'&&target.explanation?.trim()&&target.explanation.trim()!=='Sin explicación disponible.'?target.explanation.trim():null;
 return {diagnosis,strategy:input.round>=2||input.phase==='feedback'?diagnosis.alternative:diagnosis.instruction,basis,focus:target.isFocus,explanation,reference:explanation?target.reference?.trim()||null:null};
}

/** Only server-confirmed item outcomes distinguish the original target from complementary work. */
export function goldConfirmedFocusOutcome(focusIds:readonly number[]|null|undefined,evidence:readonly {question_id:string;correct:boolean}[]|undefined):'unknown'|'correct'|'incorrect'{
 if(!focusIds?.length||!evidence)return 'unknown';
 const expected=new Set(focusIds.map(String));
 const observed=new Map<string,boolean>();
 for(const e of evidence){
   const id=String(e.question_id);
   if(!expected.has(id)||typeof e.correct!=='boolean')continue;
   if(observed.has(id)&&observed.get(id)!==e.correct)return 'unknown';
   observed.set(id,e.correct);
 }
 if([...observed.values()].some(correct=>!correct))return 'incorrect';
 return observed.size===expected.size?'correct':'unknown';
}
