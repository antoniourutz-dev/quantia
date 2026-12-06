import { describe,expect,it } from 'vitest';
import { grammarModes,parseDatum,reconstructDatum,type GrammarMode } from './memoryGrammar';
import { blocks,candidates,phraseToDigits } from './memoryModel';
const cases:[GrammarMode,string,string,string[]][]=[
  ['article','art. 47.1.e).2º','47.1.e).2.º',['47','1','2']],
  ['article','55.1','55.1',['55','1']],
  ['article','551','551',['551']],
  ['article','152 bis.2.a)','152 bis.2.a)',['152','2']],
  ['article','03','03',['03']],
  ['structure','Título IV > Capítulo II','Título IV > Capítulo II',['4','2']],
  ['structure','Sección 2.ª','Sección 2.ª',['2']],
  ['disposition','Disposición adicional primera','Disposición adicional primera',['1']],
  ['disposition','Disposición transitoria segunda.3','Disposición transitoria segunda.3',['2','3']],
  ['disposition','Disposición derogatoria única','Disposición derogatoria única',[]],
  ['law','Ley 39/2015','Ley 39/2015',['39','2015']],
  ['euLaw','Reglamento (UE) 2016/679','Reglamento (UE) 2016/679',['2016','679']],
  ['date','29/02/2024','29/02/2024',['29','02','2024']],
  ['number','-03,05','-03,05',['03','05']],
  ['number','entre 10 y 15','10–15',['10','15']],
  ['number','55.001','55.001',['55001']],
  ['duration','10 días hábiles','10 días hábiles',['10']],
  ['duration','10 días naturales','10 días naturales',['10']],
  ['duration','hasta 3 meses','≤ 3 meses',['3']],
  ['duration','1 mes','1 mes',['1']],
  ['duration','30 días','30 días',['30']],
  ['duration','10–15 días','10–15 días',['10','15']],
  ['percentage','25,5 %','25,5 %',['25','5']],
  ['fraction','3/5','3/5',['3','5']],
  ['majority','Mayoría de 3/5','Mayoría de 3/5',['3','5']],
  ['majority','mayoría simple','Mayoría simple',[]],
  ['money','1.000,50 €','1.000,50 €',['1000','50']],
  ['time','09:30','09:30',['09','30']],
];
describe('MEM-04 gramática tipada',()=>{
  it('round-trips numeric words and structural markers for all supported modes',()=>{
    expect(new Set(cases.map(c=>c[0])).size).toBe(grammarModes.length);
    for(const [mode,input,canonical,codes] of cases){
      const p=parseDatum(mode,input);
      expect(p.ok,input).toBe(true);
      if(!p.ok)continue;
      expect(p.value.original).toBe(input);
      expect(p.value.canonical,input).toBe(canonical);
      expect(p.value.segments.flatMap(s=>s.kind==='number'?[s.code]:[])).toEqual(codes);
      const decoded=codes.map(code=>phraseToDigits(blocks(code,'v1.0').map(b=>candidates(b,'v1.0')[0]).join(' + '))||'');
      expect(reconstructDatum(p.value,decoded)).toBe(canonical);
      if(codes.length)expect(reconstructDatum(p.value,['999999',...codes.slice(1)])).toBeNull();
    }
  });
  it('keeps roles and units distinct; rejects malformed or ambiguous values',()=>{
    for(const [mode,input] of [['date','29/02/2025'],['date','31/04/2026'],['date','3/5'],['law','3/5'],['law','Ley 2015/39'],['euLaw','Reglamento (UE) 679/2016'],['fraction','3/0'],['majority','4/3'],['structure','Título IIV'],['article','55..1'],['article','47.1.e).f)'],['article','39/2015'],['number','55.1'],['duration','15–10 días'],['duration','3 meses y 10 días'],['duration','10 días lectivos'],['time','24:00']] as [GrammarMode,string][]){
      expect(parseDatum(mode,input).ok,mode+': '+input).toBe(false);
    }
    const plain=parseDatum('duration','10 días');
    if(plain.ok)expect(plain.value.notes[0]).toContain('no especificado');
    else throw Error('plain duration failed');
    const a=parseDatum('article','55.001'),n=parseDatum('number','55.001');
    if(a.ok&&n.ok){
      expect(a.value.mode).not.toBe(n.value.mode);
      expect(a.value.segments.filter(s=>s.kind==='number')).toHaveLength(2);
      expect(n.value.segments.filter(s=>s.kind==='number')).toHaveLength(1);
    }else throw Error('collision case failed');
  });
});
