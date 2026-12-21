import { describe,expect,it } from 'vitest';
import { build,finishRows,generate,mistakes,recent,recommended,start,validDraft } from './engine';
import { aptitudes,skills,type Level } from './model';

describe('Entrenamiento original de C1',()=>{
  it('reconstruye los ejercicios y mantiene cuatro alternativas distintas',()=>{
    for(const family of skills) for(const level of [1,2,3] as Level[]) for(let seed=0;seed<140;seed++){
      const ref={family,level,seed};
      const q=build(ref);
      expect(JSON.stringify(q)).not.toMatch(/undefined|NaN/);
      expect(q).toEqual(build(ref));
      expect(new Set(q.options).size).toBe(4);
      if(family!=='reflection')expect(q.options[q.key!]).toBeTruthy();
      if(q.diagram?.kind==='series')expect(q.diagram.values.length).toBeGreaterThan(3);
      if(family==='clock')expect(q.options.every(o=>+o>=0&&+o<720)).toBe(true);
      if(family==='gauge')expect(q.options.every(o=>+o.split('/')[0]<=200)).toBe(true);
      if(family==='domino')expect(q.options.every(o=>/^[0-6]\/[0-6]$/.test(o))).toBe(true);
    }
  });
  it('comprueba las tablas contra las sumas originales',()=>{
    for(let i=0;i<80;i++)for(const level of [1,2,3] as Level[]){
      const q=build({family:'table',seed:i,level});
      if(q.diagram?.kind!=='grid')throw Error('Tabla ausente');
      const rows=q.diagram.rows.slice(1).map(row=>row.slice(1).map(Number));
      const x=rows.findIndex(row=>row.some(Number.isNaN)&&q.text.includes(q.diagram!.kind==='grid'?q.diagram!.rows[rows.indexOf(row)+1][0]:'-'));
      const y=q.diagram.rows[0].findIndex(m=>q.text.endsWith(m+'?'))-1;
      for(let n=0;n<6;n++){
        for(let r=0;r<3;r++)for(let c=0;c<3;c++){
          if(!Number.isNaN(rows[r][c]))continue;
          const missingRow=rows[r][3]-rows[r][(c+1)%3]-rows[r][(c+2)%3];
          const missingCol=rows[3][c]-rows[(r+1)%3][c]-rows[(r+2)%3][c];
          rows[r][c]=Number.isNaN(missingCol)?missingRow:missingCol;
        }
      }
      expect(rows[x][y]).toBe(+q.options[q.key!]);
    }
  });
  it('genera un simulacro de 160 y bloques equilibrados',()=>{
    const refs=generate('mixed',160,2,42);
    expect(aptitudes.map(f=>refs.filter(r=>r.family===f).length)).toEqual([8,16,16,16,32,16,36,20]);
    expect(new Set(generate('mixed',8,3,111).map(r=>r.family)).size).toBe(8);
    expect(recommended([])).toBe('mixed');
  });
  it('nunca persiste ni puntúa el cuestionario personal',()=>{
    const refs=generate('reflection',160,1,77);
    expect(new Set(refs.map(r=>build(r).text)).size).toBe(160);
    const run=start(refs,true);
    expect(run.deadline).toBeNull();
    expect(validDraft(run)).toBe(false);
    expect(finishRows('x',{...run,done:true})).toEqual([]);
  });
  it('mantiene pendientes las omisiones y retira los aciertos al repetir',()=>{
    const run=start(generate('domino',5,1,10),true,1);
    expect(validDraft(run)).toBe(true);
    expect(validDraft({...run,picks:[-2]})).toBe(false);
    const first=finishRows('x',{...run,done:true},20);
    const retry=start(mistakes(first),false);
    const second=finishRows('x',{...retry,done:true,picks:retry.refs.map(r=>build(r).key!)},50);
    expect(mistakes(first)).toHaveLength(5);
    expect(mistakes(recent([...first,...second]))).toEqual([]);
    expect(recent([...second,...second])).toHaveLength(5);
    expect(recommended(first)).toBe('domino');
  });
});
