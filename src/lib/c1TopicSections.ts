import type { Question } from '../types';
export type TopicSection = {id:string;title:string;questions:Question[]};
type Range = {id:string;title:string;from:number;to:number};
const ce:Range[]=[
  {id:'ce-general',title:'Dignidad, nacionalidad e igualdad · arts. 10–14',from:10,to:14},
  {id:'ce-personal',title:'Vida, libertad, intimidad y circulación · arts. 15–19',from:15,to:19},
  {id:'ce-expression',title:'Expresión, reunión y asociación · arts. 20–22',from:20,to:22},
  {id:'ce-participation',title:'Participación, tutela y legalidad sancionadora · arts. 23–26',from:23,to:26},
  {id:'ce-social',title:'Educación, sindicatos, huelga y petición · arts. 27–29',from:27,to:29},
  {id:'ce-duties',title:'Derechos y deberes de la ciudadanía · arts. 30–38',from:30,to:38},
  {id:'ce-principles',title:'Principios rectores · arts. 39–52',from:39,to:52},
  {id:'ce-guarantees',title:'Garantías y Defensor del Pueblo · arts. 53–54',from:53,to:54},
  {id:'ce-suspension',title:'Suspensión de derechos · art. 55',from:55,to:55},
  {id:'ce-preliminary',title:'Principios constitucionales generales · arts. 1–9',from:1,to:9},
  {id:'ce-administration',title:'Actuación administrativa · arts. 103–106',from:103,to:106},
];
// Tema 2: clasificación editorial revisada por enunciado y referencia jurídica
// (67 preguntas aprobadas a 2026-12-01). Los IDs son los originales de
// preguntas; no se alteran respuestas, progreso ni claves del manual.
// El mapa de alcance GOLD 002 guía los límites y nombres de los apartados.
const territorial:Range[]=[
  {id:'ce-territory-general',title:'Unidad, autonomía y solidaridad · arts. 2, 137–139',from:2,to:2},
  {id:'ce-territory-local',title:'Organización territorial local · arts. 140–142',from:140,to:142},
  {id:'ce-territory-access',title:'Acceso a la autonomía · arts. 143–144, 146 y 151',from:143,to:144},
  {id:'ce-territory-statute',title:'Estatutos de autonomía y reforma · art. 147',from:147,to:147},
  {id:'ce-territory-autonomous',title:'Competencias autonómicas · art. 148',from:148,to:148},
  {id:'ce-territory-state',title:'Competencias estatales y distribución · art. 149',from:149,to:149},
  {id:'ce-territory-transfer',title:'Transferencia, delegación y armonización · art. 150',from:150,to:150},
  {id:'ce-territory-institutions',title:'Organización institucional autonómica · art. 152',from:152,to:152},
  {id:'ce-territory-control',title:'Relaciones y control autonómico · arts. 145, 153–155',from:153,to:155},
  {id:'ce-territory-finance',title:'Financiación autonómica · arts. 156–158',from:156,to:158},
];
const territorialReviewed:Record<string,string> = Object.fromEntries([
  ...[5769,5770,7405,7413,7414,7416,7418,7429,7432,8142,8247].map(id=>[String(id),'ce-territory-general'] as const),
  ...[5771,7417,8238,8241].map(id=>[String(id),'ce-territory-local'] as const),
  ...[5772,5773,5783,7420,7421,8143,8245].map(id=>[String(id),'ce-territory-access'] as const),
  ...[5775,5788,7406,7407,7409,7412,7415,7431,8239,8240].map(id=>[String(id),'ce-territory-statute'] as const),
  ...[8235,8244].map(id=>[String(id),'ce-territory-autonomous'] as const),
  ...[5777,5784,7410,7419,8146,8147,8236,8243,8246].map(id=>[String(id),'ce-territory-state'] as const),
  ...[5778,5779,5780].map(id=>[String(id),'ce-territory-transfer'] as const),
  ...[5776,8144,8234,8237,8242,8248].map(id=>[String(id),'ce-territory-institutions'] as const),
  ...[5774,5781,5785,5786,5787,7411,7422,7423,7424,8145].map(id=>[String(id),'ce-territory-control'] as const),
  ...[5782,7425,7426,7427,7428].map(id=>[String(id),'ce-territory-finance'] as const),
]);
function territorialSection(q:Question,ref:string):Range|undefined{
  const reviewed=territorialReviewed[q.id];
  if(reviewed)return territorial.find(r=>r.id===reviewed);
  // New questions with an unambiguous single-law reference can be classified;
  // genuinely mixed references remain available in the residual group.
  const range=articleRange(ref.replace(/;\s*R\d+\s*$/i,'').replace(/,\s*(?=arts?\.?)/i,' '),cePrefix,true);
  if(!range)return undefined;
  const [from,to]=range;
  if(from>=137&&to<=139)return territorial[0];
  if(from===146&&to===146||from===151&&to===151)return territorial[2];
  if(from===145&&to===145)return territorial[8];
  return territorial.find(r=>from>=r.from&&to<=r.to);
}
const procedure:Range[]=[
  {id:'lpac-general',title:'Disposiciones generales · arts. 1–2',from:1,to:2},
  {id:'lpac-interested',title:'Personas interesadas y representación · arts. 3–8',from:3,to:8},
  {id:'lpac-identification',title:'Identificación y firma · arts. 9–12',from:9,to:12},
  {id:'lpac-activity',title:'Actividad administrativa · arts. 13–20',from:13,to:20},
  {id:'lpac-silence',title:'Resolución y silencio administrativo · arts. 21–25',from:21,to:25},
  {id:'lpac-documents',title:'Documentos, copias y plazos · arts. 26–33',from:26,to:33},
  {id:'lpac-act',title:'Producción, motivación y forma · arts. 34–36',from:34,to:36},
  {id:'lpac-effect',title:'Eficacia y notificaciones · arts. 37–46',from:37,to:46},
  {id:'lpac-invalid',title:'Nulidad y anulabilidad · arts. 47–52',from:47,to:52},
  {id:'lpac-rights',title:'Derechos de las personas interesadas · art. 53',from:53,to:53},
  {id:'lpac-init',title:'Iniciación · arts. 54–69',from:54,to:69},
  {id:'lpac-order',title:'Ordenación · arts. 70–74',from:70,to:74},
  {id:'lpac-instruction',title:'Instrucción · arts. 75–83',from:75,to:83},
  {id:'lpac-end',title:'Finalización · arts. 84–95',from:84,to:95},
  {id:'lpac-simplified',title:'Tramitación simplificada · art. 96',from:96,to:96},
  {id:'lpac-enforcement',title:'Ejecución · arts. 97–105',from:97,to:105},
  {id:'lpac-review',title:'Revisión de oficio · arts. 106–111',from:106,to:111},
  {id:'lpac-appeal',title:'Recursos administrativos · arts. 112–126',from:112,to:126},
];
// Only a narrow, unambiguous reference is classified by article. Multi-law and
// cross-range references stay together in the explicit residual group.
function articleRange(ref:string,prefix:RegExp,allowBare:boolean):[number,number]|null{
  const hadPrefix=prefix.test(ref);
  if(!hadPrefix&&!allowBare)return null;
  const value=ref.replace(prefix,'').replace(/^\s*(?:arts?\.?|artículos?)\s*/i,'').trim();
  const match=value.match(/^(\d+)(?:\.\d+)*(?:\.[a-z])?(?:\s*[-–]\s*(\d+)(?:\.\d+)*)?$/i);
  if(!match)return null;
  const from=Number(match[1]),to=match[2]?Number(match[2]):from;
  // 48.1-3 means subdivisions of article 48, not articles 48 through 3.
  return to>=from?[from,to]:value.includes('.')?[from,from]:null;
}
const cePrefix=/^\s*(?:Constituci[oó]n(?:\s+Espa[nñ]ola)?|CE)\s*[:·]?\s*/i;
const lpacPrefix=/^\s*(?:Ley\s+39\/2015|LPAC(?:AP)?)\s*[:·,]?\s*/i;
export function groupC1TopicQuestions(topicNumber:number,questions:Question[]):TopicSection[]{
  const groups=new Map<string,TopicSection>();
  const seen=new Set<string>();
  for(const q of questions){
    if(seen.has(q.id))continue;seen.add(q.id);
    const ref=q.studyLawReference?.trim()??'';
    const isProcedure=[30,31,32,33].includes(topicNumber);
    let group:{id:string;title:string}|undefined;
    if(topicNumber===2){
      group=territorialSection(q,ref);
    }else if(topicNumber===1||isProcedure){
      const range=articleRange(ref,topicNumber===1?cePrefix:lpacPrefix,topicNumber===1);
      const catalog=topicNumber===1?ce:procedure;
      group=range?catalog.find(r=>range[0]>=r.from&&range[1]<=r.to):undefined;
    }else{
      const key=q.studySectionKey?.trim();
      if(key&&/^\d+(?:\.\d+)*$/.test(key)){
        const major=key.split('.')[0];group={id:'editorial:'+major,title:'Bloque editorial '+major+' (referencia de origen)'};
      }
    }
    if(!group)group={id:'unclassified',title:'Preguntas transversales o pendientes de clasificación'};
    const existing=groups.get(group.id)??{id:group.id,title:group.title,questions:[]};
    existing.questions.push(q);groups.set(group.id,existing);
  }
  const order=[...ce,...territorial,...procedure].map(r=>r.id);
  return [...groups.values()].sort((a,b)=>a.id==='unclassified'?1:b.id==='unclassified'?-1:(order.indexOf(a.id)-order.indexOf(b.id)||a.title.localeCompare(b.title,'es',{numeric:true})));
}

