// MEM-01. Spanish mnemonic convention, not a claim of phonetic equivalence.
export const phoneticVersion = '1.0-proposal';
export const sounds = ['S / Z / C suave','T / D','N / Ñ','M','R / RR','L / LL / Y consonántica','J / CH / G suave','K / Q / C fuerte / G fuerte','F','P / B / V'] as const;
export type Encoding = {status:'ok';code:string;note?:string}|{status:'ambiguous'|'invalid';reason:string};
const normalize=(word:string)=>word.trim().toLocaleLowerCase('es-ES').normalize('NFC');
const vowels='aeiouáéíóúü';
const tokenMap:Record<string,string>={s:'0',z:'0','θ':'0',t:'1',d:'1',n:'2','ñ':'2',m:'3',r:'4',rr:'4',l:'5',ll:'5',y:'5',j:'6',ch:'6',k:'7',g:'7',f:'8',p:'9',b:'9',v:'9',h:'6',sh:'6'};
const knownX:Record<string,{code:string;note:string}>={
  'xilófono':{code:'0582',note:'X inicial = S en esta palabra.'},
  'xenofobia':{code:'0289',note:'X inicial = S en esta palabra.'},
  'examen':{code:'7032',note:'Pronunciación de referencia: k s.'},
  'éxito':{code:'701',note:'Pronunciación de referencia: k s.'},
  'méxico':{code:'367',note:'En este topónimo X = J.'},
  'oaxaca':{code:'67',note:'En este topónimo X = J.'},
  'texas':{code:'160',note:'En este topónimo X = J.'},
};
export function encodePronunciation(input:string):Encoding {
  const tokens=normalize(input).split(/\s+/).filter(Boolean);
  if(!tokens.length||tokens.length>100)return {status:'invalid',reason:'Escribe los sonidos separados por espacios.'};
  let code='';
  for(const token of tokens){
    if(token.length===1&&vowels.includes(token))continue;
    if(!Object.prototype.hasOwnProperty.call(tokenMap,token))return {status:'invalid',reason:'Sonido no admitido: '+token+'. Usa sonidos individuales, no grafías ambiguas.'};
    code+=tokenMap[token];
  }
  return code&&code.length<=32?{status:'ok',code,note:'Pronunciación indicada por el usuario; no es una verificación léxica.'}:{status:'invalid',reason:'No hay consonantes codificables o se supera el límite de 32 cifras.'};
}
export function encodeWord(input:string):Encoding {
  const word=normalize(input);
  if(!word||word.length>80||!/^[a-záéíóúüñ]+$/u.test(word))return {status:'invalid',reason:'Introduce una palabra sin espacios ni signos.'};
  if(Object.prototype.hasOwnProperty.call(knownX,word))return {status:'ok',...knownX[word]};
  if(/^(gn|cn|mn|pn|ps|pt)|[wx]|(?:sh|ph|th|ck|bb|dd|ff|gg|kk|mm|nn|pp|ss|tt|vv|zz)|(?:[^aeiouáéíóúü]y$)|^(?:hámster|hamster|hockey|hándicap|handicap|hit|hacker|hobby|hiphop|hula|hawa)/u.test(word))
    return {status:'ambiguous',reason:'La grafía puede tener distintas pronunciaciones o corresponder a un préstamo. Indica los sonidos explícitamente.'};
  let code='';
  for(let i=0;i<word.length;i++){
    const ch=word[i],next=word[i+1]||'',pair=ch+next;
    if(pair==='ch'||pair==='rr'||pair==='ll'){code+=tokenMap[pair];i++;continue;}
    if(vowels.includes(ch)||ch==='h')continue;
    if(ch==='y'){
      if(i===word.length-1){continue;} // final y vocálica, p. ej. rey; consonant-final cases are flagged above.
      if(next&&vowels.includes(next)){code+='5';continue;}
      return {status:'ambiguous',reason:'Indica si Y tiene valor vocálico o consonántico.'};
    }
    if(ch==='q'){
      if(next!=='u'||!/[eiéí]/u.test(word[i+2]||''))return {status:'ambiguous',reason:'Q fuera de QU ante E/I: indica su pronunciación.'};
      code+='7';i++;continue;
    }
    if(ch==='c'||ch==='g'){
      code+=next&&/[eiéí]/u.test(next)?(ch==='c'?'0':'6'):'7';
      continue;
    }
    if(Object.prototype.hasOwnProperty.call(tokenMap,ch)){code+=tokenMap[ch];continue;}
    return {status:'invalid',reason:'Grafía no admitida: '+ch};
  }
  return code&&code.length<=32?{status:'ok',code}:{status:'invalid',reason:'No hay consonantes codificables o se supera el límite de 32 cifras.'};
}
export function wordToDigits(input:string):string|null {
  const result=encodeWord(input);
  return result.status==='ok'?result.code:null;
}
export function phraseToDigits(input:string):string|null {
  const segments=input.trim().split('.');
  if(!segments.length||segments.length>12)return null;
  const output:string[]=[];
  for(const segment of segments){
    // Each + must join two non-empty word groups; do not silently discard malformed separators.
    if(!segment.trim()||/^\s*\+|\+\s*$|\+\s*\+/u.test(segment))return null;
    const words=segment.trim().split(/[\s+]+/);
    const numbers=words.map(wordToDigits);
    if(numbers.some(n=>n===null))return null;
    const code=numbers.join('');
    if(!code||code.length>32)return null;
    output.push(code);
  }
  return output.join('.');
}
