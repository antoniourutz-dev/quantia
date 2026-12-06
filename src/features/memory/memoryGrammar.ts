// MEM-04. Explicit modes prevent 3/5 (fraction) from being interpreted as a law/date.
export const grammarModes=[
  {id:'article',label:'Artículo y apartados',example:'47.1.e).2º'},
  {id:'structure',label:'Título, capítulo, sección o anexo',example:'Título IV > Capítulo II'},
  {id:'disposition',label:'Disposición adicional, transitoria, derogatoria o final',example:'Disposición adicional primera'},
  {id:'law',label:'Norma: número/año',example:'Ley 39/2015'},
  {id:'euLaw',label:'Norma UE: año/número',example:'Reglamento (UE) 2016/679'},
  {id:'date',label:'Fecha: día/mes/año',example:'06/12/2026'},
  {id:'number',label:'Número, límite o intervalo',example:'10–15'},
  {id:'duration',label:'Plazo y unidad',example:'10 días hábiles'},
  {id:'percentage',label:'Porcentaje',example:'25,5 %'},
  {id:'fraction',label:'Fracción',example:'3/5'},
  {id:'majority',label:'Mayoría',example:'Mayoría de 3/5'},
  {id:'money',label:'Importe en euros',example:'1.000,50 €'},
  {id:'time',label:'Hora del día',example:'09:30'},
] as const;
export type GrammarMode=typeof grammarModes[number]['id'];
export type Segment={kind:'number';role:string;literal:string;code:string;format:'arabic'|'roman'|'ordinal'}|{kind:'marker'|'separator';role:string;literal:string};
export type ParsedDatum={mode:GrammarMode;original:string;canonical:string;segments:Segment[];notes:string[]};
export type ParseResult={ok:true;value:ParsedDatum}|{ok:false;reason:string};
const number=(role:string,literal:string,code=literal,format:'arabic'|'roman'|'ordinal'='arabic'):Segment=>({kind:'number',role,literal,code,format});
const marker=(role:string,literal:string):Segment=>({kind:'marker',role,literal});
const sep=(literal:string):Segment=>({kind:'separator',role:'Separador',literal});
const digits=/^\d{1,32}$/u;
const SUFFIXES='bis|ter|qu[aá]ter|quinquies|sexies|septies|octies|nonies|decies|undecies|duodecies';
const normalize=(input:string)=>input.trim().replace(/\s+/gu,' ').normalize('NFC');
const ordinalForms=['','primer','segund','tercer','cuart','quint','sext','séptim','octav','noven','décim','undécim','duodécim','decimotercer','decimocuart','decimoquint','decimosext','decimoséptim','decimoctav','decimonoven','vigésim','vigesimoprimer','vigesimosegund','vigesimotercer','vigesimocuart','vigesimoquint','vigesimosext','vigesimoséptim','vigesimoctav','vigesimonoven','trigésim'];
const ordinalWords=new Map<string,string>();
ordinalForms.forEach((root,i)=>{if(root){ordinalWords.set(root+'a',String(i));ordinalWords.set(root+'o',String(i));}});
ordinalWords.set('primer','1');ordinalWords.set('tercer','3');
function romanValue(raw:string):string|null {
  const value=raw.toUpperCase();
  if(!value||!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/u.test(value))return null;
  const map:Record<string,number>={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};
  let result=0;
  for(let i=0;i<value.length;i++)result+=map[value[i]]<(map[value[i+1]]||0)?-map[value[i]]:map[value[i]];
  return result>0?String(result):null;
}
function ordinalSegments(raw:string,role:string):Segment[]|null {
  const lower=raw.toLocaleLowerCase('es-ES');
  if(lower==='única'||lower==='único'||lower==='preliminar')return [marker(role,lower)];
  if(ordinalWords.has(lower))return [number(role,lower,ordinalWords.get(lower)!,'ordinal')];
  const m=/^(\d{1,32})(\.?[ºª])?$/u.exec(raw);
  if(m&&/[1-9]/u.test(m[1]))return [number(role,m[1]),...(m[2]?[marker('Marca ordinal',m[2])]:[])];
  const roman=romanValue(raw);
  if(roman)return [number(role,raw.toUpperCase(),roman,'roman')];
  return null;
}
function articleSegments(input:string):Segment[]|null {
  const s=input.toLocaleLowerCase('es-ES').replace(/^art(?:ículo|iculo)?(?:\.\s*|\s+)/u,'').replace(/\s*\.\s*/gu,'.').replace(/(\d)\.([ºª])/gu,'$1$2');
  const match=new RegExp('^(\\d{1,32})(?:\\s+('+SUFFIXES+'))?(.*)$','u').exec(s);
  if(!match)return null;
  const parts:Segment[]=[number('Artículo',match[1])];
  if(match[2])parts.push(sep(' '),marker('Sufijo',match[2]));
  const tail=match[3];
  if(!tail)return parts;
  if(!tail.startsWith('.'))return null;
  const tokens=tail.slice(1).split('.');
  if(tokens.length>12||tokens.some(t=>!t))return null;
  let letterSeen=false,ordinalSeen=false;
  for(const token of tokens){
    if(/^[a-zñ]\)?$/u.test(token)){
      if(letterSeen||ordinalSeen)return null;
      letterSeen=true;parts.push(sep('.'),marker('Letra',token.replace(/\)$/u,'')+')'));continue;
    }
    const n=/^(\d{1,32})([ºª])?$/u.exec(token);
    if(!n)return null;
    if(n[2])ordinalSeen=true;
    parts.push(sep('.'),number(letterSeen||ordinalSeen?'Subapartado':'Apartado',n[1]));
    if(n[2])parts.push(marker('Marca ordinal','.'+n[2]));
  }
  return parts;
}
function structureSegments(input:string):Segment[]|null {
  const chunks=input.split(/\s*>\s*/u);
  if(chunks.length>8)return null;
  const result:Segment[]=[];
  for(const [i,chunk] of chunks.entries()){
    const m=/^(título|titulo|capítulo|capitulo|sección|seccion|subsección|subseccion|libro|anexo)\s+(.+)$/iu.exec(chunk);
    if(!m)return null;
    const key=m[1].normalize('NFD').replace(/[\u0300-\u036f]/gu,'').toLowerCase();
    const labels:Record<string,string>={titulo:'Título',capitulo:'Capítulo',seccion:'Sección',subseccion:'Subsección',libro:'Libro',anexo:'Anexo'};
    const label=labels[key],ord=ordinalSegments(m[2],label);
    if(!ord)return null;
    if(i)result.push(sep(' > '));
    result.push(marker('Tipo estructural',label),sep(' '),...ord);
  }
  return result;
}
function dispositionSegments(input:string):Segment[]|null {
  const m=/^(?:disposici[oó]n\s+)?(adicional|transitoria|derogatoria|final)\s+(.+)$/iu.exec(input);
  if(!m)return null;
  const type=m[1].toLowerCase();
  // Accept optional nested numeric paragraphs after the ordinal, without treating 1.ª as a paragraph.
  const tail=m[2].replace(/(\d)\.([ºª])/gu,'$1$2').split('.');
  if(tail.length>8)return null;
  const ordinal=ordinalSegments(tail.shift()||'','Disposición');
  if(!ordinal||tail.some(t=>!digits.test(t)))return null;
  return [marker('Tipo de disposición','Disposición '+type),sep(' '),...ordinal,...tail.flatMap(t=>[sep('.'),number('Apartado',t)])];
}
function lawSegments(input:string,eu:boolean):Segment[]|null{
  const m=/^(?:(.+?)\s+)?(\d{1,32})\s*\/\s*(\d{1,32})$/u.exec(input);
  if(!m)return null;
  const prefix=m[1]||'',year=eu?m[2]:m[3],n=eu?m[3]:m[2];
  if(!/^\d{4}$/u.test(year)||!/[1-9]/u.test(year)||!/[1-9]/u.test(n))return null;
  const accepted=eu?/^(reglamento|directiva|decisión|decision)(?:\s+\((?:ue|ce|cee|ue,\s*euratom|euratom)\))?$/iu:/^(ley(?: orgánica| organica)?|lo|real decreto(?: legislativo|-ley)?|rd|rdl|decreto(?: legislativo|-ley)?|dl|orden|resolución|resolucion|instrucción|instruccion)$/iu;
  if(prefix&&!accepted.test(prefix))return null;
  return [...(prefix?[marker('Tipo de norma',prefix),sep(' ')]:[]),number(eu?'Año':'Número de norma',m[2]),sep('/'),number(eu?'Número de norma':'Año',m[3])];
}
function dateSegments(input:string):Segment[]|null {
  const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/u.exec(input);
  if(!m)return null;
  const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]);
  const leap=y%4===0&&(y%100!==0||y%400===0);
  const max=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][mo-1];
  if(y<1||!max||d<1||d>max)return null;
  return [number('Día',m[1]),sep('/'),number('Mes',m[2]),sep('/'),number('Año',m[3])];
}
const numericPattern='(?:\\d{1,32}|\\d{1,3}(?:[. ]\\d{3}){1,10})(?:,\\d{1,32})?';
function numericSegments(raw:string,role:string,allowSign=true):Segment[]|null{
  const m=new RegExp('^([+-]?)('+numericPattern+')$','u').exec(raw);
  if(!m||(!allowSign&&m[1]))return null;
  const [whole,decimal]=m[2].split(',');
  const normalized=whole.replace(/[. ]/gu,'');
  if(normalized.length>32||(/[.]/u.test(whole)&&/ /u.test(whole)))return null;
  // Grouped thousands are one numeric code; preserve their original presentation in literal.
  return [...(m[1]?[marker('Signo',m[1])]:[]),number(role,whole,normalized),...(decimal!==undefined?[sep(','),number('Parte decimal de '+role,decimal)]:[])];
}
function comparable(raw:string):bigint {
  const [whole,decimal='']=raw.replace(/[. ]/gu,'').split(',');
  return BigInt(whole)*10n**32n+BigInt(decimal.padEnd(32,'0'));
}
const comparisonLabels:Record<string,string>={'hasta':'≤','máximo':'≤','como máximo':'≤','no superior a':'≤','<=':'≤','≤':'≤','mínimo':'≥','como mínimo':'≥','al menos':'≥','no inferior a':'≥','>=':'≥','≥':'≥','más de':'>','>':'>','menos de':'<','<':'<'};
function magnitudeSegments(raw:string,allowSign:boolean):Segment[]|null{
  const input=raw.trim();
  const between=new RegExp('^entre ('+numericPattern+') y ('+numericPattern+')$','iu').exec(input);
  const range=between||new RegExp('^('+numericPattern+')\\s*[-–—]\\s*('+numericPattern+')$','u').exec(input);
  if(range){
    const from=numericSegments(range[1],'Límite inferior',false),to=numericSegments(range[2],'Límite superior',false);
    if(!from||!to||comparable(range[1])>comparable(range[2]))return null;
    return [...from,marker('Intervalo','–'),...to];
  }
  const limits=/^(como máximo|como mínimo|no superior a|no inferior a|máximo|mínimo|al menos|más de|menos de|hasta|<=|>=|≤|≥|<|>)\s*(.+)$/iu.exec(input);
  if(limits){
    const rest=numericSegments(limits[2],'Cantidad límite',false);
    if(!rest)return null;
    return [marker('Comparador',comparisonLabels[limits[1].toLowerCase()]),sep(' '),...rest];
  }
  return numericSegments(input,'Cantidad',allowSign);
}
function durationSegments(input:string):Segment[]|null{
  const m=/^(.+?)\s+(horas?|minutos?|segundos?|d[ií]as?(?:\s+(?:h[aá]biles?|naturales?))?|semanas?|mes(?:es)?|años?)$/iu.exec(input);
  if(!m)return null;
  const value=magnitudeSegments(m[1],false);
  if(!value)return null;
  return [...value,sep(' '),marker('Unidad de tiempo',m[2].toLocaleLowerCase('es-ES'))];
}
function fractionSegments(input:string):Segment[]|null{
  const m=/^(\d{1,32})\s*\/\s*(\d{1,32})$/u.exec(input);
  if(!m||!/[1-9]/u.test(m[2]))return null;
  return [number('Numerador',m[1]),sep('/'),number('Denominador',m[2])];
}
function majoritySegments(input:string):Segment[]|null{
  const s=input.replace(/^mayor[ií]a\s+(?:de\s+)?/iu,'');
  if(/^(simple|absoluta|cualificada)$/iu.test(s))return [marker('Tipo de mayoría','Mayoría '+s.toLowerCase())];
  const named:Record<string,string>={'dos tercios':'2/3','tres quintos':'3/5','cuatro quintos':'4/5','tres cuartos':'3/4'};
  const f=fractionSegments(named[s.toLowerCase()]||s);
  if(!f||f[0].kind!=='number'||f[2].kind!=='number'||BigInt(f[0].code)>BigInt(f[2].code)||BigInt(f[0].code)===0n)return null;
  return [marker('Tipo de mayoría','Mayoría de'),sep(' '),...f];
}
function timeSegments(input:string):Segment[]|null{
  const m=/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/u.exec(input);
  if(!m||Number(m[1])>23||Number(m[2])>59||(m[3]!==undefined&&Number(m[3])>59))return null;
  return [number('Hora',m[1]),sep(':'),number('Minuto',m[2]),...(m[3]?[sep(':'),number('Segundo',m[3])]:[])];
}
export function parseDatum(mode:GrammarMode,input:string):ParseResult{
  if(input.length>256)return {ok:false,reason:'La entrada supera 256 caracteres.'};
  const text=normalize(input);
  if(!text)return {ok:false,reason:'Introduce un dato del tipo seleccionado.'};
  let segments:Segment[]|null=null;
  const notes:string[]=[];
  switch(mode){
    case 'article':segments=articleSegments(text);break;
    case 'structure':segments=structureSegments(text);break;
    case 'disposition':segments=dispositionSegments(text);break;
    case 'law':segments=lawSegments(text,false);break;
    case 'euLaw':segments=lawSegments(text,true);break;
    case 'date':segments=dateSegments(text);break;
    case 'number':segments=magnitudeSegments(text,true);break;
    case 'duration':
      segments=durationSegments(text);
      if(segments&&/^d[ií]as?$/iu.test(segments[segments.length-1].literal))notes.push('Tipo de días no especificado. No se presupone hábil ni natural; comprueba la norma.');
      if(segments&&segments.some(p=>p.kind==='number'&&p.role.startsWith('Parte decimal')))notes.push('Cantidad fraccionaria: verificar que el supuesto jurídico admite esta unidad.');
      break;
    case 'percentage':{
      const m=/^(.+?)\s*%$/u.exec(text);
      const n=m?magnitudeSegments(m[1],false):null;
      if(n)segments=[...n,sep(' '),marker('Unidad','%')];
      break;
    }
    case 'money':{
      const m=/^(.+?)\s*(?:€|euros?)$/iu.exec(text);
      const n=m?magnitudeSegments(m[1],true):null;
      if(n)segments=[...n,sep(' '),marker('Moneda','€')];
      break;
    }
    case 'fraction':segments=fractionSegments(text);break;
    case 'majority':segments=majoritySegments(text);break;
    case 'time':segments=timeSegments(text);break;
  }
  if(!segments)return {ok:false,reason:'Formato no admitido para este tipo, o valor inválido. Ejemplo: '+(grammarModes.find(m=>m.id===mode)?.example||'')};
  if(mode==='article'||mode==='structure'||mode==='disposition'||mode==='law'||mode==='euLaw')notes.push('Valida la existencia, contenido, vigencia y alcance del precepto en su fuente oficial. El conversor solo comprueba estructura.');
  return {ok:true,value:{mode,original:input,canonical:segments.map(p=>p.literal).join(''),segments,notes}};
}
export function reconstructDatum(value:ParsedDatum,codes:readonly string[]):string|null {
  // Reverse verification: numeric slots are recomputed from words by the caller.
  // Non-numeric roles/markers and the literal presentation belong to the typed plan.
  const slots=value.segments.filter((p):p is Extract<Segment,{kind:'number'}>=>p.kind==='number');
  if(slots.length!==codes.length||slots.some((slot,i)=>slot.code!==codes[i]))return null;
  return value.segments.map(p=>p.literal).join('');
}