// Reader-facing taxonomy. Published manual headings/anchors captured from the
// current manual versions; exact source anchors only. Numeric legacy keys are
// interpreted only for topics whose editorial indexing has been checked.
type StudySection = TopicSection & {manualAnchor?:string;manualVersion?:string};
type ManualCatalog = {v:string;g:Record<string,[string,string]>;a:Record<string,string>};
const manuals:Record<number,ManualCatalog> = {"1":{"v":"1.5","g":{"E01":["Derechos y libertades fundamentales y sus garantías","T01-E01-R001"],"E02":["Deberes de la ciudadanía","T01-E02-R017"],"E03":["Principios constitucionales de la actuación administrativa","T01-E03-R022"]},"a":{"T01-E01-R001":"E01","T01-E01-R002":"E01","T01-E01-R003":"E01","T01-E01-R004":"E01","T01-E01-R005":"E01","T01-E01-R006":"E01","T01-E01-R007":"E01","T01-E01-R008":"E01","T01-E01-R009":"E01","T01-E01-R010":"E01","T01-E01-R011":"E01","T01-E01-R012":"E01","T01-E01-R013":"E01","T01-E01-R014":"E01","T01-E01-R015":"E01","T01-E01-R016":"E01","T01-E02-R017":"E02","T01-E02-R018":"E02","T01-E02-R019":"E02","T01-E02-R020":"E02","T01-E02-R021":"E02","T01-E03-R022":"E03","T01-E03-R023":"E03","T01-E03-R024":"E03","T01-E03-R025":"E03","T01-E03-R026":"E03","T01-E03-R027":"E03"}},"2":{"v":"1.5","g":{"E01":["La organización territorial del Estado: aspectos generales","T02-E01-R001"],"E02":["Las comunidades autónomas: organización","T02-E02-R005"],"E03":["Las comunidades autónomas: competencias","T02-E03-R011"],"E04":["Los estatutos de autonomía","T02-E04-R016"]},"a":{"T02-E01-R001":"E01","T02-E01-R002":"E01","T02-E01-R003":"E01","T02-E01-R004":"E01","T02-E02-R005":"E02","T02-E02-R006":"E02","T02-E02-R007":"E02","T02-E02-R008":"E02","T02-E02-R009":"E02","T02-E02-R010":"E02","T02-E03-R011":"E03","T02-E03-R012":"E03","T02-E03-R013":"E03","T02-E03-R014":"E03","T02-E03-R015":"E03","T02-E04-R016":"E04","T02-E04-R017":"E04","T02-E04-R018":"E04"}},"3":{"v":"1.6","g":{"E01":["El Derecho de la Unión Europea","T03-E01-R001"],"E02":["Las instituciones: panorama y Consejo Europeo","T03-E02-R003"],"E03":["El Consejo de la Unión Europea","T03-E03-R005"],"E04":["La Comisión Europea","T03-E04-R007"],"E05":["El Parlamento Europeo","T03-E05-R009"],"E06":["El Tribunal de Justicia de la Unión Europea","T03-E06-R010"],"E07":["Los actos jurídicos: el reglamento y los demás actos","T03-E07-R011"],"E08":["La directiva","T03-E08-R016"]},"a":{"T03-E01-R001":"E01","T03-E01-R002":"E01","T03-E02-R003":"E02","T03-E02-R004":"E02","T03-E03-R005":"E03","T03-E03-R006":"E03","T03-E04-R007":"E04","T03-E04-R008":"E04","T03-E05-R009":"E05","T03-E06-R010":"E06","T03-E07-R011":"E07","T03-E07-R012":"E07","T03-E07-R013":"E07","T03-E07-R014":"E07","T03-E07-R015":"E07","T03-E08-R016":"E08"}},"4":{"v":"1.5","g":{"E01":["Organización política y administrativa","T04-E01-R001"],"E02":["Principios generales","T04-E02-R008"],"E03":["Distribución de competencias entre el Estado y la CAE","T04-E03-R010"],"E04":["El Parlamento Vasco","T04-E04-R014"],"E05":["El Gobierno Vasco","T04-E05-R017"],"E06":["El Lehendakari","T04-E06-R021"]},"a":{"T04-E01-R001":"E01","T04-E01-R002":"E01","T04-E01-R003":"E01","T04-E01-R004":"E01","T04-E01-R005":"E01","T04-E01-R006":"E01","T04-E01-R007":"E01","T04-E02-R008":"E02","T04-E02-R009":"E02","T04-E03-R010":"E03","T04-E03-R011":"E03","T04-E03-R012":"E03","T04-E03-R013":"E03","T04-E04-R014":"E04","T04-E04-R015":"E04","T04-E04-R016":"E04","T04-E05-R017":"E05","T04-E05-R018":"E05","T04-E05-R019":"E05","T04-E05-R020":"E05","T04-E06-R021":"E06","T04-E06-R022":"E06","T04-E06-R023":"E06"}},"5":{"v":"1.6","g":{"E01":["Instituciones comunes y Territorios Históricos","T05-E01-R001"],"E02":["El Concierto Económico","T05-E02-R008"],"E03":["Competencias de las instituciones locales","T05-E03-R016"]},"a":{"T05-E01-R001":"E01","T05-E01-R002":"E01","T05-E01-R003":"E01","T05-E01-R004":"E01","T05-E01-R005":"E01","T05-E01-R006":"E01","T05-E01-R007":"E01","T05-E02-R008":"E02","T05-E02-R009":"E02","T05-E02-R010":"E02","T05-E02-R011":"E02","T05-E02-R012":"E02","T05-E02-R013":"E02","T05-E02-R014":"E02","T05-E02-R015":"E02","T05-E03-R016":"E03","T05-E03-R017":"E03","T05-E03-R018":"E03","T05-E03-R019":"E03","T05-E03-R020":"E03","T05-E03-R021":"E03","T05-E03-R022":"E03"}},"6":{"v":"1.5","g":{"E01":["Objeto y ámbito","T06-E01-R001"],"E02":["Principios generales","T06-E02-R003"],"E03":["Competencias y funciones","T06-E03-R007"],"E04":["Organismos de igualdad y unidades para la igualdad","T06-E04-R009"],"E05":["Integración de la perspectiva de género","T06-E05-R015"],"E06":["Igualdad en la normativa y en la actividad administrativa","T06-E06-R019"]},"a":{"T06-E01-R001":"E01","T06-E01-R002":"E01","T06-E02-R003":"E02","T06-E02-R004":"E02","T06-E02-R005":"E02","T06-E02-R006":"E02","T06-E03-R007":"E03","T06-E03-R008":"E03","T06-E04-R009":"E04","T06-E04-R010":"E04","T06-E04-R011":"E04","T06-E04-R012":"E04","T06-E04-R013":"E04","T06-E04-R014":"E04","T06-E05-R015":"E05","T06-E05-R016":"E05","T06-E05-R017":"E05","T06-E05-R018":"E05","T06-E06-R019":"E06","T06-E06-R020":"E06","T06-E06-R021":"E06","T06-E06-R022":"E06","T06-E06-R023":"E06","T06-E06-R024":"E06","T06-E06-R025":"E06"}},"7":{"v":"1.5","g":{"E01":["Administración electrónica","T07-E01-R001"],"E02":["El acceso electrónico de la ciudadanía","T07-E02-R005"],"E03":["Sede electrónica y portal de internet","T07-E03-R013"],"E04":["Sistemas de identificación y firma electrónica","T07-E04-R017"],"E05":["El archivo electrónico","T07-E05-R023"],"E06":["El expediente administrativo","T07-E06-R026"]},"a":{"T07-E01-R001":"E01","T07-E01-R002":"E01","T07-E01-R003":"E01","T07-E01-R004":"E01","T07-E02-R005":"E02","T07-E02-R006":"E02","T07-E02-R007":"E02","T07-E02-R008":"E02","T07-E02-R009":"E02","T07-E02-R010":"E02","T07-E02-R011":"E02","T07-E02-R012":"E02","T07-E03-R013":"E03","T07-E03-R014":"E03","T07-E03-R015":"E03","T07-E03-R016":"E03","T07-E04-R017":"E04","T07-E04-R018":"E04","T07-E04-R019":"E04","T07-E04-R020":"E04","T07-E04-R021":"E04","T07-E04-R022":"E04","T07-E05-R023":"E05","T07-E05-R024":"E05","T07-E05-R025":"E05","T07-E06-R026":"E06","T07-E06-R027":"E06","T07-E06-R028":"E06","T07-E06-R029":"E06"}},"8":{"v":"1.5","g":{"E01":["Normalización del uso del euskera en la Administración","T08-E01-R001"],"E02":["Principios generales y derechos lingüísticos","T08-E02-R004"],"E03":["El perfil lingüístico","T08-E03-R009"],"E04":["La preceptividad de los perfiles lingüísticos","T08-E04-R016"],"E05":["Los planes de normalización lingüística","T08-E05-R021"]},"a":{"T08-E01-R001":"E01","T08-E01-R002":"E01","T08-E02-R004":"E02","T08-E02-R005":"E02","T08-E02-R006":"E02","T08-E02-R007":"E02","T08-E02-R008":"E02","T08-E03-R009":"E03","T08-E03-R010":"E03","T08-E03-R011":"E03","T08-E03-R012":"E03","T08-E03-R013":"E03","T08-E03-R014":"E03","T08-E03-R015":"E03","T08-E04-R016":"E04","T08-E04-R017":"E04","T08-E04-R018":"E04","T08-E04-R019":"E04","T08-E04-R020":"E04","T08-E05-R021":"E05","T08-E05-R022":"E05","T08-E05-R023":"E05","T08-E05-R024":"E05","T08-E05-R025":"E05","T08-E01-R003":"E01"}},"9":{"v":"1.5","g":{"E01":["Clases de personal empleado público","T09-E01-R001"],"E02":["Derechos del personal","T09-E02-R009"],"E03":["Principios del código ético y de conducta","T09-E03-R017"],"E04":["Régimen disciplinario","T09-E04-R021"]},"a":{"T09-E01-R001":"E01","T09-E01-R002":"E01","T09-E01-R003":"E01","T09-E01-R004":"E01","T09-E01-R005":"E01","T09-E01-R006":"E01","T09-E01-R007":"E01","T09-E01-R008":"E01","T09-E02-R009":"E02","T09-E02-R010":"E02","T09-E02-R011":"E02","T09-E02-R012":"E02","T09-E02-R013":"E02","T09-E02-R014":"E02","T09-E02-R015":"E02","T09-E02-R016":"E02","T09-E03-R017":"E03","T09-E03-R018":"E03","T09-E03-R019":"E03","T09-E03-R020":"E03","T09-E04-R021":"E04","T09-E04-R022":"E04","T09-E04-R023":"E04","T09-E04-R024":"E04","T09-E04-R025":"E04","T09-E04-R026":"E04","T09-E04-R027":"E04","T09-E04-R028":"E04","T09-E04-R029":"E04"}},"10":{"v":"1.5","g":{"E01":["Conceptos","T10-E01-R001"],"E02":["Principios","T10-E02-R005"],"E03":["Bases de legitimación","T10-E03-R009"],"E04":["Derechos de las personas","T10-E04-R015"],"E05":["Categorías especiales de datos","T10-E05-R026"]},"a":{"T10-E01-R001":"E01","T10-E01-R002":"E01","T10-E01-R003":"E01","T10-E01-R004":"E01","T10-E02-R005":"E02","T10-E02-R006":"E02","T10-E02-R007":"E02","T10-E02-R008":"E02","T10-E03-R009":"E03","T10-E03-R010":"E03","T10-E03-R011":"E03","T10-E03-R012":"E03","T10-E03-R013":"E03","T10-E03-R014":"E03","T10-E04-R015":"E04","T10-E04-R016":"E04","T10-E04-R017":"E04","T10-E04-R018":"E04","T10-E04-R019":"E04","T10-E04-R020":"E04","T10-E04-R021":"E04","T10-E04-R022":"E04","T10-E04-R023":"E04","T10-E04-R024":"E04","T10-E04-R025":"E04","T10-E05-R026":"E05","T10-E05-R027":"E05","T10-E05-R028":"E05"}},"11":{"v":"1.3","g":{"E01":["Objeto","T11-E01-R001"],"E02":["Derechos y obligaciones: el derecho de protección","T11-E02-R004"],"E03":["Principios de la actividad preventiva","T11-E03-R012"],"E04":["Plan de prevención","T11-E04-R014"],"E05":["Evaluación de riesgos","T11-E05-R016"],"E06":["Planificación de la actividad preventiva","T11-E06-R018"],"E07":["Formación del personal trabajador","T11-E07-R019"]},"a":{"T11-E01-R001":"E01","T11-E01-R002":"E01","T11-E01-R003":"E01","T11-E02-R004":"E02","T11-E02-R005":"E02","T11-E02-R006":"E02","T11-E02-R007":"E02","T11-E02-R008":"E02","T11-E02-R009":"E02","T11-E02-R010":"E02","T11-E02-R011":"E02","T11-E03-R012":"E03","T11-E03-R013":"E03","T11-E04-R014":"E04","T11-E04-R015":"E04","T11-E05-R016":"E05","T11-E05-R017":"E05","T11-E06-R018":"E06","T11-E07-R019":"E07","T11-E07-R020":"E07"}},"12":{"v":"1.4","g":{"T12-E01-R001":["Objeto, relación con la LPRL y exclusiones","T12-E01-R001"],"T12-E01-R002":["Definiciones: pantalla, puesto y trabajador","T12-E01-R002"],"T12-E01-R003":["Cómo se decide si alguien es «trabajador» del RD (apoyo)","T12-E01-R003"],"T12-E01-R004":["Obligaciones generales y evaluación de riesgos","T12-E01-R004"],"T12-E01-R005":["Medidas: alternancia, pausas y convenio","T12-E01-R005"],"T12-E01-R006":["Vigilancia de la salud y reconocimiento oftalmológico","T12-E01-R006"],"T12-E01-R007":["Dispositivos correctores especiales","T12-E01-R007"],"T12-E01-R008":["Información, formación y consulta","T12-E01-R008"],"T12-E01-R009":["Anexo: observación preliminar, equipo y pantalla","T12-E01-R009"],"T12-E01-R010":["Anexo: teclado, mesa, asiento y reposapiés","T12-E01-R010"],"T12-E01-R011":["Anexo: espacio, iluminación y reflejos","T12-E01-R011"],"T12-E01-R012":["Anexo: ruido, calor, emisiones y humedad","T12-E01-R012"],"T12-E01-R013":["Anexo: interconexión ordenador/persona y control del trabajo","T12-E01-R013"],"T12-E01-R014":["Lo que va a otros temas","T12-E01-R014"]},"a":{"T12-E01-R001":"T12-E01-R001","T12-E01-R002":"T12-E01-R002","T12-E01-R003":"T12-E01-R003","T12-E01-R004":"T12-E01-R004","T12-E01-R005":"T12-E01-R005","T12-E01-R006":"T12-E01-R006","T12-E01-R007":"T12-E01-R007","T12-E01-R008":"T12-E01-R008","T12-E01-R009":"T12-E01-R009","T12-E01-R010":"T12-E01-R010","T12-E01-R011":"T12-E01-R011","T12-E01-R012":"T12-E01-R012","T12-E01-R013":"T12-E01-R013","T12-E01-R014":"T12-E01-R014"}},"13":{"v":"1.6","g":{"T13-E01-R001":["Actuación inicial: seguridad, respuesta y 112","T13-E01-R001"],"T13-E01-R002":["Cadena de supervivencia y reconocimiento de la parada","T13-E01-R002"],"T13-E01-R003":["Compresiones torácicas en el adulto","T13-E01-R003"],"T13-E01-R004":["El desfibrilador externo automático (DEA)","T13-E01-R004"],"T13-E01-R005":["Posición lateral de seguridad (PLS)","T13-E01-R005"],"T13-E01-R006":["Atragantamiento en el adulto","T13-E01-R006"],"T13-E01-R007":["Soporte vital básico pediátrico: lo que cambia","T13-E01-R007"],"T13-E01-R008":["Atragantamiento en lactantes y niños","T13-E01-R008"],"T13-E01-R009":["Infarto, ictus y convulsiones: reconocer y avisar","T13-E01-R009"],"T13-E01-R010":["Lesiones habituales: heridas, sangrado nasal, quemaduras, esguinces y fracturas","T13-E01-R010"],"T13-E01-R011":["Situaciones con peligro para quien auxilia","T13-E01-R011"],"T13-E01-R012":["Alergia, hipoglucemia, frío y calor","T13-E01-R012"],"T13-E01-R013":["Ojo, picaduras, mordeduras e intoxicaciones (apoyo)","T13-E01-R013"],"T13-E01-R014":["Comparar ediciones: cifras del cartel y del manual (apoyo)","T13-E01-R014"],"T13-E01-R015":["Lo que va a otro tema","T13-E01-R015"]},"a":{"T13-E01-R001":"T13-E01-R001","T13-E01-R002":"T13-E01-R002","T13-E01-R003":"T13-E01-R003","T13-E01-R004":"T13-E01-R004","T13-E01-R005":"T13-E01-R005","T13-E01-R006":"T13-E01-R006","T13-E01-R007":"T13-E01-R007","T13-E01-R008":"T13-E01-R008","T13-E01-R009":"T13-E01-R009","T13-E01-R010":"T13-E01-R010","T13-E01-R011":"T13-E01-R011","T13-E01-R012":"T13-E01-R012","T13-E01-R013":"T13-E01-R013","T13-E01-R014":"T13-E01-R014","T13-E01-R015":"T13-E01-R015"}},"14":{"v":"1.5","g":{"E01":["Gobierno abierto: concepto","T14-E01-R001"],"E02":["Principios informadores","T14-E02-R003"],"E03":["Acceso a la información pública","T14-E03-R007"],"E04":["Buen gobierno","T14-E04-R021"]},"a":{"T14-E01-R001":"E01","T14-E01-R002":"E01","T14-E02-R003":"E02","T14-E02-R004":"E02","T14-E02-R005":"E02","T14-E02-R006":"E02","T14-E03-R007":"E03","T14-E03-R008":"E03","T14-E03-R009":"E03","T14-E03-R010":"E03","T14-E03-R011":"E03","T14-E03-R012":"E03","T14-E03-R013":"E03","T14-E03-R014":"E03","T14-E03-R015":"E03","T14-E03-R016":"E03","T14-E03-R017":"E03","T14-E03-R018":"E03","T14-E03-R019":"E03","T14-E03-R020":"E03","T14-E04-R021":"E04","T14-E04-R022":"E04","T14-E04-R023":"E04","T14-E04-R024":"E04"}},"15":{"v":"1.4","g":{"E01":["Presupuesto de gastos","T15-E01-R001"],"E02":["Aplicación presupuestaria","T15-E02-R002"],"E03":["Vinculación","T15-E03-R003"],"E04":["Referencia de intervención","T15-E04-R005"],"E05":["Créditos de compromiso","T15-E05-R006"],"E06":["Pagos a justificar","T15-E06-R008"],"E07":["Autorización del gasto","T15-E07-R009"],"E08":["Disposición del gasto","T15-E08-R011"],"E09":["Contracción de la obligación","T15-E09-R013"],"E10":["Disposición del pago: la ordenación del pago","T15-E10-R014"],"E11":["Residuos de gastos","T15-E11-R015"],"E12":["Fondos anticipados","T15-E12-R017"]},"a":{"T15-E01-R001":"E01","T15-E02-R002":"E02","T15-E03-R003":"E03","T15-E03-R004":"E03","T15-E04-R005":"E04","T15-E05-R006":"E05","T15-E05-R007":"E05","T15-E06-R008":"E06","T15-E07-R009":"E07","T15-E07-R010":"E07","T15-E08-R011":"E08","T15-E08-R012":"E08","T15-E09-R013":"E09","T15-E10-R014":"E10","T15-E11-R015":"E11","T15-E11-R016":"E11","T15-E12-R017":"E12","T15-E12-R018":"E12","T15-E12-R019":"E12"}},"16":{"v":"1.4","g":{"E01":["El presupuesto de ingresos","T16-E01-R001"],"E02":["Tipos de ingresos","T16-E02-R002"],"E03":["Derechos reconocidos","T16-E03-R005"],"E04":["Ingresos","T16-E04-R006"],"E05":["Devolución de ingresos indebidos","T16-E05-R007"],"E06":["Derechos reconocidos pendientes de cobro","T16-E06-R010"],"E07":["Documentos contables de ingresos","T16-E07-R012"]},"a":{"T16-E01-R001":"E01","T16-E02-R002":"E02","T16-E02-R003":"E02","T16-E02-R004":"E02","T16-E03-R005":"E03","T16-E04-R006":"E04","T16-E05-R007":"E05","T16-E05-R008":"E05","T16-E05-R009":"E05","T16-E06-R010":"E06","T16-E06-R011":"E06","T16-E07-R012":"E07","T16-E07-R013":"E07","T16-E07-R014":"E07","T16-E07-R015":"E07"}},"17":{"v":"1.5","g":{"E01":["Estructura y organización del empleo","T17-E01-R001"],"E02":["La relación de puestos de trabajo","T17-E02-R007"],"E03":["Clasificación del personal funcionario en cuerpos y escalas","T17-E03-R013"]},"a":{"T17-E01-R001":"E01","T17-E01-R002":"E01","T17-E01-R003":"E01","T17-E01-R004":"E01","T17-E01-R005":"E01","T17-E01-R006":"E01","T17-E02-R007":"E02","T17-E02-R008":"E02","T17-E02-R009":"E02","T17-E02-R010":"E02","T17-E02-R011":"E02","T17-E02-R012":"E02","T17-E03-R013":"E03","T17-E03-R014":"E03","T17-E03-R015":"E03","T17-E03-R016":"E03"}},"18":{"v":"1.4","g":{"E01":["Acceso al empleo público","T18-E01-R001"],"E02":["Provisión de puestos de trabajo","T18-E02-R012"],"E03":["Situaciones administrativas","T18-E03-R020"]},"a":{"T18-E01-R001":"E01","T18-E01-R002":"E01","T18-E01-R003":"E01","T18-E01-R004":"E01","T18-E01-R005":"E01","T18-E01-R006":"E01","T18-E01-R007":"E01","T18-E01-R008":"E01","T18-E01-R009":"E01","T18-E01-R010":"E01","T18-E01-R011":"E01","T18-E02-R012":"E02","T18-E02-R013":"E02","T18-E02-R014":"E02","T18-E02-R015":"E02","T18-E02-R016":"E02","T18-E02-R017":"E02","T18-E02-R018":"E02","T18-E02-R019":"E02","T18-E03-R020":"E03","T18-E03-R021":"E03","T18-E03-R022":"E03","T18-E03-R023":"E03","T18-E03-R024":"E03","T18-E03-R025":"E03","T18-E03-R026":"E03","T18-E03-R027":"E03"}},"19":{"v":"1.4","g":{"E01":["Gestión de la documentación en los archivos de oficina","T19-E01-R001"],"E02":["Conceptos básicos","T19-E02-R012"],"E03":["Documentación electrónica","T19-E03-R016"],"E04":["El sistema de archivo de la Administración pública de la CAE","T19-E04-R025"]},"a":{"T19-E01-R001":"E01","T19-E01-R002":"E01","T19-E01-R003":"E01","T19-E01-R004":"E01","T19-E01-R005":"E01","T19-E01-R006":"E01","T19-E01-R007":"E01","T19-E01-R008":"E01","T19-E01-R009":"E01","T19-E01-R010":"E01","T19-E01-R011":"E01","T19-E02-R012":"E02","T19-E02-R013":"E02","T19-E02-R014":"E02","T19-E02-R015":"E02","T19-E03-R016":"E03","T19-E03-R017":"E03","T19-E03-R018":"E03","T19-E03-R019":"E03","T19-E03-R020":"E03","T19-E03-R021":"E03","T19-E03-R022":"E03","T19-E03-R023":"E03","T19-E03-R024":"E03","T19-E04-R025":"E04","T19-E04-R026":"E04","T19-E04-R027":"E04","T19-E04-R028":"E04","T19-E04-R029":"E04","T19-E04-R030":"E04","T19-E04-R031":"E04"}},"20":{"v":"1.4","g":{"E01":["Organización y funcionamiento del Registro Electrónico General en la CAE","T20-E01-R001"],"E02":["Entrada y salida de documentos","T20-E02-R008"],"E03":["El sistema de intercambio registral","T20-E03-R023"],"E04":["Sistemas de interoperabilidad","T20-E04-R028"]},"a":{"T20-E01-R001":"E01","T20-E01-R002":"E01","T20-E01-R003":"E01","T20-E01-R004":"E01","T20-E01-R005":"E01","T20-E01-R006":"E01","T20-E01-R007":"E01","T20-E02-R008":"E02","T20-E02-R009":"E02","T20-E02-R010":"E02","T20-E02-R011":"E02","T20-E02-R012":"E02","T20-E02-R013":"E02","T20-E02-R014":"E02","T20-E02-R015":"E02","T20-E02-R016":"E02","T20-E02-R017":"E02","T20-E02-R018":"E02","T20-E02-R019":"E02","T20-E02-R020":"E02","T20-E02-R021":"E02","T20-E02-R022":"E02","T20-E03-R023":"E03","T20-E03-R024":"E03","T20-E03-R025":"E03","T20-E03-R026":"E03","T20-E03-R027":"E03","T20-E04-R028":"E04","T20-E04-R029":"E04","T20-E04-R030":"E04","T20-E04-R031":"E04","T20-E04-R032":"E04","T20-E04-R033":"E04","T20-E04-R034":"E04"}},"21":{"v":"1.5","g":{"E01":["El documento administrativo","T21-E01-R001"],"E02":["El expediente: forma, contenido y formación","T21-E02-R006"],"E03":["Acceso y consulta del expediente: modos","T21-E03-R014"],"E04":["Personas habilitadas","T21-E04-R020"],"E05":["Negación del acceso al expediente","T21-E05-R024"],"E06":["Expedición de copias","T21-E06-R029"],"E07":["Certificaciones de documentos","T21-E07-R036"]},"a":{"T21-E01-R001":"E01","T21-E01-R002":"E01","T21-E01-R003":"E01","T21-E01-R004":"E01","T21-E01-R005":"E01","T21-E02-R006":"E02","T21-E02-R007":"E02","T21-E02-R008":"E02","T21-E02-R009":"E02","T21-E02-R010":"E02","T21-E02-R011":"E02","T21-E02-R012":"E02","T21-E02-R013":"E02","T21-E03-R014":"E03","T21-E03-R015":"E03","T21-E03-R016":"E03","T21-E03-R017":"E03","T21-E03-R018":"E03","T21-E03-R019":"E03","T21-E04-R020":"E04","T21-E04-R021":"E04","T21-E04-R022":"E04","T21-E04-R023":"E04","T21-E05-R024":"E05","T21-E05-R025":"E05","T21-E05-R026":"E05","T21-E05-R027":"E05","T21-E05-R028":"E05","T21-E06-R029":"E06","T21-E06-R030":"E06","T21-E06-R031":"E06","T21-E06-R032":"E06","T21-E06-R033":"E06","T21-E06-R034":"E06","T21-E06-R035":"E06","T21-E07-R036":"E07","T21-E07-R037":"E07","T21-E07-R038":"E07","T21-E07-R039":"E07"}},"22":{"v":"1.5","g":{"E01":["Legalizaciones de firmas","T22-E01-R001"],"E02":["La validación en la administración electrónica","T22-E02-R009"],"E03":["La identificación electrónica","T22-E03-R015"],"E04":["La firma electrónica","T22-E04-R022"],"E05":["El certificado electrónico","T22-E05-R030"]},"a":{"T22-E01-R001":"E01","T22-E01-R002":"E01","T22-E01-R003":"E01","T22-E01-R004":"E01","T22-E01-R005":"E01","T22-E01-R006":"E01","T22-E01-R007":"E01","T22-E01-R008":"E01","T22-E02-R009":"E02","T22-E02-R010":"E02","T22-E02-R011":"E02","T22-E02-R012":"E02","T22-E02-R013":"E02","T22-E02-R014":"E02","T22-E03-R015":"E03","T22-E03-R016":"E03","T22-E03-R017":"E03","T22-E03-R018":"E03","T22-E03-R019":"E03","T22-E03-R020":"E03","T22-E03-R021":"E03","T22-E04-R022":"E04","T22-E04-R023":"E04","T22-E04-R024":"E04","T22-E04-R025":"E04","T22-E04-R026":"E04","T22-E04-R027":"E04","T22-E04-R028":"E04","T22-E04-R029":"E04","T22-E05-R030":"E05","T22-E05-R031":"E05","T22-E05-R032":"E05","T22-E05-R033":"E05","T22-E05-R034":"E05","T22-E05-R035":"E05","T22-E05-R036":"E05"}},"23":{"v":"1.5","g":{"E01":["Derechos de la ciudadanía en sus relaciones con las administraciones","T23-E01-R001"],"E02":["Derecho de acceso a archivos y registros públicos","T23-E02-R020"]},"a":{"T23-E01-R001":"E01","T23-E01-R002":"E01","T23-E01-R003":"E01","T23-E01-R008":"E01","T23-E01-R010":"E01","T23-E01-R011":"E01","T23-E01-R012":"E01","T23-E01-R017":"E01","T23-E01-R016":"E01","T23-E01-R019":"E01","T23-E02-R020":"E02","T23-E02-R021":"E02","T23-E02-R022":"E02","T23-E02-R023":"E02","T23-E02-R024":"E02","T23-E02-R025":"E02","T23-E02-R026":"E02","T23-E02-R027":"E02","T23-E02-R028":"E02","T23-E02-R030":"E02","T23-E02-R032":"E02","T23-E02-R034":"E02","T23-E02-R035":"E02","T23-E02-R036":"E02","T23-E02-R037":"E02","T23-E02-R038":"E02","T23-E02-R039":"E02","T23-E02-R040":"E02","T23-E01-R004":"E01","T23-E01-R005":"E01","T23-E01-R006":"E01","T23-E01-R007":"E01","T23-E01-R009":"E01","T23-E01-R013":"E01","T23-E01-R014":"E01","T23-E01-R015":"E01","T23-E01-R018":"E01","T23-E02-R029":"E02","T23-E02-R031":"E02","T23-E02-R033":"E02"}},"24":{"v":"1.5","g":{"E01":["La ciudadanía como destinataria de los servicios y prestaciones públicas","T24-E01-R001"],"E02":["La información y atención al público","T24-E02-R008"],"E03":["Atención ante quejas y reclamaciones","T24-E03-R020"],"E04":["Personas con discapacidad","T24-E04-R030"],"E05":["Atención intercultural en la administración vasca","T24-E05-R036"]},"a":{"T24-E01-R001":"E01","T24-E01-R002":"E01","T24-E01-R003":"E01","T24-E01-R004":"E01","T24-E01-R005":"E01","T24-E01-R006":"E01","T24-E01-R007":"E01","T24-E02-R008":"E02","T24-E02-R009":"E02","T24-E02-R010":"E02","T24-E02-R011":"E02","T24-E02-R012":"E02","T24-E02-R013":"E02","T24-E02-R014":"E02","T24-E02-R015":"E02","T24-E02-R016":"E02","T24-E02-R017":"E02","T24-E02-R018":"E02","T24-E02-R019":"E02","T24-E03-R020":"E03","T24-E03-R021":"E03","T24-E03-R022":"E03","T24-E03-R023":"E03","T24-E03-R024":"E03","T24-E03-R025":"E03","T24-E03-R026":"E03","T24-E03-R027":"E03","T24-E03-R028":"E03","T24-E03-R029":"E03","T24-E04-R030":"E04","T24-E04-R031":"E04","T24-E04-R032":"E04","T24-E04-R033":"E04","T24-E04-R034":"E04","T24-E04-R035":"E04","T24-E05-R036":"E05","T24-E05-R037":"E05","T24-E05-R038":"E05","T24-E05-R039":"E05","T24-E05-R040":"E05"}},"25":{"v":"1.5","g":{"E01":["La comunicación en la Administración","T25-E01-R001"],"E02":["Uso correcto del lenguaje administrativo","T25-E02-R005"],"E03":["La comunicación escrita","T25-E03-R010"],"E04":["Lenguaje administrativo no sexista","T25-E04-R015"],"E05":["Contenido y presentación de los documentos escritos","T25-E05-R021"],"E06":["La correspondencia","T25-E06-R026"],"E07":["Las comunicaciones","T25-E07-R029"],"E08":["Las autorizaciones","T25-E08-R031"],"E09":["Las notificaciones","T25-E09-R033"],"E10":["Las instancias","T25-E10-R036"],"E11":["Las certificaciones","T25-E11-R039"],"E12":["Las compulsas","T25-E12-R041"]},"a":{"T25-E01-R001":"E01","T25-E01-R002":"E01","T25-E01-R003":"E01","T25-E01-R004":"E01","T25-E02-R005":"E02","T25-E02-R006":"E02","T25-E02-R007":"E02","T25-E02-R008":"E02","T25-E02-R009":"E02","T25-E03-R010":"E03","T25-E03-R011":"E03","T25-E03-R012":"E03","T25-E03-R013":"E03","T25-E03-R014":"E03","T25-E04-R015":"E04","T25-E04-R016":"E04","T25-E04-R017":"E04","T25-E04-R018":"E04","T25-E04-R019":"E04","T25-E04-R020":"E04","T25-E05-R021":"E05","T25-E05-R022":"E05","T25-E05-R023":"E05","T25-E05-R024":"E05","T25-E05-R025":"E05","T25-E06-R026":"E06","T25-E06-R027":"E06","T25-E06-R028":"E06","T25-E07-R029":"E07","T25-E07-R030":"E07","T25-E08-R031":"E08","T25-E08-R032":"E08","T25-E09-R033":"E09","T25-E09-R034":"E09","T25-E09-R035":"E09","T25-E10-R036":"E10","T25-E10-R037":"E10","T25-E10-R038":"E10","T25-E11-R039":"E11","T25-E11-R040":"E11","T25-E12-R041":"E12","T25-E12-R042":"E12","T25-E12-R043":"E12"}},"26":{"v":"1.5","g":{"E01":["La comunicación oral","T26-E01-R001"],"E02":["Comunicación y atención en persona","T26-E02-R007"],"E03":["Comunicación y atención por teléfono","T26-E03-R012"],"E04":["Avisos, información, peticiones y acompañamiento","T26-E04-R017"],"E05":["Desvío de llamadas","T26-E05-R022"],"E06":["Criterios generales","T26-E06-R028"],"E07":["La comunicación no verbal","T26-E07-R041"]},"a":{"T26-E01-R001":"E01","T26-E01-R002":"E01","T26-E01-R003":"E01","T26-E01-R004":"E01","T26-E01-R005":"E01","T26-E01-R006":"E01","T26-E02-R007":"E02","T26-E02-R008":"E02","T26-E02-R009":"E02","T26-E02-R010":"E02","T26-E02-R011":"E02","T26-E03-R012":"E03","T26-E03-R013":"E03","T26-E03-R014":"E03","T26-E03-R015":"E03","T26-E03-R016":"E03","T26-E04-R017":"E04","T26-E04-R018":"E04","T26-E04-R019":"E04","T26-E04-R020":"E04","T26-E04-R021":"E04","T26-E05-R022":"E05","T26-E05-R023":"E05","T26-E05-R024":"E05","T26-E05-R025":"E05","T26-E05-R026":"E05","T26-E05-R027":"E05","T26-E06-R028":"E06","T26-E06-R029":"E06","T26-E06-R030":"E06","T26-E06-R031":"E06","T26-E06-R032":"E06","T26-E06-R033":"E06","T26-E06-R034":"E06","T26-E06-R035":"E06","T26-E06-R036":"E06","T26-E06-R037":"E06","T26-E06-R038":"E06","T26-E06-R039":"E06","T26-E06-R040":"E06","T26-E07-R041":"E07","T26-E07-R042":"E07","T26-E07-R043":"E07","T26-E07-R044":"E07","T26-E07-R045":"E07","T26-E07-R046":"E07"}},"27":{"v":"1.3","g":{"E01":["Bibliotecas y centros de documentación: concepto","T27-E01-R001"],"E02":["Funciones: los procesos técnicos","T27-E02-R014"],"E03":["Servicios","T27-E03-R021"],"E04":["Sistemas y redes bibliotecarias","T27-E04-R031"]},"a":{"T27-E01-R001":"E01","T27-E01-R002":"E01","T27-E01-R003":"E01","T27-E01-R004":"E01","T27-E01-R005":"E01","T27-E01-R006":"E01","T27-E01-R007":"E01","T27-E01-R008":"E01","T27-E01-R009":"E01","T27-E01-R010":"E01","T27-E01-R011":"E01","T27-E01-R012":"E01","T27-E01-R013":"E01","T27-E02-R014":"E02","T27-E02-R015":"E02","T27-E02-R016":"E02","T27-E02-R017":"E02","T27-E02-R018":"E02","T27-E02-R019":"E02","T27-E02-R020":"E02","T27-E03-R021":"E03","T27-E03-R022":"E03","T27-E03-R023":"E03","T27-E03-R024":"E03","T27-E03-R025":"E03","T27-E03-R026":"E03","T27-E03-R027":"E03","T27-E03-R028":"E03","T27-E03-R029":"E03","T27-E03-R030":"E03","T27-E04-R031":"E04","T27-E04-R032":"E04","T27-E04-R033":"E04","T27-E04-R034":"E04","T27-E04-R035":"E04","T27-E04-R036":"E04","T27-E04-R037":"E04","T27-E04-R038":"E04","T27-E04-R039":"E04","T27-E04-R040":"E04","T27-E04-R041":"E04","T27-E04-R042":"E04","T27-E04-R043":"E04","T27-E04-R044":"E04","T27-E04-R045":"E04","T27-E04-R046":"E04","T27-E04-R047":"E04","T27-E04-R048":"E04","T27-E04-R049":"E04","T27-E04-R050":"E04"}},"28":{"v":"1.5","g":{"E01":["Fuentes del derecho administrativo","T28-E01-R001"],"E02":["La ley","T28-E02-R005"],"E03":["El reglamento","T28-E03-R022"],"E04":["Jerarquía normativa","T28-E04-R037"],"E05":["Principio de legalidad de la Administración pública","T28-E05-R042"]},"a":{"T28-E01-R001":"E01","T28-E01-R002":"E01","T28-E01-R003":"E01","T28-E01-R004":"E01","T28-E02-R005":"E02","T28-E02-R006":"E02","T28-E02-R007":"E02","T28-E02-R008":"E02","T28-E02-R009":"E02","T28-E02-R010":"E02","T28-E02-R011":"E02","T28-E02-R012":"E02","T28-E02-R014":"E02","T28-E02-R016":"E02","T28-E02-R017":"E02","T28-E02-R018":"E02","T28-E02-R020":"E02","T28-E02-R046":"E02","T28-E03-R022":"E03","T28-E03-R023":"E03","T28-E03-R025":"E03","T28-E03-R026":"E03","T28-E03-R027":"E03","T28-E03-R028":"E03","T28-E03-R030":"E03","T28-E03-R031":"E03","T28-E03-R032":"E03","T28-E03-R034":"E03","T28-E03-R035":"E03","T28-E03-R036":"E03","T28-E03-R048":"E03","T28-E04-R037":"E04","T28-E04-R038":"E04","T28-E04-R039":"E04","T28-E04-R049":"E04","T28-E04-R040":"E04","T28-E04-R041":"E04","T28-E05-R042":"E05","T28-E05-R043":"E05","T28-E05-R044":"E05","T28-E05-R045":"E05","T28-E02-R015":"E02","T28-E02-R013":"E02","T28-E02-R019":"E02","T28-E02-R021":"E02","T28-E03-R024":"E03","T28-E03-R029":"E03","T28-E03-R047":"E03","T28-E03-R033":"E03","T28-E04-R050":"E04"}},"29":{"v":"1.5","g":{"E01":["La organización administrativa","T29-E01-R001"],"E02":["Los órganos administrativos","T29-E02-R015"],"E03":["Órganos colegiados","T29-E03-R035"]},"a":{"T29-E01-R001":"E01","T29-E01-R002":"E01","T29-E01-R003":"E01","T29-E01-R005":"E01","T29-E01-R008":"E01","T29-E01-R004":"E01","T29-E01-R007":"E01","T29-E01-R012":"E01","T29-E01-R014":"E01","T29-E01-R009":"E01","T29-E02-R015":"E02","T29-E02-R016":"E02","T29-E02-R017":"E02","T29-E02-R018":"E02","T29-E02-R019":"E02","T29-E02-R020":"E02","T29-E02-R024":"E02","T29-E02-R022":"E02","T29-E02-R025":"E02","T29-E02-R033":"E02","T29-E02-R055":"E02","T29-E02-R056":"E02","T29-E02-R026":"E02","T29-E02-R027":"E02","T29-E02-R028":"E02","T29-E02-R057":"E02","T29-E02-R029":"E02","T29-E02-R030":"E02","T29-E03-R035":"E03","T29-E03-R038":"E03","T29-E03-R037":"E03","T29-E03-R039":"E03","T29-E03-R040":"E03","T29-E03-R042":"E03","T29-E03-R043":"E03","T29-E03-R045":"E03","T29-E03-R047":"E03","T29-E03-R050":"E03","T29-E03-R051":"E03","T29-E03-R052":"E03","T29-E03-R053":"E03","T29-E03-R054":"E03","T29-E01-R006":"E01","T29-E01-R010":"E01","T29-E01-R011":"E01","T29-E01-R013":"E01","T29-E02-R021":"E02","T29-E02-R023":"E02","T29-E02-R034":"E02","T29-E02-R032":"E02","T29-E02-R031":"E02","T29-E03-R036":"E03","T29-E03-R041":"E03","T29-E03-R044":"E03","T29-E03-R046":"E03","T29-E03-R049":"E03","T29-E03-R048":"E03"}},"30":{"v":"1.4","g":{"E01":["Concepto","T30-E01-R001"],"E04":["Motivación","T30-E04-R017"],"E05":["Forma","T30-E05-R023"],"E06":["Eficacia del acto administrativo","T30-E06-R027"],"E07":["Silencio administrativo","T30-E07-R047"],"E08":["Nulidad de pleno derecho","T30-E08-R060"],"E09":["Anulabilidad y límites de la invalidez","T30-E09-R068"],"E02":["Producción y contenido del acto","T30-E02-R008"]},"a":{"T30-E01-R001":"E01","T30-E01-R002":"E01","T30-E01-R003":"E01","T30-E01-R004":"E01","T30-E01-R005":"E01","T30-E02-R008":"E02","T30-E02-R012":"E02","T30-E02-R011":"E02","T30-E03-R013":"E02","T30-E03-R014":"E02","T30-E03-R015":"E02","T30-E03-R016":"E02","T30-E04-R017":"E04","T30-E05-R023":"E05","T30-E05-R024":"E05","T30-E05-R025":"E05","T30-E05-R026":"E05","T30-E06-R027":"E06","T30-E06-R028":"E06","T30-E06-R029":"E06","T30-E06-R031":"E06","T30-E06-R032":"E06","T30-E06-R033":"E06","T30-E06-R038":"E06","T30-E06-R034":"E06","T30-E06-R039":"E06","T30-E06-R040":"E06","T30-E06-R035":"E06","T30-E06-R042":"E06","T30-E06-R043":"E06","T30-E06-R076":"E06","T30-E06-R044":"E06","T30-E06-R036":"E06","T30-E06-R046":"E06","T30-E06-R037":"E06","T30-E07-R047":"E07","T30-E07-R048":"E07","T30-E07-R050":"E07","T30-E07-R051":"E07","T30-E07-R052":"E07","T30-E07-R053":"E07","T30-E07-R054":"E07","T30-E07-R055":"E07","T30-E07-R056":"E07","T30-E07-R059":"E07","T30-E08-R060":"E08","T30-E08-R067":"E08","T30-E09-R068":"E09","T30-E09-R069":"E09","T30-E09-R070":"E09","T30-E09-R071":"E09","T30-E09-R072":"E09","T30-E09-R073":"E09","T30-E09-R074":"E09","T30-E09-R075":"E09","T30-E01-R006":"E01","T30-E01-R007":"E01","T30-E02-R009":"E02","T30-E02-R010":"E02","T30-E04-R018":"E04","T30-E04-R019":"E04","T30-E04-R020":"E04","T30-E04-R021":"E04","T30-E04-R022":"E04","T30-E06-R030":"E06","T30-E06-R041":"E06","T30-E06-R045":"E06","T30-E07-R049":"E07","T30-E07-R057":"E07","T30-E07-R058":"E07","T30-E08-R061":"E08","T30-E08-R062":"E08","T30-E08-R063":"E08","T30-E08-R064":"E08","T30-E08-R065":"E08","T30-E08-R066":"E08"}},"31":{"v":"1.4","g":{"E01":["Principios generales del procedimiento","T31-E01-R001"],"E02":["Personas interesadas","T31-E02-R022"],"E03":["Abstención","T31-E03-R048"],"E04":["Recusación","T31-E04-R052"]},"a":{"T31-E01-R001":"E01","T31-E01-R002":"E01","T31-E01-R004":"E01","T31-E01-R005":"E01","T31-E01-R007":"E01","T31-E01-R011":"E01","T31-E01-R008":"E01","T31-E01-R009":"E01","T31-E01-R014":"E01","T31-E01-R010":"E01","T31-E01-R012":"E01","T31-E01-R060":"E01","T31-E01-R013":"E01","T31-E01-R016":"E01","T31-E02-R022":"E02","T31-E02-R061":"E02","T31-E02-R019":"E02","T31-E02-R023":"E02","T31-E02-R026":"E02","T31-E02-R027":"E02","T31-E02-R035":"E02","T31-E02-R028":"E02","T31-E02-R030":"E02","T31-E02-R031":"E02","T31-E02-R032":"E02","T31-E02-R062":"E02","T31-E02-R033":"E02","T31-E02-R034":"E02","T31-E02-R036":"E02","T31-E02-R063":"E02","T31-E02-R040":"E02","T31-E03-R048":"E03","T31-E03-R043":"E03","T31-E03-R049":"E03","T31-E03-R050":"E03","T31-E03-R051":"E03","T31-E04-R052":"E04","T31-E04-R053":"E04","T31-E04-R054":"E04","T31-E04-R057":"E04","T31-E04-R058":"E04","T31-E04-R065":"E04","T31-E04-R059":"E04","T31-E01-R003":"E01","T31-E01-R015":"E01","T31-E01-R006":"E01","T31-E01-R018":"E01","T31-E01-R017":"E01","T31-E02-R020":"E02","T31-E02-R021":"E02","T31-E02-R024":"E02","T31-E02-R025":"E02","T31-E02-R029":"E02","T31-E02-R037":"E02","T31-E02-R038":"E02","T31-E02-R039":"E02","T31-E02-R064":"E02","T31-E02-R041":"E02","T31-E02-R042":"E02","T31-E03-R044":"E03","T31-E03-R045":"E03","T31-E03-R046":"E03","T31-E03-R047":"E03","T31-E04-R055":"E04","T31-E04-R056":"E04"}},"32":{"v":"1.4","g":{"E01":["Estructura general y plazos","T32-E01-R001"],"E02":["Iniciación","T32-E02-R022"],"E03":["Ordenación","T32-E03-R049"],"E04":["Instrucción","T32-E04-R056"],"E05":["Finalización","T32-E05-R079"]},"a":{"T32-E01-R001":"E01","T32-E01-R003":"E01","T32-E01-R004":"E01","T32-E01-R012":"E01","T32-E01-R013":"E01","T32-E01-R014":"E01","T32-E01-R016":"E01","T32-E01-R017":"E01","T32-E01-R018":"E01","T32-E01-R019":"E01","T32-E01-R020":"E01","T32-E01-R021":"E01","T32-E01-R005":"E01","T32-E01-R011":"E01","T32-E02-R022":"E02","T32-E02-R024":"E02","T32-E02-R027":"E02","T32-E02-R028":"E02","T32-E02-R032":"E02","T32-E02-R033":"E02","T32-E02-R048":"E02","T32-E02-R034":"E02","T32-E02-R037":"E02","T32-E02-R038":"E02","T32-E02-R040":"E02","T32-E02-R044":"E02","T32-E02-R045":"E02","T32-E03-R049":"E03","T32-E03-R050":"E03","T32-E03-R051":"E03","T32-E03-R052":"E03","T32-E03-R053":"E03","T32-E03-R054":"E03","T32-E03-R055":"E03","T32-E04-R056":"E04","T32-E04-R058":"E04","T32-E04-R060":"E04","T32-E04-R061":"E04","T32-E04-R062":"E04","T32-E04-R065":"E04","T32-E04-R066":"E04","T32-E04-R067":"E04","T32-E04-R068":"E04","T32-E04-R071":"E04","T32-E04-R072":"E04","T32-E04-R077":"E04","T32-E04-R075":"E04","T32-E04-R078":"E04","T32-E05-R079":"E05","T32-E05-R080":"E05","T32-E05-R081":"E05","T32-E05-R082":"E05","T32-E05-R084":"E05","T32-E05-R106":"E05","T32-E05-R085":"E05","T32-E05-R086":"E05","T32-E05-R102":"E05","T32-E05-R091":"E05","T32-E05-R093":"E05","T32-E05-R094":"E05","T32-E05-R096":"E05","T32-E05-R099":"E05","T32-E05-R101":"E05","T32-E01-R002":"E01","T32-E01-R015":"E01","T32-E01-R006":"E01","T32-E01-R007":"E01","T32-E01-R008":"E01","T32-E01-R009":"E01","T32-E01-R010":"E01","T32-E02-R023":"E02","T32-E02-R025":"E02","T32-E02-R026":"E02","T32-E02-R029":"E02","T32-E02-R030":"E02","T32-E02-R031":"E02","T32-E02-R046":"E02","T32-E02-R047":"E02","T32-E02-R035":"E02","T32-E02-R036":"E02","T32-E02-R039":"E02","T32-E02-R041":"E02","T32-E02-R042":"E02","T32-E02-R043":"E02","T32-E04-R057":"E04","T32-E04-R059":"E04","T32-E04-R063":"E04","T32-E04-R064":"E04","T32-E04-R069":"E04","T32-E04-R070":"E04","T32-E04-R073":"E04","T32-E04-R074":"E04","T32-E04-R076":"E04","T32-E05-R083":"E05","T32-E05-R105":"E05","T32-E05-R087":"E05","T32-E05-R088":"E05","T32-E05-R089":"E05","T32-E05-R090":"E05","T32-E05-R103":"E05","T32-E05-R104":"E05","T32-E05-R092":"E05","T32-E05-R095":"E05","T32-E05-R097":"E05","T32-E05-R098":"E05","T32-E05-R100":"E05"}},"33":{"v":"1.4","g":{"E01":["Recursos administrativos","T33-E01-R001"],"E02":["Revisión de oficio","T33-E02-R048"],"E03":["Revocación","T33-E03-R063"],"E04":["Rectificación de errores materiales","T33-E04-R067"]},"a":{"T33-E01-R001":"E01","T33-E01-R003":"E01","T33-E01-R004":"E01","T33-E01-R005":"E01","T33-E01-R006":"E01","T33-E01-R008":"E01","T33-E01-R009":"E01","T33-E01-R010":"E01","T33-E01-R046":"E01","T33-E01-R012":"E01","T33-E01-R015":"E01","T33-E01-R016":"E01","T33-E01-R020":"E01","T33-E01-R023":"E01","T33-E01-R025":"E01","T33-E01-R026":"E01","T33-E01-R029":"E01","T33-E01-R032":"E01","T33-E01-R037":"E01","T33-E01-R042":"E01","T33-E01-R047":"E01","T33-E02-R048":"E02","T33-E02-R050":"E02","T33-E02-R051":"E02","T33-E02-R052":"E02","T33-E02-R053":"E02","T33-E02-R054":"E02","T33-E02-R055":"E02","T33-E02-R060":"E02","T33-E02-R061":"E02","T33-E02-R062":"E02","T33-E03-R063":"E03","T33-E03-R065":"E03","T33-E03-R066":"E03","T33-E04-R067":"E04","T33-E04-R068":"E04","T33-E01-R002":"E01","T33-E01-R011":"E01","T33-E01-R007":"E01","T33-E01-R045":"E01","T33-E01-R069":"E01","T33-E01-R013":"E01","T33-E01-R014":"E01","T33-E01-R017":"E01","T33-E01-R018":"E01","T33-E01-R019":"E01","T33-E01-R021":"E01","T33-E01-R022":"E01","T33-E01-R024":"E01","T33-E01-R027":"E01","T33-E01-R028":"E01","T33-E01-R030":"E01","T33-E01-R031":"E01","T33-E01-R033":"E01","T33-E01-R034":"E01","T33-E01-R035":"E01","T33-E01-R036":"E01","T33-E01-R038":"E01","T33-E01-R039":"E01","T33-E01-R040":"E01","T33-E01-R041":"E01","T33-E01-R043":"E01","T33-E01-R044":"E01","T33-E02-R049":"E02","T33-E02-R070":"E02","T33-E02-R056":"E02","T33-E02-R057":"E02","T33-E02-R058":"E02","T33-E02-R059":"E02","T33-E02-R071":"E02","T33-E03-R064":"E03"}}};
const reviewedNumeric:Record<number,Record<string,[string,string?]>>={
  1:{
    '1':['Fundamentos constitucionales'],
    '2':['Derechos y libertades fundamentales','T01-E01-R003'],
    '3':['Otros derechos y principios rectores','T01-E01-R008'],
    '4':['Garantías y protección de los derechos','T01-E01-R010'],
    '5':['Suspensión de derechos','T01-E01-R014'],
    '6':['Deberes de la ciudadanía','T01-E02-R017'],
    '7':['Principios de la actuación administrativa','T01-E03-R022']
  },
  2:{
    '1':['Unidad, autonomía y solidaridad','T02-E01-R001'],
    '2':['Municipios, provincias y haciendas locales','T02-E01-R004'],
    '3':['Acceso a la autonomía','T02-E02-R005'],
    '4':['Estatutos de autonomía y reforma','T02-E04-R016'],
    '5':['Organización institucional autonómica','T02-E02-R007'],
    '6':['Relaciones entre comunidades autónomas','T02-E02-R008'],
    '7':['Distribución de competencias','T02-E03-R011'],
    '8':['Control autonómico y Delegado del Gobierno','T02-E02-R009'],
    '9':['Financiación autonómica','T02-E03-R015']
  },
  6:{'1':['Objeto y ámbito'], '2':['Principios generales'], '3':['Competencias y funciones'], '4':['Organismos y unidades para la igualdad'], '5':['Integración de la perspectiva de género'], '6':['Igualdad en la normativa y actividad administrativa']},
  7:{'1':['Administración electrónica'], '2':['Acceso electrónico de la ciudadanía'], '3':['Sede electrónica y portal de internet'], '4':['Identificación y firma electrónica'], '5':['Archivo electrónico'], '6':['Expediente administrativo']},
  9:{'1':['Clases de personal empleado público'], '2':['Derechos del personal'], '3':['Código ético y de conducta'], '4':['Régimen disciplinario']}
};
// Editorial assignments reviewed against question stems and cited law.
// Existing exact manual anchors take precedence; preserve original IDs.
const reviewedManualGroups:Record<number,Record<string,string>> = {
  30:Object.fromEntries([
    ...[8082,8068,7589,7629,7578,7587,7615,7583,7590,7612,7611,7579,7581,7584,7613,7614,7582,7585,7586,7608,7591,7580,7610,7592].map(id=>[String(id),'E07'] as const),
    ...[8070,7617,7597,7618,7620].map(id=>[String(id),'E04'] as const),
    ...[7996,7994,7995,8065,7625,7626,7605,7594,7627,7623,7622,7593,7588,7600,7634,7633,7632,7606,7631,7628,7630,7643,7646,7647,7595,7607,7641].map(id=>[String(id),'E06'] as const),
    ...[8069,7636,7644,7603,7602,7596,7635].map(id=>[String(id),'E09'] as const),
    ...[7642,7645].map(id=>[String(id),'E01'] as const),
    ...[7604,7616].map(id=>[String(id),'E02'] as const),
    ...[7621,7599,7624].map(id=>[String(id),'E05'] as const),
    ...[7640,7639,7601,7637].map(id=>[String(id),'E08'] as const),
  ]),
  31:Object.fromEntries([
    ...[8158].map(id=>[String(id),'E03'] as const),
    ...[8159].map(id=>[String(id),'E04'] as const),
    ...[7665,7666,7658,7686].map(id=>[String(id),'E01'] as const),
    ...[7654,7657,7659,7680,7661,7667,7649,7668,7669,7670,7672,7660,7673,7674,7675,7679,7638,7655,7683,7682,7684,7685,7676,7430,7677,7648,7651,7678,7652,7656,7662,7663,7664,7650,7653].map(id=>[String(id),'E02'] as const),
  ]),
  32:Object.fromEntries([
    ...[7993,7988,8067,7692,7688,7701,7693,7689,7694,7700,7702,7609,7671,7703,7681,7695,7696,7690,7691,7687,7697,7704,7698,7699,7258,7705,7712,7730,7731,7734,7737,7571,7738,7739].map(id=>[String(id),'E01'] as const),
    ...[7992,7769,7778,7715,7779,7780,7782,7783,7716,7775,7785,7717,7784,7786,7718,7355,7719,7720,7770,7721,7722,7771,7723,7777,7724,7725,7774,7773,7726,7559,7727,7740,7772,7741,7776,7742,7743].map(id=>[String(id),'E02'] as const),
    ...[8072,8071,8073,8074,8075,7757,7619,7759,7760,7761,7762,7764,7763,7758,7748,7765,7766,7767].map(id=>[String(id),'E04'] as const),
    ...[8076,7732,7729,7787,7728,7714,7706,7707,7708,7709,7710,7711,7713,7788,7768,7747,7749,7753,7754,7755,7789,7756,7790,7752,7751,7750,7791,7598,7735,7736,7733].map(id=>[String(id),'E05'] as const),
    ...[7781,7744,7745,7746].map(id=>[String(id),'E03'] as const),
  ]),
  33:Object.fromEntries([
    ...[8066,8077,8078,8079,8081,8080,7797,7804,7809,7819,7798,7813,7825,7821,7839,7812,7815,7822,7814,7828,7829,7830,7816,7831,7832,7803,7840,7817,7833,7834,7820,7824,7841,7826,7827,7842,7843].map(id=>[String(id),'E01'] as const),
    ...[7802,7793,7796,7792,7800,7836,7806,7808,7810,7795,7805,7794,7837,7799].map(id=>[String(id),'E02'] as const),
    ...[7801,7807,7838].map(id=>[String(id),'E03'] as const),
    ...[7818].map(id=>[String(id),'E04'] as const),
  ]),
  11:Object.fromEntries([
    ...[8181].map(id=>[String(id),'E02'] as const),
    ...[8182].map(id=>[String(id),'E03'] as const),
    ...[8183].map(id=>[String(id),'E05'] as const),
    ...[8184].map(id=>[String(id),'E06'] as const),
    ...[8185].map(id=>[String(id),'E07'] as const),
  ]),
  12:Object.fromEntries([
    ...[8186].map(id=>[String(id),'T12-E01-R001'] as const),
    ...[8187].map(id=>[String(id),'T12-E01-R004'] as const),
    ...[8188].map(id=>[String(id),'T12-E01-R007'] as const),
    ...[8189].map(id=>[String(id),'T12-E01-R010'] as const),
    ...[8190].map(id=>[String(id),'T12-E01-R013'] as const),
  ]),
  13:Object.fromEntries([
    ...[8191].map(id=>[String(id),'T13-E01-R002'] as const),
    ...[8192].map(id=>[String(id),'T13-E01-R003'] as const),
    ...[8193].map(id=>[String(id),'T13-E01-R004'] as const),
    ...[8194].map(id=>[String(id),'T13-E01-R005'] as const),
    ...[8195].map(id=>[String(id),'T13-E01-R006'] as const),
  ]),
  14:Object.fromEntries([
    ...[7313].map(id=>[String(id),'E01'] as const),
    ...[7299,7300,7301,7314,7316,7317,7318,7319,7320].map(id=>[String(id),'E02'] as const),
    ...[7297,7298,7302,7303,7304,7305,7306,7307,7308,7309,7310,7315,7321,7322,7323,7324,7325,7326,7327,7328,7329,7330,7331,7332,8160,8161,8162,8163].map(id=>[String(id),'E03'] as const),
    ...[7311,7312].map(id=>[String(id),'E04'] as const),
  ]),
  15:Object.fromEntries([
    ...[7931].map(id=>[String(id),'E01'] as const),
    ...[7937,7938,7939,7940].map(id=>[String(id),'E03'] as const),
    ...[7932].map(id=>[String(id),'E07'] as const),
    ...[7934].map(id=>[String(id),'E08'] as const),
    ...[7933].map(id=>[String(id),'E09'] as const),
    ...[7936].map(id=>[String(id),'E10'] as const),
    ...[7935].map(id=>[String(id),'E11'] as const),
  ]),
  16:Object.fromEntries([
    ...[7942].map(id=>[String(id),'E01'] as const),
    ...[7951,7953].map(id=>[String(id),'E02'] as const),
    ...[7941].map(id=>[String(id),'E03'] as const),
    ...[7944,7952].map(id=>[String(id),'E04'] as const),
    ...[7946,7947,7948,7949,7950].map(id=>[String(id),'E05'] as const),
    ...[7943,7945,7954].map(id=>[String(id),'E06'] as const),
  ]),
  18:Object.fromEntries([
    ...[7955,7956,7957,7958,7959,7960].map(id=>[String(id),'E02'] as const),
    ...[7961,7962,7963,7964,7965,7966,7967,7968,7969,7970,7971,7972].map(id=>[String(id),'E03'] as const),
  ]),
  19:Object.fromEntries([
    ...[8047,8048,8050,8051,8053,8054,8056,8057].map(id=>[String(id),'E01'] as const),
    ...[7333,7334,8055].map(id=>[String(id),'E03'] as const),
    ...[8049,8052,8058].map(id=>[String(id),'E04'] as const),
  ]),
  20:Object.fromEntries([
    ...[7336,7337,7339,7342].map(id=>[String(id),'E01'] as const),
    ...[7335,7338,7340,7985,7986,7987,7990].map(id=>[String(id),'E02'] as const),
    ...[7989].map(id=>[String(id),'E03'] as const),
    ...[7991].map(id=>[String(id),'E04'] as const),
  ]),
  21:Object.fromEntries([
    ...[7348,7349,7351,7354,7358,7359,8000].map(id=>[String(id),'E01'] as const),
    ...[7350,7360,7361,7997].map(id=>[String(id),'E02'] as const),
    ...[7343,7344,7345,7346,7347,7352,7353,7356,7357,7998,7999].map(id=>[String(id),'E06'] as const),
  ]),
  22:Object.fromEntries([
    ...[7363,7365,7367].map(id=>[String(id),'E03'] as const),
    ...[7362,7364,7368,7983,7984].map(id=>[String(id),'E04'] as const),
  ]),
  7:Object.fromEntries([
    ...[7266,8108,8109,8110,8130,8131,8132].map(id=>[String(id),'E01'] as const),
    ...[7265,7270,7271,7272,7273,7274,7275,7276,7277,7278,7279,8111,8112,8113,8114,8133].map(id=>[String(id),'E02'] as const),
    ...[7267,8115,8116,8117,8134,8135].map(id=>[String(id),'E03'] as const),
    ...[7263,8118,8119,8120,8129,8136,8137].map(id=>[String(id),'E04'] as const),
    ...[7264,8121,8138,8139].map(id=>[String(id),'E05'] as const),
    ...[7269,8122,8140,8141].map(id=>[String(id),'E06'] as const),
  ]),
  8:Object.fromEntries([
    ...[7280].map(id=>[String(id),'E01'] as const),
    ...[8166,8226,8227].map(id=>[String(id),'E02'] as const),
  ]),
  10:Object.fromEntries([
    ...[7281,7282,7283].map(id=>[String(id),'E02'] as const),
    ...[7268,7284,7286].map(id=>[String(id),'E03'] as const),
    ...[7288,7289,7290,7291,7292,7293,7294,7295,8164,8165].map(id=>[String(id),'E04'] as const),
    ...[7287].map(id=>[String(id),'E05'] as const),
  ]),
  17:Object.fromEntries([
    ...[8228].map(id=>[String(id),'E01'] as const),
    ...[8229].map(id=>[String(id),'E02'] as const),
  ]),
  23:Object.fromEntries([
    ...[7369,7370,7371,7372,7373,8167].map(id=>[String(id),'E01'] as const),
    ...[8059,8060,8061,8062,8063,8064].map(id=>[String(id),'E02'] as const),
  ]),
  28:Object.fromEntries([
    ...[7285,7296,7341,7376,7379,7384,7391,7392,7402].map(id=>[String(id),'E01'] as const),
    ...[7375,7378,7380,7381,7382,7383,7385,7386,7387,7388,7389,7390,7393,7394,7397,7398,7399,7400,7403].map(id=>[String(id),'E02'] as const),
    ...[7395,7401].map(id=>[String(id),'E03'] as const),
    ...[7377,7396,7404].map(id=>[String(id),'E04'] as const),
  ]),
  6:Object.fromEntries([
    ...[7242,7243,7244,7247,8015].map(id=>[String(id),'E01'] as const),
    ...[7245,7246,7248,7249,7250,7251,7252,7253,7254,8002,8003,8004,8016,8018,8019,8020,8021,8022,8023,8083,8084,8085].map(id=>[String(id),'E02'] as const),
    ...[7255,7256,7257,7259,7260,8005,8086].map(id=>[String(id),'E03'] as const),
    ...[7261,7262,8006,8007,8024,8025,8087,8088].map(id=>[String(id),'E04'] as const),
    ...[8008,8009,8010,8011,8026,8027,8028,8089,8090,8091].map(id=>[String(id),'E05'] as const),
    ...[8012,8013,8014,8017,8029,8030,8031,8032,8033,8092,8093,8094,8095,8096,8097,8098].map(id=>[String(id),'E06'] as const),
  ]),
  24:Object.fromEntries([
    ...[7374].map(id=>[String(id),'E01'] as const),
    ...[8170,8178].map(id=>[String(id),'E02'] as const),
    ...[8179,8180].map(id=>[String(id),'E03'] as const),
    ...[8168].map(id=>[String(id),'E04'] as const),
    ...[8169].map(id=>[String(id),'E05'] as const),
  ]),
  25:Object.fromEntries([
    ...[8171].map(id=>[String(id),'E02'] as const),
    ...[8172].map(id=>[String(id),'E04'] as const),
    ...[8173,8174].map(id=>[String(id),'E10'] as const),
    ...[8175].map(id=>[String(id),'E11'] as const),
  ]),
  26:Object.fromEntries([
    ...[8176].map(id=>[String(id),'E03'] as const),
    ...[8177].map(id=>[String(id),'E06'] as const),
  ]),
  27:Object.fromEntries([
    ...[8230,8231].map(id=>[String(id),'E04'] as const),
  ]),
  29:Object.fromEntries([
    ...[8154,8155,8156,8157,8232,8233].map(id=>[String(id),'E02'] as const),
  ]),
  4:Object.fromEntries([
    ...[9001,9002,9029,9030,9033].map(id=>[String(id),'E01'] as const),
    ...[9003,9026,9027,9028,9031,9032].map(id=>[String(id),'E02'] as const),
    ...[9004,9005,9006,9007,9008,9009,9010,9011,9012,9013,9014,9015].map(id=>[String(id),'E03'] as const),
    ...[9016,9017].map(id=>[String(id),'E04'] as const),
    ...[9023,9024,9025].map(id=>[String(id),'E05'] as const),
    ...[9018,9019,9020,9021,9022].map(id=>[String(id),'E06'] as const),
    ...[5808,5809,5820,5821,7463,7464,7470,7471,7492,7493,7508,7520,7523,7555,7572,7573,7574,8267,8276,8278,8285].map(id=>[String(id),'E01'] as const),
    ...[5810,5827,7476,7494,7509,7516,7565].map(id=>[String(id),'E02'] as const),
    ...[5811,5822,7474,7477,7478,7479,7480,7481,7482,7483,7484,7485,7486,7487,7488,7489,7490,7491,7503,7504,7510,7511,7512,7513,7515,7551,7552,7553,7554,7557,7558,7560,7561,7562,7563,7568,7569,8100,8101,8102,8269,8270,8273,8274,8275,8281,8283].map(id=>[String(id),'E03'] as const),
    ...[5812,5813,5814,5823,7467,7468,7469,7472,7475,7495,7496,7497,7498,7499,7500,7505,7506,7514,7517,7518,7519,7521,7522,7548,7549,7564,7566,7575,8103,8104,8265,8271,8280].map(id=>[String(id),'E04'] as const),
    ...[5815,5817,5818,5819,5825,5826,7465,7501,7507,7536,7537,7538,7540,7541,7542,7543,7544,7545,7546,7547,7550,7567,7570,8099,8105,8106,8264,8266,8268,8272,8282].map(id=>[String(id),'E05'] as const),
    ...[5816,5824,7466,7473,7502,7524,7525,7526,7527,7528,7529,7530,7531,7532,7533,7534,7535,7539,7556,8107,8277,8279,8284].map(id=>[String(id),'E06'] as const),
  ]),
  3:Object.fromEntries([
    ...[8880].map(id=>[String(id),'E01'] as const),
    ...[8878,8879,8881,8882,8883].map(id=>[String(id),'E02'] as const),
    ...[8884,8885,8886,8887].map(id=>[String(id),'E03'] as const),
    ...[8888,8889,8890,8891,8892].map(id=>[String(id),'E04'] as const),
    ...[8893,8894,8895].map(id=>[String(id),'E05'] as const),
    ...[8896,8897,8898,8899].map(id=>[String(id),'E06'] as const),
    ...[8900,8902,8903,8904,8905].map(id=>[String(id),'E07'] as const),
    ...[8901].map(id=>[String(id),'E08'] as const),
    ...[5801,7433,8123].map(id=>[String(id),'E01'] as const),
    ...[5789,5790,5792,7434,7435,7447,7448,7454,7462,8124,8125,8126,8251].map(id=>[String(id),'E02'] as const),
    ...[5793,7436,7437,7449,7450,7451,8127,8128].map(id=>[String(id),'E03'] as const),
    ...[5794,5795,5796,7438,7452,7453,8249,8250,8256,8261].map(id=>[String(id),'E04'] as const),
    ...[5791,7439,7440,7455,8252].map(id=>[String(id),'E05'] as const),
    ...[5797,5798,5807,7441,7442,7443,7444,7456,7457,7458,7459,8253,8260,8263].map(id=>[String(id),'E06'] as const),
    ...[5799,5802,5803,7446,7460,7461,7930,8254,8255,8257,8258,8259,8262].map(id=>[String(id),'E07'] as const),
    ...[5800,5804,5805,5806].map(id=>[String(id),'E08'] as const),
  ]),
  5:Object.fromEntries([
    ...[5828,5829,5830,5831,5832,5833,5834,5835,5842,5843,8034,8035,8036,8037,8290,8292,8295,8301].map(id=>[String(id),'E01'] as const),
    ...[5836,5837,5838,5839,5846,7576,7577,7973,7974,8038,8039,8040,8041,8286,8287,8294,8298].map(id=>[String(id),'E02'] as const),
    ...[5840,5841,5844,5845,5847,7975,7976,7977,7978,7979,7980,7981,8042,8043,8044,8045,8046,8288,8289,8291,8293,8296,8297,8299,8300].map(id=>[String(id),'E03'] as const),
  ]),
};
const reviewedStandalone:Record<number,Record<string,[string,number[]]>>={
  34:{
    'rp-requirements':['Presupuestos del derecho a indemnización',[8148,8149]],
    'rp-compensation':['Indemnización y modalidades de reparación',[8150]],
    'rp-initiation':['Iniciación del procedimiento',[7844,7847]],
    'rp-instruction':['Informes y dictámenes',[7845,7846]],
    'rp-resolution':['Resolución y silencio administrativo',[7848,7849,7850,8151]],
    'rp-personnel':['Responsabilidad de autoridades y personal',[8152,8153]]
  }
};
// Topic 1: the source subkeys were checked against cited articles and manual v1.5.
const constitutionUnits: {id:string;title:string;manualAnchor:string;keys:string[]}[]=[
 {id:'ce-01-foundations',title:'Fundamentos, dignidad y nacionalidad',manualAnchor:'T01-E01-R001',keys:['1.1','1.2','1.3','1.4']},
 {id:'ce-02-equality',title:'Igualdad y no discriminación · art. 14',manualAnchor:'T01-E01-R003',keys:['2.1']},
 {id:'ce-03-personal',title:'Vida, libertad, intimidad y circulación · arts. 15–19',manualAnchor:'T01-E01-R004',keys:['2.2','2.3','2.4','2.5','2.6']},
 {id:'ce-04-expression',title:'Expresión, reunión y asociación · arts. 20–22',manualAnchor:'T01-E01-R005',keys:['2.7','2.8','2.9']},
 {id:'ce-05-participation',title:'Participación, tutela judicial y legalidad sancionadora · arts. 23–26',manualAnchor:'T01-E01-R006',keys:['2.10','2.11','2.12','2.13']},
 {id:'ce-06-education',title:'Educación, libertad sindical, huelga y petición · arts. 27–29',manualAnchor:'T01-E01-R007',keys:['2.14','2.15','2.16']},
 {id:'ce-07-other',title:'Otros derechos y distinción entre derechos y principios',manualAnchor:'T01-E01-R008',keys:['3.1','3.3']},
 {id:'ce-08-social',title:'Principios rectores de la política social y económica · arts. 39–52',manualAnchor:'T01-E01-R009',keys:['3.2']},
 {id:'ce-09-guarantees',title:'Garantías constitucionales y Defensor del Pueblo',manualAnchor:'T01-E01-R010',keys:['4.1','4.2','4.3','4.4','4.5','4.6','4.7']},
 {id:'ce-10-suspension',title:'Suspensión de derechos y estados excepcionales',manualAnchor:'T01-E01-R014',keys:['5.1','5.2','5.3','5.4']},
 {id:'ce-11-duties',title:'Deberes de la ciudadanía',manualAnchor:'T01-E02-R017',keys:['6.1','6.2','6.3','6.4']},
 {id:'ce-12-administration',title:'Principios constitucionales de la actuación administrativa',manualAnchor:'T01-E03-R022',keys:['7.1','7.2','7.3','7.4','7.5','7.6','7.7']}
];
// Explicit editorial keys for future questions. They identify a study
// concept, not a document heading or an arbitrary ordinal from another theme.
export function c1EditorialSectionChoices(topicNumber:number){
  const catalog=manuals[topicNumber];
  const numeric=reviewedNumeric[topicNumber];
  const choices:Omit<StudySection,'questions'>[]=[];
  if(topicNumber===1){
    for(const {id,title,manualAnchor} of constitutionUnits)choices.push({id,title,manualAnchor,manualVersion:catalog?.v});
  }else if(topicNumber===2){
    for(const [major,[title,anchor]] of Object.entries(numeric??{})){
      choices.push({id:'concept:'+major,title,manualAnchor:anchor,manualVersion:anchor?catalog?.v:undefined});
    }
  }else if(catalog){
    for(const [id,[title,anchor]] of Object.entries(catalog.g)){
      choices.push({id,title,manualAnchor:anchor,manualVersion:catalog.v});
    }
  }else{
    for(const [id,[title]] of Object.entries(reviewedStandalone[topicNumber]??{}))choices.push({id,title});
  }
  return choices.map(choice=>({...choice,key:'T'+String(topicNumber).padStart(2,'0')+'-G-'+choice.id}));
}
export function validateC1EditorialAssignment(topicNumber:number,key:unknown,reference:unknown):string|null{
  if(!Number.isInteger(topicNumber)||topicNumber<1||topicNumber>34)return 'Tema oficial inválido.';
  if(typeof reference!=='string'||!reference.trim())return 'Falta referencia normativa o bibliográfica.';
  if(typeof key!=='string'||!c1EditorialSectionChoices(topicNumber).some(s=>s.key===key.trim()))return 'El apartado debe ser una clave temática válida del tema.';
  return null;
}
export function groupC1TopicStudySections(topicNumber:number,questions:Question[]):StudySection[]{
  const groups=new Map<string,StudySection>();
  const seen=new Set<string>();
  const catalog=manuals[topicNumber];
  const numeric=reviewedNumeric[topicNumber];
  const explicitChoices=new Map(c1EditorialSectionChoices(topicNumber).map(({key,...choice})=>[key,choice] as const));
  const legacy=new Map(groupC1TopicQuestions(topicNumber,questions).flatMap(g=>g.questions.map(q=>[q.id,g] as const)));
  for(const q of questions){
    if(seen.has(q.id))continue;seen.add(q.id);
    const key=q.studySectionKey?.trim()??'';
    const major=/^\d+(?:\.\d+)*$/.test(key)?key.split('.')[0]:null;
    const named=major?numeric?.[major]:undefined;
    const exact=catalog?.a[key]??reviewedManualGroups[topicNumber]?.[q.id];
    let section:Omit<StudySection,'questions'>|undefined;
    const constitutionUnit=topicNumber===1?constitutionUnits.find(u=>u.keys.includes(key)):undefined;
    if(explicitChoices.has(key)){
      section=explicitChoices.get(key);
    }else if(constitutionUnit){
      section={id:constitutionUnit.id,title:constitutionUnit.title,manualAnchor:constitutionUnit.manualAnchor,manualVersion:catalog?.v};
    }else if(named&&major){
      const mergeWithManual=topicNumber===6||topicNumber===7||topicNumber===9;
      const e='E'+major.padStart(2,'0');
      const manualGroup=mergeWithManual?catalog?.g[e]:undefined;
      const anchor=named[1]??manualGroup?.[1];
      section={id:manualGroup?e:'concept:'+major,title:manualGroup?.[0]??named[0],manualAnchor:anchor,manualVersion:anchor?catalog?.v:undefined};
    }else if(exact&&catalog?.g[exact]){
      const [title,anchor]=catalog.g[exact];
      section={id:exact,title,manualAnchor:anchor,manualVersion:catalog.v};
    }else{
      const prior=legacy.get(q.id);
      if(prior&&prior.id!=='unclassified'&&!prior.id.startsWith('editorial:')){
        section={id:prior.id,title:prior.title};
      }
    }
    if(!section){
      const standalone=Object.entries(reviewedStandalone[topicNumber]??{}).find(([,entry])=>entry[1].includes(Number(q.id)));
      if(standalone)section={id:standalone[0],title:standalone[1][0]};
    }
    const meta=section??{id:'unclassified',title:'Preguntas adicionales'};
    const group=groups.get(meta.id)??{...meta,questions:[]};
    group.questions.push(q);groups.set(meta.id,group);
  }
  return [...groups.values()].sort((a,b)=>{
    if(a.id==='unclassified')return 1;if(b.id==='unclassified')return -1;
    return a.id.localeCompare(b.id,'es',{numeric:true});
  });
}
