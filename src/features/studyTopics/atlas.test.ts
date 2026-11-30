import { describe,it,expect } from 'vitest';
import { parseStudyAtlas } from './atlas';
const expected={topicId:'2c49b702-8810-48d3-9d63-44c3c09b2328',topicCode:'GV-ADM-C1-2026-T01'};
const valid=()=>({schema_version:'1.0.0',curriculum_key:'gv_adm_c1_2026',topic_id:expected.topicId,topic_code:expected.topicCode,source:{document_id:expected.topicId,version_id:expected.topicId,version:'1.5',body_sha256:'a'.repeat(64),legal_url:'https://www.boe.es/'},atlas_version:'0.2',status:'draft',coverage:'partial',sheets:[{id:'T01-ESK-001',title:'Ejemplo',objective:'Distinguir',priority:'A',rules:[{anchor:'T01-E01-R010',article:'53.1'}],blocks:[{type:'table',columns:['A','B'],rows:[['x','y']]}],recall:[{question:'Pregunta',answer:'Respuesta'}]}]});
describe('parseStudyAtlas',()=>{
 it('accepts valid data',()=>expect(parseStudyAtlas(valid(),expected)).not.toBeNull());
 it('rejects an invalid table',()=>{const a=valid();a.sheets[0].blocks[0].rows=[['x']];expect(parseStudyAtlas(a,expected)).toBeNull()});
 it('rejects duplicate sheets',()=>{const a=valid();a.sheets.push(a.sheets[0]);expect(parseStudyAtlas(a,expected)).toBeNull()});
 it('rejects cross-topic data',()=>expect(parseStudyAtlas(valid(),{...expected,topicCode:'GV-ADM-C1-2026-T02'})).toBeNull());
 it('rejects unknown schema',()=>expect(parseStudyAtlas({...valid(),schema_version:'2.0.0'},expected)).toBeNull());
 it('rejects unsafe source URL',()=>{const a=valid();a.source.legal_url='javascript:alert(1)';expect(parseStudyAtlas(a,expected)).toBeNull()});
});
