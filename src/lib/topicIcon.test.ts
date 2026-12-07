import { describe, expect, it } from 'vitest';
import { resolveTopicIcon } from './topicIcon';
import { shortStudyTopicTitle } from './studyTopicTitles';

describe('semantic topic icons',()=>{
  it('uses 34 different keys for the 34 canonical C1 topics',()=>{
    const keys=Array.from({length:34},(_,i)=>resolveTopicIcon(shortStudyTopicTitle('gv_adm_c1_2026',i+1,'')));
    expect(keys).not.toContain('book');
    expect(new Set(keys).size).toBe(34);
  });
  it('uses the meaning, not the ordinal, and accepts translated and accented labels',()=>{
    expect(resolveTopicIcon('Tema 1 · Constitución Española')).toBe('constitution');
    expect(resolveTopicIcon('Tema 1 · Instalaciones eléctricas')).toBe('electricity');
    expect(resolveTopicIcon('Tema 6 · Contratación pública')).toBe('procurement');
    expect(resolveTopicIcon('Gai 6 · Berdintasuna')).toBe('equality');
    expect(resolveTopicIcon('Tema 3: Protección de datos')).toBe('privacy');
    expect(resolveTopicIcon('Tema 4 · Prevención de riesgos laborales')).toBe('safety');
    expect(resolveTopicIcon('Tema 99')).toBe('book');
  });
});
