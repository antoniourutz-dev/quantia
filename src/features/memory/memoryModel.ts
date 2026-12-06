// OPE MEMORIA v0.1: stable proposed Spanish mnemonic code.
export { sounds, wordToDigits, phraseToDigits, encodeWord, encodePronunciation, phoneticVersion } from './memoryPhonetics';
import { wordToDigits } from './memoryPhonetics';
import { parseDatum } from './memoryGrammar';

const single = ['oso','té','ñu','humo','aro','ola','ajo','oca','feo','uva'];
const pairs = ('seso|seta|seno|sima|sierra|sal|soja|saco|sofá|sapo|taza|dado|atún|tomo|toro|tela|teja|taco|tufo|tubo|nuez|nido|nana|Nemo|noria|Nilo|nicho|nuca|naíf|nave|mesa|moto|mano|momia|muro|mula|mecha|moco|mafia|mapa|rosa|rueda|rana|rama|raro|riel|reja|roca|rifa|ropa|lazo|lata|luna|lima|loro|lila|lija|lago|lufa|lobo|choza|chato|chino|gema|jarra|chal|chucho|chico|jefe|chapa|casa|gato|cuna|cama|cara|cola|caja|coco|café|cubo|fosa|foto|faena|fama|faro|fila|faja|foca|fofo|fobia|vaso|bota|pino|puma|pera|pala|paja|pico|bife|pipa').split('|');
const alternatives: Record<string,string[]> = {'0':['asa'],'1':['día'],'2':['nau'],'3':['ama'],'4':['río'],'5':['ala'],'6':['ojo'],'7':['eco'],'9':['boa'],'10':['diosa'],'12':['duna'],'13':['dama'],'14':['torre','tiro'],'15':['tila'],'20':['nasa'],'21':['nata','nudo'],'23':['ánima'],'30':['masa'],'35':['miel'],'39':['mopa'],'40':['risa'],'53':['lomo'],'55':['lulo'],'72':['cono'],'98':['bofe'],'152':['telón']};
const marks: Record<string,string> = {'0':'🐻','1':'🍵','2':'🦬','3':'💨','4':'⭕','5':'🌊','6':'🧄','7':'🪿','8':'👹','9':'🍇','01':'🍄','08':'🛋️','10':'☕','11':'🎲','12':'🐟','14':'🐂','15':'🧵','17':'🌮','19':'🧪','20':'🌰','21':'🪺','23':'🐠','24':'🎡','29':'🚀','30':'🪑','31':'🏍️','32':'✋','33':'🧟','39':'🗺️','40':'🌹','41':'🛞','42':'🐸','43':'🌿','49':'👕','50':'🎀','51':'🥫','52':'🌙','53':'🍋','54':'🦜','55':'🪻','57':'🏞️','59':'🐺','63':'💎','64':'🏺','70':'🏠','71':'🐈','72':'🛏️','73':'🛌','76':'📦','77':'🥥','78':'☕','81':'📷','84':'💡','87':'🦭','90':'🥛','91':'🥾','92':'🌲','93':'🐆','94':'🍐','97':'⛏️','99':'🚬','152':'🦶'};
export const entries = [
  ...single.map((word,i)=>({code:String(i),word})),
  ...pairs.map((word,i)=>({code:String(i).padStart(2,'0'),word})),
  {code:'152',word:'talón'},
].map(entry=>({...entry,icon:marks[entry.code]||null}));
const wordsByCode = new Map(entries.map(e=>[e.code,e.word]));
export type DictionaryVersion='v0.1'|'v1.0';
export const dictionaryVersions = ['v0.1','v1.0'] as const;
// Editorial candidates. Never silently replace a user's learned v0.1 anchor.
const revisions:Record<string,{word:string;icon:string|null;meaning:string}>={
  '8':{word:'efe',icon:'F',meaning:'Letra F como objeto gráfico'},
  '18':{word:'tofu',icon:null,meaning:'Bloque de tofu'},
  '22':{word:'nene',icon:'👶',meaning:'Bebé'},
  '25':{word:'anillo',icon:'💍',meaning:'Anillo de dedo'},
  '44':{word:'aurora',icon:'🌌',meaning:'Aurora boreal'},
  '58':{word:'alfa',icon:'α',meaning:'Letra griega alfa'},
  '61':{word:'chut',icon:null,meaning:'Balón chutado a portería'},
  '67':{word:'cheque',icon:null,meaning:'Cheque bancario'},
  '68':{word:'chufa',icon:null,meaning:'Tubérculo de chufa'},
  '82':{word:'fauno',icon:null,meaning:'Fauno mitológico'},
  '88':{word:'fufú',icon:null,meaning:'Masa alimentaria de fufú; familiaridad por comprobar'},
  '89':{word:'faba',icon:'🫘',meaning:'Alubia, faba'},
  '98':{word:'puf',icon:null,meaning:'Asiento acolchado sin respaldo'},
};
const reviewNotes:Record<string,string>={
  '02':'Seno: fijar una acepción visual inequívoca; candidato provisional.',
  '23':'Nemo: nombre propio; alternativa nomo. No usar una pronunciación dudosa de gnomo sin confirmarla.',
  '28':'Naíf: asociación visual poco familiar; se admite Ñu + Efe como composición explícita del 28.',
  '38':'Mafia: sustantivo colectivo; necesita una escena distintiva, no un estereotipo.',
  '48':'Rifa: usar papeleta de rifa, no un objeto ambiguo.',
  '53':'Lima: fijar como herramienta de limar, no fruta.',
  '62':'Chino: si se usa, fijar acepción de piedra pequeña; no representar una etnia.',
  '83':'Fama: abstracto; se admite Efe + Humo como composición explícita del 83.',
  '88':'Fufú: comprobar familiaridad antes de consolidarlo; alternativamente Efe + Efe.',
  '89':'Faba: comprobar familiaridad en el público objetivo.',
  '99':'Pipa: fijar la acepción de pipa de fumar, no cigarrillo ni semilla.',
};
const removedIcons=new Set(['2','33','53','55','72','78','84','93','99']);
const preferredAlternatives:Record<string,string[]>={'23':['nomo','ánima'],'103':['décimo'],'123':['dinamo','dínamo'],'124':['tenor'],'152':['telón']};
export function dictionaryEntries(version:DictionaryVersion='v0.1'){
  return entries.map(e=>{
    const edit=version==='v1.0'?revisions[e.code]:undefined;
    return {...e,word:edit?.word||e.word,icon:edit?edit.icon:version==='v1.0'&&removedIcons.has(e.code)?null:e.icon,legacyWord:e.word,meaning:edit?.meaning,review:reviewNotes[e.code]};
  });
}
const revisedWords = new Map(dictionaryEntries('v1.0').map(e=>[e.code,e.word]));
export function candidates(code:string,version:DictionaryVersion='v0.1'):string[]{
  if(!/^\d{1,32}$/u.test(code))return [];
  const original=wordsByCode.get(code),preferred=revisedWords.get(code);
  const all=version==='v1.0'?[preferred,original,...(preferredAlternatives[code]||[]),...(alternatives[code]||[])]:[original,...(alternatives[code]||[]),...(preferredAlternatives[code]||[]).filter(()=>Boolean(original)),preferred];
  return [...new Set(all.filter((w):w is string=>Boolean(w)))].filter(w=>wordToDigits(w)===code);
}
export function blocks(code:string,version:DictionaryVersion='v0.1'):string[]{
  if(!/^\d{1,32}$/u.test(code))return [];
  if(candidates(code,version).length)return [code];
  const parts:string[]=[];
  let i=0;
  if(code.length%2){parts.push(code[0]);i=1;}
  for(;i<code.length;i+=2)parts.push(code.slice(i,i+2));
  return parts;
}
export type ReferencePart={kind:'Artículo'|'Apartado'|'Subapartado'|'Letra'|'Sufijo';value:string};
export function parseReference(input:string):ReferencePart[]|null{
  const parsed=parseDatum('article',input);
  if(!parsed.ok)return null;
  const result:ReferencePart[]=[];
  for(const p of parsed.value.segments){
    if(p.kind==='number'&&(p.role==='Artículo'||p.role==='Apartado'||p.role==='Subapartado'))result.push({kind:p.role,value:p.code});
    if(p.kind==='marker'&&(p.role==='Sufijo'||p.role==='Letra'))result.push({kind:p.role,value:p.literal.replace(/\)$/u,'')});
  }
  return result;
}
export { laws, type LawId } from './lawAtlas';
export const examples = [
  {law:'CE',ref:'14',concept:'Igualdad ante la ley y no discriminación',scene:'En el palacio, un toro sostiene una balanza equilibrada.'},
  {law:'CE',ref:'21',concept:'Derecho de reunión',scene:'En el palacio, unos pájaros se reúnen pacíficamente y sin armas en un nido.'},
  {law:'CE',ref:'55.1',concept:'Suspensión de determinados derechos en los estados de excepción o sitio',scene:'En el palacio, una lila sostiene unos derechos suspendidos y junto a ella hay una taza de té, que marca el apartado 1.'},
  {law:'CE',ref:'152',concept:'Organización institucional autonómica prevista en el precepto',scene:'En el palacio, un talón sostiene tres pilares: Asamblea Legislativa, Consejo de Gobierno y Presidente.'},
  {law:'LPAC',ref:'21',concept:'Obligación de resolver',scene:'En la oficina, un funcionario sentado en un nido resuelve expedientes.'},
] as const;
export const deadlines = [
  {ref:'21.3',title:'Resolver cuando la norma del procedimiento no fija plazo máximo',amount:'3',unit:'meses',marker:'🗓️',scene:'El humo cubre un calendario mensual.',note:'Plazo supletorio; el inicio del cómputo depende de cómo se inicie el procedimiento.'},
  {ref:'68.1',title:'Subsanar una solicitud con requisitos o documentos que faltan',amount:'10',unit:'días hábiles',marker:'📆',scene:'Una taza salta sábados, domingos y festivos en el calendario diario.',note:'Regla general, en relación con el art. 30.2; el art. 68.2 contempla ampliación de hasta cinco días en determinados casos.'},
  {ref:'122.1',title:'Interponer recurso de alzada si el acto es expreso',amount:'1',unit:'mes',marker:'🗓️',scene:'Una taza de té ocupa la página de un mes entero.',note:'Si el acto no es expreso, rige una regla distinta.'},
  {ref:'122.2',title:'Dictar y notificar resolución del recurso de alzada',amount:'3',unit:'meses',marker:'🗓️',scene:'Humo sobre el calendario mensual del recurso.',note:'Plazo máximo; consultar también la regla del silencio y su excepción.'},
] as const;
