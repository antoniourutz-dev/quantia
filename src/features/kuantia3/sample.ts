// Synthetic office exercises for preview only. No official syllabus, account or backend.
import { summarizeC1Cases, type ScoredActivity } from '../../lib/c1CaseProgress';
import { aptitudes, random, shuffle } from '../aptitudes/model';
import type { OptionKey, Question } from '../../types';
import type { Context, Attempt } from './record';

export const desks=[
  'Registro de entrada','Atención ciudadana','Gestión de expedientes','Archivo documental',
  'Citas y turnos','Revisión de solicitudes','Administración electrónica','Control de inventario',
  'Correspondencia','Oficina de personal','Atención telefónica','Gestión económica',
  'Compras y suministros','Archivo central','Control de calidad','Gestión de notificaciones',
  'Información al público','Digitalización','Buzón de consultas','Oficina de becas',
  'Biblioteca','Traducción','Movilidad','Control de envíos','Gestión de salas','Almacén',
  'Gestión documental','Formación','Registro de salida','Recepción','Gestión de ausencias',
  'Mantenimiento','Oficina de recursos','Planificación semanal',
];
export const tips=[
  'Separa las altas de las bajas. Suma a la cola inicial las entradas y resta las salidas. Si un expediente reabre, vuelve a sumarlo.',
  'En una secuencia de códigos, identifica el primer número y el salto entre registros. Del primer elemento al último hay un salto menos que elementos.',
  'Para calcular la carga de un equipo, multiplica los puestos activos por el rendimiento de cada puesto y por el tiempo de trabajo.',
  'Para hallar una proporción, divide la parte entre el total inicial. Multiplica el resultado por cien y comprueba la unidad que te piden.',
];
const options:OptionKey[]=['a','b','c','d'];
function exercise(index:number,step:number):Question{
  const area=desks[index]??'Oficina de apoyo';
  const n=24+3*index+step, a=5+index+step, b=2+(index+step)%5;
  const rate=10*(2+(index+step)%7);
  const items:[string,number,string][]=[
    ['Hay '+n+' solicitudes pendientes. Entran '+a+' y se resuelven '+b+'. ¿Cuántas quedan?',n+a-b,n+' + '+a+' − '+b],
    ['El primer registro de la serie es el '+n+'. Los códigos avanzan de '+b+' en '+b+'. ¿Cuál ocupa la posición '+a+'?',n+(a-1)*b,n+' + ('+a+' − 1) × '+b],
    ['Cada uno de los '+b+' puestos completa '+a+' fichas por hora. ¿Cuántas completan juntos en tres horas?',3*a*b,b+' × '+a+' × 3'],
    ['Se han revisado '+rate*2+' documentos de un lote de 200. ¿Qué porcentaje se ha revisado?',rate,rate*2+' ÷ 200 × 100'],
    ['Al cierre quedaban '+n+' avisos. Se reabren '+a+' y se cierran '+b+' duplicados y otros 3 avisos. ¿Cuántos siguen abiertos?',n+a-b-3,n+' + '+a+' − '+b+' − 3'],
    ['Se asignan '+a+' números consecutivos a partir del '+n+', incluido. ¿Cuál es el último?',n+a-1,n+' + '+a+' − 1'],
    ['Se reparten '+a*b+' llamadas a partes iguales entre '+b+' personas. Si cada una atiende dos, ¿cuántas le quedan a cada una?',a-2,a*b+' ÷ '+b+' − 2'],
    ['De '+(a*10)+' carpetas, el 20 % están completas. ¿Cuántas quedan por completar?',8*a,a*10+' × 0,80'],
  ];
  const [text,value,math]=items[step];
  const variants=shuffle(random(index*167+step*17+10),[value,value+1,value+b,value-1]);
  return {id:'sample-'+index+'-'+step,number:index*8+step+1,text:area+' · '+text,
    category:'Tema '+(index+1)+'. '+area,questionScope:'specific',syllabus:'specific',
    options:variants.map((v,i)=>({id:options[i],text:String(v)+(step===3?' %':'')})),
    correctAnswer:options[variants.indexOf(value)],explanation:math+' = '+value+(step===3?' %.':'.')+' '+tips[step%4]};
}
const topics=desks.map((title,i)=>({title,topicNumber:i+1,id:'t'+i,questions:Array.from({length:8},(_,j)=>exercise(i,j))}));
const questions=topics.flatMap(t=>t.questions);
const office=[0,1,2].map(n=>exercise(34,n));
export function sample(now:number){
  const activity:ScoredActivity[]=[];
  const answer=(q:Question,days:number,isCorrect:boolean)=>{
    const date=new Date(now);
    date.setDate(date.getDate()-days);
    activity.push({sessionId:'sample-day-'+days,questionId:q.id,answeredAt:date.toISOString(),isCorrect});
  };
  for(const [i,t] of topics.entries()){
    if(i>19||i===10||i===15)continue;
    const complete=[0,1,4,8,11,14,16].includes(i);
    for(const [j,q] of t.questions.slice(0,complete?8:i%4+3).entries()){
      if(complete)answer(q,9,true);
      answer(q,complete?(i%5+1):i%3===0?0:2+(i%5),!(i%4===2&&j===0));
    }
  }
  const attempts:Attempt[]=aptitudes.slice(0,6).flatMap((family,i)=>Array.from({length:6},(_,j)=>({
    family,finished_at:new Date(now-86400000).toISOString(),duration_ms:23000+3000*i,outcome:j===i||i===5&&j<3?'wrong' as const:'correct' as const,
  })));
  return {activity,attempts};
}
export function sampleContext(activity:ScoredActivity[]):Context{
  const item={id:'office',title:'Un turno de mañana',caseNumber:1,questionIds:office.map(q=>q.id)};
  return {activity,userId:'demo',concepts:topics,questions,practicalUnavailable:false,cases:[
    {questionIds:item.questionIds,progress:summarizeC1Cases([item],activity)[0],
      case:{id:item.id,title:item.title,case_number:1,statement:'Apoya a la oficina en tres tareas consecutivas.',source_pages:[],source_title:'Muestra',curriculum_key:'demo'}}]};
}
export const examples={topics,office,exam:[questions[3],questions[14],questions[17],questions[28],questions[32],questions[47]]};
