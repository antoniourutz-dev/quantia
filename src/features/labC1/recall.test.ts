import { describe,expect,it } from 'vitest';
import { parseRepasoCards } from '../studyTopics/RepasoCards';
import { dueCards,readRecall,scheduleCard,recallKey } from './recall';
import { scope,clearLocal } from './progress';
import { allowed } from './guard';

describe('C1 · recuperación activa',()=>{
  it('incluye secciones y reglas de varias líneas sin arrastrar el siguiente capítulo',()=>{
    const cards=parseRepasoCards([
      '## Las 2 reglas esenciales','### Grupo A','1. **Rango:** Orden.',
      '### Grupo B','2. **Lista:**','   - Uno','   - Dos','## Más','3. **Fuera:** No.',
    ].join('\n'));
    expect(cards).toEqual([{id:'1',front:'Rango',back:'Orden.'},{id:'2',front:'Lista',back:'- Uno\n- Dos'}]);
  });
  it('no adelanta la consolidación por repetir el mismo día y vuelve a pedir los olvidos',()=>{
    const day=86400000;
    let state=scheduleCard(undefined,true,0);
    expect(state.next).toBe(day);
    expect(scheduleCard(state,true,500)).toEqual(state);
    for(const n of [3,7,14,14]){
      const before=state.next;
      state=scheduleCard(state,true,before);
      expect(state.next-before).toBe(n*day);
    }
    const fail=scheduleCard(state,false,1000);
    expect(fail.next).toBe(601000);
    const topics=[{number:4,id:'h',title:'Ejemplo',resources:[{id:'current',kind:'repaso',version:'1',title:'Ficha'}]}];
    expect(dueCards(topics,{'current:1':fail,'retired:4':fail},600000)).toEqual([]);
    expect(dueCards(topics,{'current:1':fail,'retired:4':fail},601000)).toEqual([4]);
  });
  it('separa cuentas, elimina los datos del laboratorio y conserva los de la aplicación',()=>{
    const id=scope('abc');
    const others=['kuantia.audio.v1:abc:ep1','kuantia.audio.v1:'+id+'2:ep1','quantia.memory.dictionary.abc'];
    const trial=['kuantia.audio.v1:'+id+':ep1','kuantia.study.pending:'+id+':p:v','quantia.memory.dictionary.'+id,
      'quantia.memory.v01.'+id,'kuantia.lab.marks.'+id,'kuantia.lab.read.'+id];
    for(const k of [...others,...trial])localStorage.setItem(k,'sample');
    localStorage.setItem(recallKey('abc'),JSON.stringify({'v:1':{step:1,next:1500}}));
    expect(readRecall('abc2')).toEqual({});
    expect(readRecall('abc')['v:1'].next).toBe(1500);
    clearLocal('abc');
    for(const k of others){expect(localStorage.getItem(k)).toBe('sample');localStorage.removeItem(k);}
    for(const k of trial)expect(localStorage.getItem(k)).toBeNull();
    expect(readRecall('abc')).toEqual({});
  });
  it('solo permite solicitar una URL de escucha y la consulta de permiso',()=>{
    const origin='https://mock.supabase.co';
    const ok=(p:string,m='POST')=>allowed(origin,new URL(p,origin),m);
    const sign='/storage/v1/object/sign/';
    expect(ok(sign+'kuantia-audio/c1/t1/p1.m4a')).toBe(true);
    expect(ok('/rest/v1/rpc/kuantia_feature_enabled')).toBe(true);
    for(const path of ['other/c1/t1/p1.m4a','kuantia-audio/','kuantia-audio/c1/t1/test.js',
      'kuantia-audio/c1/t1/p1.m4a?download=1','kuantia-audio/c1/t1/a%2Fb.m4a'])expect(ok(sign+path)).toBe(false);
    for(const path of ['save_study_audio_progress','save_user_study_progress','update_feature'])
      expect(ok('/rest/v1/rpc/'+path)).toBe(false);
    expect(ok('/rest/v1/user_study_annotations')).toBe(false);
    expect(ok('/rest/v1/user_audio_progress')).toBe(false);
    expect(ok('/rest/v1/user_audio_progress','GET')).toBe(true);
  });
});
