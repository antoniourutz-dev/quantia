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
    if(topicNumber===1||isProcedure){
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
  const order=[...ce,...procedure].map(r=>r.id);
  return [...groups.values()].sort((a,b)=>a.id==='unclassified'?1:b.id==='unclassified'?-1:(order.indexOf(a.id)-order.indexOf(b.id)||a.title.localeCompare(b.title,'es',{numeric:true})));
}
