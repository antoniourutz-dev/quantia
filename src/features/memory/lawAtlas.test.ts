import { describe, expect, it } from 'vitest';
import { atlasCoverage, atlasCurriculum, filterAtlas, jurisdictions, laws, topicOptions } from './lawAtlas';
describe('atlas de legislación C1',()=>{
  it('cubre los 34 temas con referencias identificables y oficiales',()=>{
    expect(atlasCurriculum).toBe('gv_adm_c1_2026');
    expect(topicOptions.map(t=>t.number)).toEqual(Array.from({length:34},(_,i)=>i+1));
    expect(atlasCoverage).toBe(34);
    expect(laws.length).toBeGreaterThan(50);
    expect(new Set(laws.map(l=>l.id)).size).toBe(laws.length);
    expect(new Set(laws.map(l=>l.scene)).size).toBe(laws.length);
    expect(new Set(laws.map(l=>l.icon)).size).toBe(laws.length);
    for(const l of laws){
      expect(jurisdictions).toContain(l.jurisdiction);
      expect(['www.boe.es','www.euskadi.eus','eur-lex.europa.eu']).toContain(new URL(l.url).hostname);
      expect([...l.primaryTopics,...l.supportTopics].every(n=>n>=1&&n<=34)).toBe(true);
      expect(l.primaryTopics.some(n=>l.supportTopics.includes(n))).toBe(false);
    }
    for(const t of topicOptions)expect(filterAtlas('',t.number,'all','all').length).toBeGreaterThan(0);
  });
  it('preserva las tres anclas originales y filtra por tema, ámbito y apoyo',()=>{
    expect(laws.slice(0,3).map(l=>[l.id,l.scene])).toEqual([['CE','Palacio constitucional'],['LPAC','Oficina de trámites'],['LRJSP','Sede de gobierno']]);
    expect(filterAtlas('empleo publico',17,'Euskadi','primary').map(l=>l.id)).toContain('LEPV');
    expect(filterAtlas('euskera',8,'Euskadi','primary').map(l=>l.id)).toContain('D19');
    expect(filterAtlas('',3,'Unión Europea','primary').map(l=>l.id)).toEqual(['TUE','TFUE']);
    expect(filterAtlas('',13,'all','primary')).toEqual([]);
    expect(filterAtlas('',13,'all','support').map(l=>l.id)).toContain('PRL');
    expect(filterAtlas('no-such-law',0,'all','all')).toEqual([]);
    expect(laws.find(l=>l.id==='D19')?.caution).toContain('NV08-02');
    expect(laws.find(l=>l.id==='TRANSP_EUS')?.caution).toContain('Gardena');
  });
});
