import type { AppLocale } from './locale';

export type EditorialTone = 'basis' | 'answer' | 'exam' | 'nuance' | 'note' | 'distractors' | 'example' | 'memory';
export type EditorialKind = 'key' | 'basis' | 'development' | 'answer' | 'exam' | 'nuance' | 'distractors' | 'example' | 'memory';

export type ExplanationSection = {
  kind: EditorialKind;
  tone: EditorialTone;
  text: string;
  startIndex: number;
  endIndex: number;
};

const titles: Record<EditorialKind, [string, string]> = {
  key: ['Lectura clave', 'Irakurgai nagusia'],
  basis: ['Fundamento', 'Oinarria'],
  development: ['Desarrollo', 'Garapena'],
  answer: ['Respuesta', 'Erantzuna'],
  exam: ['Ojo de examen', 'Azterketarako oharra'],
  nuance: ['Matiz importante', 'Ñabardura garrantzitsua'],
  distractors: ['Otras opciones', 'Beste aukerak'],
  example: ['Ejemplo', 'Adibidea'],
  memory: ['Para recordar', 'Gogoratzeko'],
};
export const explanationSectionTitle = (kind: EditorialKind, locale: AppLocale) => titles[kind][locale === 'eu' ? 1 : 0];

/** Keep the pre-existing normalized coordinate system for stored highlights. */
export const normalizeExplanation = (source: string) => source.replace(/\r\n/g, '\n').trim();

function section(source: string, start: number, end: number, kind: EditorialKind, prefixEnd = start): ExplanationSection | null {
  let displayStart = prefixEnd;
  while (displayStart < end && /\s/.test(source[displayStart])) displayStart++;
  while (end > start && /\s/.test(source[end - 1])) end--;
  // Never discard a heading without a body.
  if (displayStart >= end && prefixEnd > start) {
    displayStart = start;
    while (displayStart < end && /\s/.test(source[displayStart])) displayStart++;
  }
  if (displayStart >= end) return null;
  const tone: EditorialTone = kind === 'key' || kind === 'development' ? 'note' : kind;
  return { kind, tone, text: source.slice(displayStart, end), startIndex: displayStart, endIndex: end };
}

type Marker = { index: number; prefixEnd: number; kind: EditorialKind };

/** Recognize explicit editorial labels. Never infer missing examples or legal reasoning. */
export function parseExplanationSections(input: string): ExplanationSection[] {
  const source = normalizeExplanation(input);
  if (!source) return [];
  const markers: Marker[] = [];
  // Preserve the legacy answer sentence and the legacy inline exam/nuance markers.
  const patterns: { kind: EditorialKind; pattern: RegExp; strip: boolean }[] = [
    {kind:'answer',pattern:/La\s+respuesta\s+correcta\s+es\b/gi,strip:false},
    {kind:'exam',pattern:/(?:⚠️|⚠|!)?[ \t]*Ojo[ \t]+de[ \t]+examen[ \t]*:/gi,strip:true},
    {kind:'nuance',pattern:/(?:💡|🧠|\*)?[ \t]*Matiz[ \t]+importante[ \t]*:/gi,strip:true},
    // The new labels must be explicit headings at the beginning of a line.
    {kind:'basis',pattern:/^[ \t]*(?:\*\*)?(?:Fundamento(?: jurídico)?|Oinarri(?: juridikoa)?|Oinarria)[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'answer',pattern:/^[ \t]*(?:\*\*)?(?:Respuesta correcta|Erantzun zuzena)[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'distractors',pattern:/^[ \t]*(?:\*\*)?(?:Por qué no las otras opciones|Por qué son incorrectas las otras opciones|Otras opciones|Distractores|Beste aukerak)[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'example',pattern:/^[ \t]*(?:\*\*)?(?:Ejemplo(?: práctico)?|Adibide(?: praktikoa)?|Adibidea)[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'memory',pattern:/^[ \t]*(?:\*\*)?(?:Para recordar|Regla mnemotécnica|Gogoratzeko)[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'exam',pattern:/^[ \t]*(?:\*\*)?Azterketarako oharra[ \t]*:(?:\*\*)?/gim,strip:true},
    {kind:'nuance',pattern:/^[ \t]*(?:\*\*)?Ñabardura garrantzitsua[ \t]*:(?:\*\*)?/gim,strip:true},
  ];
  for (const {kind,pattern,strip} of patterns) {
    for (const m of source.matchAll(pattern)) {
      const index = m.index!;
      markers.push({kind,index,prefixEnd:strip ? index+m[0].length : index});
    }
  }
  markers.sort((a,b)=>a.index-b.index || b.prefixEnd-a.prefixEnd);
  const distinct = markers.filter((m,i)=>i===0 || m.index!==markers[i-1].index);
  // Ignore markers nested inside an already recognized heading.
  const ordered: Marker[]=[];
  for (const marker of distinct) {
    const previous=ordered[ordered.length - 1];
    if (previous && marker.index<previous.prefixEnd) continue;
    ordered.push(marker);
  }
  if (ordered.length===0) {
    const paragraphs=[...source.matchAll(/\S(?:[\s\S]*?\S)?(?=\n[ \t]*\n|$)/g)];
    if (paragraphs.length<=1) return [section(source,0,source.length,'key')!];
    return paragraphs.flatMap((m,i)=>{
      const start=m.index!;
      const part=section(source,start,start+m[0].length,i===0?'basis':'development');
      return part?[part]:[];
    });
  }
  const result:ExplanationSection[]=[];
  const initial=section(source,0,ordered[0].index,'basis');
  if(initial)result.push(initial);
  for(let i=0;i<ordered.length;i++){
    const marker=ordered[i];
    const item=section(source,marker.index,ordered[i+1]?.index??source.length,marker.kind,marker.prefixEnd);
    if(item)result.push(item);
  }
  return result.length?result:[section(source,0,source.length,'key')!];
}
