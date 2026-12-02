import { describe,it,expect } from 'vitest';
import { prepareAudioBatch,validateAudioBatch } from './audioBatch';
import type { AdminAudioEpisode,AdminAudioTopic } from './adminAudioModel';
const topic:AdminAudioTopic={id:'topic',curriculum_key:'GV_ADM_C1_2026',topic_number:2,title:'Tema',status:'published'};
const file=(name:string)=>new File(['test'],name);
const existing:AdminAudioEpisode={id:'a',title:'Anterior',episode_number:1,version:1,object_path:'existing.m4a',duration_seconds:10,size_bytes:4,status:'published',study_audio_topic_links:[{topic_id:'topic'}]};
describe('batch audio import',()=>{
 it('sorts numerically, extracts visible titles and reserves explicit sequence numbers',()=>{
  const rows=prepareAudioBatch([file('10 - Financiación.m4a'),file('2_-_Autonomías.m4a'),file('Introducción.mp3')],[]);
  expect(rows.map(r=>[r.number,r.title])).toEqual([[2,'Autonomías'],[10,'Financiación'],[1,'Introducción']]);
  expect(validateAudioBatch(rows,topic,[])).toEqual([]);
 });
 it('avoids existing sequence numbers and validates manual duplicates',()=>{
  const rows=prepareAudioBatch([file('1 - Nuevo.m4a'),file('2 - Otro.mp3')],[existing]);
  expect(rows.map(r=>r.number)).toEqual([3,2]);
  expect(validateAudioBatch(rows,topic,[existing])).toEqual([]);
  rows[0].number=2;expect(validateAudioBatch(rows,topic,[existing])).toHaveLength(1);
 });
 it('rejects unsupported extensions and permits retry of only unfinished rows',()=>{
  const rows=prepareAudioBatch([file('1 - Audio.m4a'),file('2 - Archivo.exe')],[]);
  rows[0].status='done';expect(validateAudioBatch(rows,topic,[])).toHaveLength(1);
 });
});
