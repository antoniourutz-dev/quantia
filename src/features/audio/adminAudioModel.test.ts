import { describe,it,expect } from 'vitest';
import { audioSlug,audioObjectPath } from './adminAudioModel';
const topic={id:'a',curriculum_key:'GV_ADM_C1_2026',topic_number:2,title:'Tema',status:'published'};
describe('audio filename convention',()=>{
 it('removes accents, ñ, spaces and punctuation without changing the displayed title',()=>{expect(audioSlug('Organización y financiación: España')).toBe('organizacion-y-financiacion-espana');expect(audioObjectPath(topic,'Cómo se formaron las autonomías',2,1,'m4a')).toBe('gv-adm-c1-2026/tema-02/02-como-se-formaron-las-autonomias-v01.m4a');});
 it('rejects invalid extension and numbers',()=>{expect(()=>audioObjectPath(topic,'Título',0,1,'m4a')).toThrow();expect(()=>audioObjectPath(topic,'Título',1,1,'exe')).toThrow();});
});
