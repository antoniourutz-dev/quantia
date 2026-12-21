import type { AppLocale } from '../../lib/locale';
import type { PracticeSessionSummary } from '../../types';
import type { DailyDuration } from '../../lib/dailyDuration';

export const windows = [0,10,20,30,60,75,150] as const;
export type Minutes = typeof windows[number];
export const targets = ['auto','learn','recall','repair','mixed','exam','case','aptitude'] as const;
export type Target = typeof targets[number];
export type Goal=Exclude<Target,'auto'>|'rest'|'examDay'|'past';
export type DayPreference={minutes:Minutes;target:Target};
export type Calendar=DayPreference[]; // Sunday at index zero, as for Date.getDay().
export type Signal='knowledge'|'confusion'|'reading'|'time';
export type Evidence={
  pending:number;
  errors:number;
  area?:string;
  canExam:boolean;
  canRepair?:boolean;
  canCase:boolean;
  canAptitude:boolean;
  lastExam?:string;
  signal?:Signal;
};
export type Slot={day:Date;offset:number;minutes:Minutes;goal:Goal;reason:string;examCount?:50|100};
export type Translator=(es:string,eu:string)=>string;
export const translate=(locale:AppLocale):Translator=>(es,eu)=>locale==='eu'?eu:es;
export const names=(t:Translator)=>({
  auto:t('Automático','Automatikoa'),learn:t('Estudio activo','Ikasketa aktiboa'),
  repair:t('Corregir fallos','Akatsak zuzendu'),recall:t('Repaso espaciado','Tartekako errepasoa'),
  mixed:t('Práctica mixta','Praktika mistoa'),exam:t('Simulacro','Simulakroa'),
  case:t('Caso práctico','Kasu praktikoa'),aptitude:t('Psicotécnicos','Psikoteknikoak'),
  rest:t('Descanso','Atsedena'),examDay:t('Día del examen','Azterketa eguna'),past:t('Tras el examen','Azterketaren ondoren'),
});
export const causes=(t:Translator)=>({
  knowledge:t('No lo sabía','Ez nekien'),confusion:t('Confundí dos opciones','Bi aukera nahasi ditut'),
  reading:t('Leí demasiado rápido','Azkarregi irakurri dut'),time:t('Me faltó tiempo','Denbora falta izan zait'),
});
export const strategies=(t:Translator)=>({
  knowledge:t('Cierra la explicación e intenta reconstruir la regla. Después compruébala en el temario.','Itxi azalpena eta saiatu araua gogoratzen. Ondoren, egiaztatu gai-zerrendan.'),
  confusion:t('Compara las dos opciones. Identifica la condición que hace válida solo una de ellas.','Alderatu bi aukerak. Aurkitu horietako bakarra zuzen egiten duen baldintza.'),
  reading:t('Antes de mirar las opciones, localiza la negación, el sujeto y el plazo de la pregunta.','Aukerak irakurri aurretik, bilatu ezezkoa, subjektua eta epea galderan.'),
  time:t('Haz una primera vuelta con las respuestas seguras. Marca las dudas para la segunda.','Erantzun ziur dakizkizunak lehen itzulian. Markatu zalantzak bigarrenerako.'),
});
export function defaults():Calendar{
  return ([0,20,30,20,30,20,60] as Minutes[]).map(minutes=>({minutes,target:'auto'}));
}
export function normalizeCalendar(value:unknown):Calendar|null{
  if(!Array.isArray(value)||value.length!==7||!value.every(v=>v&&windows.includes(v.minutes)&&targets.includes(v.target)))return null;
  return value.map(({minutes,target})=>({minutes,target}));
}
export const asDuration=(minutes:Minutes):DailyDuration=>minutes===75||minutes===150?60:minutes||20;
export function localKey(day:Date){
  return [day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
}
export function shift(day:Date,n:number){
  return new Date(day.getFullYear(),day.getMonth(),day.getDate()+n,12);
}
export function historySummary(sessions:PracticeSessionSummary[],now:Date){
  const first=shift(now,-6);
  first.setHours(0,0,0,0);
  const recent=new Set<string>();
  const known=new Set<string>();
  let lastExam=0;
  let questions=0;
  for(const s of sessions){
    const ts=Date.parse(s.finishedAt);
    if(!s.id||!s.total||known.has(s.id)||!Number.isFinite(ts)||ts<+first||ts>+now)continue;
    known.add(s.id);
    recent.add(localKey(new Date(ts)));
    questions+=s.total;
    if(s.mode==='simulacro')lastExam=Math.max(lastExam,ts);
  }
  return {recent,questions,lastExam:lastExam?localKey(new Date(lastExam)):undefined};
}
export function availableTargets(e:Evidence,minutes:Minutes){
  return targets.filter(k=>k==='repair'?e.canRepair!==false:k==='exam'?e.canExam&&minutes>=75:k==='case'?e.canCase:k==='aptitude'?e.canAptitude:true);
}
export function planWeek(today:Date,agenda:Calendar,daysToExam:number|null,e:Evidence,t:Translator):Slot[]{
  const copy:Record<Goal,string>={
    learn:t('Lee un apartado. Cierra el texto y explica la idea antes de practicar.','Irakurri atal bat. Itxi testua eta azaldu ideia praktikatu aurretik.'),
    recall:t('Recupera de memoria lo que ya estudiaste antes de mirar las soluciones.','Saiatu ikasitakoa gogoratzen erantzunak begiratu aurretik.'),
    repair:t('Revisa el motivo del error y vuelve a resolver sin pistas.','Begiratu akatsaren arrazoia eta saiatu berriro laguntzarik gabe.'),
    mixed:t('Alterna temas para distinguir reglas parecidas sin depender del orden.','Txandakatu gaiak, antzeko arauak ordenaren laguntzarik gabe bereizteko.'),
    case:t('Aplica las reglas a un supuesto completo. Comprueba los datos del enunciado.','Aplikatu arauak kasu oso bati. Egiaztatu enuntziatuko datuak.'),
    aptitude:t('Entrena precisión y ritmo con una serie breve.','Landu zehaztasuna eta erritmoa ariketa sorta labur batekin.'),
    exam:t('Practica con el reloj y deja la corrección para el final.','Egin ariketak erlojuarekin eta utzi zuzenketa amaierarako.'),
    rest:t('Día libre. La siguiente sesión se ajustará a tus resultados.','Atseden eguna. Hurrengo saioa zure emaitzetara egokituko da.'),
    examDay:t('Hoy es el examen. No se asignan ejercicios.','Gaur da azterketa. Ez dago ariketarik programatuta.'),
    past:t('Sin carga programada después del examen.','Ez dago saiorik programatuta azterketaren ondoren.'),
  };
  const rotation:Goal[]=['learn','mixed',...(e.canCase?['case' as const]:[]),'recall',...(e.canAptitude?['aptitude' as const]:[])];
  let bookExam=!!e.lastExam;
  let afterExam=false;
  let first=true;
  const horizon=daysToExam;
  return Array.from({length:7},(_,offset):Slot=>{
    const day=shift(today,offset);
    const {minutes,target}=agenda[day.getDay()];
    const remaining=horizon===null?Infinity:horizon-offset;
    const free=(goal:Goal):Slot=>({day,offset,goal,reason:copy[goal],minutes:0});
    if(remaining<=0)return free(remaining===0?'examDay':'past');
    if(!minutes)return free('rest');
    const allowed=availableTargets(e,minutes);
    const explicit=target!=='auto'&&allowed.includes(target);
    let goal:Goal;
    let why='';
    if(explicit) goal=target;
    else if(remaining<=1){goal='recall';why=t('Último día. Haz un repaso corto de lo conocido.','Azken eguna. Egin ezagutzen duzunaren errepaso laburra.');}
    else if(afterExam){goal=e.canRepair===false?'recall':'repair';why=t('Tras el simulacro, analiza las dudas y las respuestas en blanco.','Simulakroaren ondoren, aztertu zalantzak eta erantzun gabeko galderak.');}
    else if(first&&e.errors>0&&e.canRepair!==false){
      goal='repair';
      why=e.area?t('Empieza por ','Hasi gai honekin · ')+e.area+'.':copy.repair;
    }
    else if(first&&e.pending>0){goal='recall';why=t('Tienes repasos pendientes. Empieza por los más antiguos.','Errepasoak dituzu egiteko. Hasi zaharrenetatik.');}
    else if(!bookExam && remaining>2 && allowed.includes('exam'))goal='exam';
    else if(first&&e.signal)goal=e.signal==='knowledge'?'learn':e.signal==='time'||e.canRepair===false||!e.errors?'mixed':'repair';
    else if(remaining<=5)goal=offset%2?'mixed':'recall';
    else goal=rotation[Math.floor(Date.UTC(day.getFullYear(),day.getMonth(),day.getDate())/86400000)%rotation.length];
    const duration=!explicit&&remaining===1?10:minutes;
    afterExam=goal==='exam';
    if(afterExam)bookExam=true;
    first=false;
    return {day,offset,minutes:duration,goal,reason:why||copy[goal],...(goal==='exam'?{examCount:minutes===150?100:50}:{})};
  });
}
