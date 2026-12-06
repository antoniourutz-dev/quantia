import { describe, expect, it } from 'vitest';
import { blocks,candidates,entries,parseReference,phraseToDigits,wordToDigits } from './memoryModel';

describe('OPE MEMORIA code',()=>{
  it('covers 0–9, 00–99 and 152 with reversible canonical words',()=>{
    expect(entries).toHaveLength(111);
    expect(new Set(entries.map(e=>e.code)).size).toBe(111);
    for(const entry of entries) {
      expect(wordToDigits(entry.word),entry.word).toBe(entry.code);
      expect(candidates(entry.code)[0]).toBe(entry.word);
    }
  });
  it('supports Spanish sounds and rejects ambiguous cases',()=>{
    expect(wordToDigits('toro')).toBe('14');
    expect(wordToDigits('sierra')).toBe('04');
    expect(wordToDigits('chucho')).toBe('66');
    expect(wordToDigits('gema')).toBe('63');
    expect(wordToDigits('cena')).toBe('02');
    expect(wordToDigits('gnomo')).toBeNull();
    expect(wordToDigits('llama')).toBe('53');
    expect(wordToDigits('xyz')).toBeNull();
    expect(wordToDigits('aeiou')).toBeNull();
    expect(candidates('152')).toContain('telón');
  });
  it('keeps reference structure, leading zeroes, and arbitrary blocks',()=>{
    expect(parseReference('55.1')).toEqual([{kind:'Artículo',value:'55'},{kind:'Apartado',value:'1'}]);
    expect(parseReference('152 bis.2.a)')).toEqual([{kind:'Artículo',value:'152'},{kind:'Sufijo',value:'bis'},{kind:'Apartado',value:'2'},{kind:'Letra',value:'a'}]);
    expect(parseReference('55.1')).not.toEqual(parseReference('551'));
    expect(parseReference('39/2015')).toBeNull();
    expect(blocks('103')).toEqual(['1','03']);
    expect(blocks('00021').join('')).toBe('00021');
    expect(blocks('152')).toEqual(['152']);
    expect(phraseToDigits('lila.té')).toBe('55.1');
    expect(phraseToDigits('té + sima')).toBe('103');
    expect(phraseToDigits('seta')).toBe('01');
    expect(phraseToDigits('lila.')).toBeNull();
  });
});
