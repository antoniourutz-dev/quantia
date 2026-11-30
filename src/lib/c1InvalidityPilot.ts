// Experimental extension: no change to the existing mastery or test scheduler.
export type InvalidityFocus = {
  questionId:string; expectedReference:string; units:readonly string[]; reference:string;
  title:string; prompt:string; criteria:readonly string[]; explanation:string;
  application:{prompt:string; options:readonly string[]; correct:number; feedback:string};
};
export const invalidityFocuses: readonly InvalidityFocus[] = [
  {questionId:'7636',expectedReference:'Ley 39/2015 art. 48.1-3',units:['L39-U083','L39-U091'],reference:'47.1.e y 48.2',title:'Distinguir omisión del procedimiento y defecto de forma',
   prompt:'¿Cuándo determina la anulabilidad un defecto de forma? ¿Qué sucede si se ha prescindido total y absolutamente del procedimiento legalmente establecido?',
   criteria:['Requisito formal indispensable para alcanzar el fin del acto o indefensión de los interesados.','Omisión total y absoluta del procedimiento: nulidad de pleno derecho.'],
   explanation:'No todo defecto formal invalida un acto. El art. 48.2 exige alguna de las dos condiciones indicadas; el supuesto de omisión total y absoluta del art. 47.1.e es distinto.',
   application:{prompt:'En un procedimiento tramitado, un defecto formal impide al interesado defenderse. No concurre ninguna causa de nulidad de pleno derecho. ¿Qué consecuencia corresponde?',options:['Nulidad automática','Anulabilidad','Ninguna consecuencia invalidante'],correct:1,feedback:'Anulabilidad por indefensión, art. 48.2.'}},
  {questionId:'7603',expectedReference:'Ley 39/2015 art. 49.1',units:['L39-U093'],reference:'49.1',title:'Límites de la extensión de la invalidez',
   prompt:'¿Se extiende necesariamente la nulidad o anulabilidad de un acto a los actos sucesivos del procedimiento?',
   criteria:['No se extiende a los actos sucesivos que sean independientes del primero.'],
   explanation:'El art. 49.1 protege los actos sucesivos independientes. No permite presumir la independencia de todos los actos.',
   application:{prompt:'Tras anular un acto, consta que un acto posterior del mismo procedimiento es independiente del primero. ¿Qué impone por sí sola la anulación inicial?',options:['Anular también el posterior','Declarar nulo todo el expediente','No extender la invalidez al posterior'],correct:2,feedback:'La invalidez no se extiende al acto sucesivo independiente (49.1).'}},
  {questionId:'7602',expectedReference:'Ley 39/2015 art. 51',units:['L39-U096'],reference:'51',title:'Conservación de actos y trámites',
   prompt:'¿Qué actos y trámites debe conservar el órgano que declara la nulidad o anula las actuaciones?',
   criteria:['Siempre los actos y trámites cuyo contenido hubiera sido igual de no cometerse la infracción.'],
   explanation:'El criterio del art. 51 es que el contenido no hubiera cambiado sin la infracción, no que todos los trámites deban conservarse.',
   application:{prompt:'Al anular actuaciones, se comprueba que un informe previo habría tenido exactamente el mismo contenido sin la infracción. ¿Qué procede respecto al informe según el art. 51?',options:['Conservarlo','Repetirlo siempre','Convalidarlo como acto nulo'],correct:0,feedback:'Debe conservarse ese trámite cuyo contenido habría permanecido igual.'}},
  {questionId:'7596',expectedReference:'Ley 39/2015 art. 52.1',units:['L39-U095','L39-U097'],reference:'50 y 52.1',title:'Conversión frente a convalidación',
   prompt:'¿Qué clase de actos pueden convalidarse conforme al artículo 52.1? ¿En qué se distingue la conversión del artículo 50?',
   criteria:['Convalidación: actos anulables mediante subsanación de sus vicios.','Conversión: actos nulos o anulables que contienen los elementos constitutivos de otro acto, cuyos efectos producen.'],
   explanation:'La conversión no subsana el acto para hacerlo válido como tal; produce los efectos de otro acto. La convalidación del art. 52.1 se refiere a actos anulables.',
   application:{prompt:'Un acto nulo contiene todos los elementos constitutivos de otro acto distinto. ¿Qué figura regula el art. 50 para ese supuesto?',options:['Convalidación','Conversión','Conservación de trámites'],correct:1,feedback:'Conversión: produce los efectos del otro acto.'}},
  {questionId:'7635',expectedReference:'Ley 39/2015 art. 52.1-4',units:['L39-U080','L39-U099'],reference:'47.1.b y 52.3',title:'Incompetencia y convalidación',
   prompt:'¿Quién puede convalidar un acto cuando el vicio es una incompetencia que no determina nulidad? ¿Qué incompetencia constituye nulidad según el art. 47.1.b?',
   criteria:['Órgano competente que sea superior jerárquico del que dictó el acto viciado.','Incompetencia manifiesta por razón de materia o territorio: nulidad de pleno derecho.'],
   explanation:'La posibilidad del art. 52.3 está condicionada a que la incompetencia no determine nulidad y a la superioridad jerárquica del órgano competente.',
   application:{prompt:'Un acto presenta incompetencia no determinante de nulidad y el órgano competente es superior jerárquico del que lo dictó. ¿Qué permite el art. 52.3?',options:['Convalidación por cualquier órgano','Conversión obligatoria','Convalidación por ese órgano competente'],correct:2,feedback:'Puede convalidarlo el órgano competente superior jerárquico.'}}
];
type CandidateQuestion={id:string;correctAnswer:unknown;studyLawReference?:string|null};
type Attempt={questionId:string;answeredAt:string;isCorrect:boolean};
// A failed question is only a reason to offer a practice focus, not a diagnosis.
export function selectInvalidityFocus(questions:readonly CandidateQuestion[],activity:readonly Attempt[],now=Date.now()):InvalidityFocus|null{
  const available=new Map(questions.filter(q=>q.correctAnswer!=null).map(q=>[q.id,q]));
  const latest=new Map<string,{time:number;correct:boolean}>();
  for(const a of activity){
    if(!available.has(a.questionId)||typeof a.isCorrect!=='boolean')continue;
    const time=Date.parse(a.answeredAt);
    if(!Number.isFinite(time)||time>now)continue;
    const old=latest.get(a.questionId);
    // At an identical timestamp, prefer no recommendation rather than infer an unresolved failure.
    if(!old||time>old.time||(time===old.time&&a.isCorrect))latest.set(a.questionId,{time,correct:a.isCorrect});
  }
  return invalidityFocuses.filter(f=>available.get(f.questionId)?.studyLawReference?.trim()===f.expectedReference&&latest.get(f.questionId)?.correct===false)
    .sort((a,b)=>latest.get(b.questionId)!.time-latest.get(a.questionId)!.time)[0]??null;
}
