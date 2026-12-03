// OPE MEMORIA v0.1: stable proposed Spanish mnemonic code.
export const sounds = ['S / Z / C suave','T / D','N / Ñ','M','R / RR','L','J / CH / G suave','K / Q / C fuerte / G fuerte','F','P / B / V'] as const;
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
export function wordToDigits(input: string): string | null {
  const word = input.trim().toLocaleLowerCase('es-ES').normalize('NFC');
  if (!word || !/^[a-záéíóúüñ]+$/u.test(word) || /ll|gn|[yxw]/u.test(word)) return null;
  let digits = '';
  for (let i=0;i<word.length;i++) {
    const ch=word[i], next=word[i+1]||'';
    const digraph=ch+next;
    if (digraph==='ch' || digraph==='rr') { digits += digraph==='ch'?'6':'4'; i++; continue; }
    if ('aeiouáéíóúüh'.includes(ch)) continue;
    if ('sz'.includes(ch)) digits+='0';
    else if ('td'.includes(ch)) digits+='1';
    else if ('nñ'.includes(ch)) digits+='2';
    else if (ch==='m') digits+='3';
    else if (ch==='r') digits+='4';
    else if (ch==='l') digits+='5';
    else if (ch==='j') digits+='6';
    else if (ch==='c' || ch==='g') digits+= 'eiéí'.includes(next) && next!=='' ? (ch==='c'?'0':'6') : '7';
    else if ('kq'.includes(ch)) digits+='7';
    else if (ch==='f') digits+='8';
    else if ('pbv'.includes(ch)) digits+='9';
    else return null;
  }
  return digits || null;
}
export function candidates(code:string): string[] {
  if (!/^\d{1,32}$/.test(code)) return [];
  const all=[wordsByCode.get(code),...(alternatives[code]||[])].filter((w):w is string=>Boolean(w));
  return [...new Set(all)].filter(w=>wordToDigits(w)===code);
}
export function blocks(code:string):string[] {
  if (!/^\d{1,32}$/.test(code)) return [];
  if (candidates(code).length) return [code];
  const parts:string[]=[];
  let i=0;
  if (code.length%2) {parts.push(code[0]);i=1;}
  for (;i<code.length;i+=2) parts.push(code.slice(i,i+2));
  return parts;
}
export type ReferencePart = {kind:'Artículo'|'Apartado'|'Letra'|'Sufijo'; value:string};
export function parseReference(input:string): ReferencePart[] | null {
  const normalized=input.trim().toLowerCase().replace(/^art(?:ículo|iculo)?\.?\s*/u,'').replace(/\s*\.\s*/g,'.');
  const match=/^(\d{1,32})(?:\s+(bis|ter|quater|quinquies|sexies|septies|octies|nonies|decies))?((?:\.\d{1,32}){0,6})(?:\.([a-zñ])\)?)?$/u.exec(normalized);
  if (!match) return null;
  const result:ReferencePart[]=[{kind:'Artículo',value:match[1]}];
  if(match[2]) result.push({kind:'Sufijo',value:match[2]});
  for(const value of match[3].split('.').filter(Boolean)) result.push({kind:'Apartado',value});
  if(match[4]) result.push({kind:'Letra',value:match[4]});
  return result;
}
export function phraseToDigits(input:string):string|null {
  const segments=input.trim().split('.');
  if(!segments.length||segments.length>7) return null;
  const output:string[]=[];
  for(const segment of segments) {
    const words=segment.trim().split(/[\s+]+/);
    const numbers=words.map(wordToDigits);
    if(numbers.some(n=>n===null)) return null;
    const value=numbers.join('');
    if(!value||value.length>32) return null;
    output.push(value);
  }
  return output.join('.');
}
export const laws = [
  {id:'CE',name:'Constitución Española',scene:'Palacio constitucional',icon:'🏰',description:'Un palacio con columnas y un gran salón de derechos.',url:'https://www.boe.es/buscar/act.php?id=BOE-A-1978-31229'},
  {id:'LPAC',name:'Ley 39/2015',scene:'Oficina de trámites',icon:'🗂️',description:'Una ventanilla con expedientes, registros y solicitudes.',url:'https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565'},
  {id:'LRJSP',name:'Ley 40/2015',scene:'Sede de gobierno',icon:'🏛️',description:'Una sede con un mapa de órganos y una sala de coordinación.',url:'https://www.boe.es/buscar/act.php?id=BOE-A-2015-10566'},
] as const;
export type LawId=typeof laws[number]['id'];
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
