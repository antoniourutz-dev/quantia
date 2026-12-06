import { describe,expect,it } from 'vitest';
import { encodePronunciation,encodeWord,phraseToDigits,wordToDigits } from './memoryPhonetics';
import { blocks,candidates,dictionaryEntries } from './memoryModel';
describe('MEM-01, MEM-02',()=>{
  it('preserves every canonical code in both editions, including leading zeroes',()=>{
    for(const version of ['v0.1','v1.0'] as const){
      const entries=dictionaryEntries(version);
      expect(entries).toHaveLength(111);
      expect(new Set(entries.map(e=>e.code)).size).toBe(111);
      for(const entry of entries){
        expect(wordToDigits(entry.word),version+': '+entry.word).toBe(entry.code);
        expect(candidates(entry.code,version)[0]).toBe(entry.word);
        for(const candidate of candidates(entry.code,version))expect(wordToDigits(candidate)).toBe(entry.code);
      }
    }
    const reviewed=dictionaryEntries('v1.0');
    expect(reviewed.filter(e=>e.word!==e.legacyWord)).toHaveLength(13);
    const icons=reviewed.map(e=>e.icon).filter(Boolean);
    expect(new Set(icons).size).toBe(icons.length);
    expect(candidates('18','v0.1')[0]).toBe('tufo');
    expect(candidates('18','v1.0')).toEqual(expect.arrayContaining(['tofu','tufo']));
    expect(candidates('18','v1.0')[0]).toBe('tofu');
    expect(candidates('103','v1.0')[0]).toBe('décimo');
    expect(candidates('123','v1.0')[0]).toBe('dinamo');
    expect(candidates('124','v1.0')[0]).toBe('tenor');
  });
  it('encodes regular cases and exposes ambiguity instead of guessing',()=>{
    for(const [w,code] of [['cena','02'],['casa','70'],['guerra','74'],['guitarra','714'],['pingüino','9272'],['queso','70'],['llave','59'],['yema','53'],['rey','4'],['acción','702'],['xilófono','0582'],['examen','7032'],['México','367'],['éxito','701']])expect(wordToDigits(w),w).toBe(code);
    for(const w of ['gnomo','psicología','exacto','web','hámster','whisky','pizza'])expect(encodeWord(w).status,w).toBe('ambiguous');
    expect(wordToDigits('hoy')).toBeNull();
    expect(encodePronunciation('n o m o')).toMatchObject({status:'ok',code:'23'});
    expect(encodePronunciation('g n o m o')).toMatchObject({status:'ok',code:'723'});
    expect(encodePronunciation('k s')).toMatchObject({status:'ok',code:'70'});
    expect(encodePronunciation('x')).toMatchObject({status:'invalid'});
    expect(encodePronunciation('h')).toMatchObject({status:'ok',code:'6'});
    for(const invalid of ['+toro','toro+','toro++nido','toro..nido','.toro','toro.'])expect(phraseToDigits(invalid),invalid).toBeNull();
  });
  it('composes arbitrary strings without losing leading zeroes or order',()=>{
    for(const version of ['v0.1','v1.0'] as const){
      for(let i=0;i<200;i++){
        const s=(i%2?'00':'0')+String(i*137)+String(999-i);
        const parts=blocks(s,version);
        expect(parts.join('')).toBe(s);
        expect(phraseToDigits(parts.map(p=>candidates(p,version)[0]).join(' + '))).toBe(s);
      }
    }
  });
});
