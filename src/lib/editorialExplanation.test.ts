import { describe, expect, it } from 'vitest';
import { explanationSectionTitle, normalizeExplanation, parseExplanationSections } from './editorialExplanation';

describe('editorial explanation',()=>{
  it('retains the existing sequence and coordinates of traditional editorial text',()=>{
    const source='  Artículo 14.\r\nLa respuesta correcta es B.\r\n⚠️ Ojo de examen: No confundir.\r\n💡 Matiz importante: Excepción.  ';
    const parts=parseExplanationSections(source);
    expect(parts.map(p=>p.kind)).toEqual(['basis','answer','exam','nuance']);
    expect(parts.map(p=>p.text)).toEqual(['Artículo 14.','La respuesta correcta es B.','No confundir.','Excepción.']);
    for(const part of parts)expect(normalizeExplanation(source).slice(part.startIndex,part.endIndex)).toBe(part.text);
  });
  it('only displays examples, distractors and memory rules when supplied',()=>{
    const parts=parseExplanationSections('Fundamento: Norma.\nOtras opciones: A confunde dos reglas.\nEjemplo práctico: Caso.\nPara recordar: Regla.');
    expect(parts.map(p=>p.kind)).toEqual(['basis','distractors','example','memory']);
    expect(parseExplanationSections('Esto es un ejemplo de una regla.').map(p=>p.kind)).toEqual(['key']);
  });
  it('preserves paragraphs, repeated sections and headings without content',()=>{
    expect(parseExplanationSections('Uno.\n\nDos.').map(p=>p.text)).toEqual(['Uno.','Dos.']);
    expect(parseExplanationSections('Ojo de examen: Uno.\nOjo de examen: Dos.').map(p=>p.text)).toEqual(['Uno.','Dos.']);
    expect(parseExplanationSections('Ejemplo:')[0].text).toBe('Ejemplo:');
  });
  it('recognizes explicit Basque headings and localizes only labels',()=>{
    const source='Erantzun zuzena: B.\nAdibidea: Kasu bat.\nGogoratzeko: Araua.';
    const parts=parseExplanationSections(source);
    expect(parts.map(p=>p.kind)).toEqual(['answer','example','memory']);
    expect(parts.map(p=>p.text)).toEqual(['B.','Kasu bat.','Araua.']);
    expect(explanationSectionTitle('example','eu')).toBe('Adibidea');
  });
  it('handles missing text',()=>expect(parseExplanationSections('  ')).toEqual([]));
});
