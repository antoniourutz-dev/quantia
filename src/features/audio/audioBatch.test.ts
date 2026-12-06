import { describe,it,expect } from 'vitest';
import { prepareAudioBatch, getAudioBatchIssues, validateAudioBatch } from './audioBatch';
import { episodePlanForTopic,identifyEpisode } from './audioEpisodeClassifier';
import type { AdminAudioEpisode,AdminAudioTopic } from './adminAudioModel';
const topic:AdminAudioTopic={id:'topic',curriculum_key:'GV_ADM_C1_2026',topic_number:4,title:'Instituciones de Euskadi',status:'published'};
const file=(name:string)=>new File(['test'],name);
const existing:AdminAudioEpisode={id:'a',title:'Así funciona el Parlamento Vasco',episode_number:5,version:1,object_path:'existing.m4a',duration_seconds:10,size_bytes:4,status:'published',study_audio_topic_links:[{topic_id:'topic'}]};
describe('indexed batch audio import',()=>{
 it('uses the original numbering even when files are unordered or only a subset is selected',()=>{
  const rows=prepareAudioBatch([file('Así funciona el Parlamento Vasco.m4a'),file('Departamentos, órganos y altos cargos.m4a'),file('Competencias de Euskadi frente al Estado.mp3')],[],topic);
  expect(rows.map(r=>r.number)).toEqual([2,4,5]);
  expect(rows.every(r=>r.classification==='indexed')).toBe(true);
  expect(validateAudioBatch(rows,topic,[])).toEqual([]);
 });
 it('does not silently allocate a new number to an existing episode',()=>{
  const rows=prepareAudioBatch([file('Así funciona el Parlamento Vasco.m4a')],[existing],topic);
  expect(rows[0].number).toBe(5);expect(rows[0].classification).toBe('review');
  expect(getAudioBatchIssues(rows,topic,[existing]).has(rows[0].id)).toBe(true);
  rows[0].version=2;rows[0].classification='manual';
  expect(validateAudioBatch(rows,topic,[existing])).toEqual([]);
 });
 it('keeps duplicate candidates and conflicting explicit numbers in review',()=>{
  const rows=prepareAudioBatch([file('Así funciona el Parlamento Vasco.m4a'),file('El Parlamento Vasco representación leyes y control.mp3'),file('08 - Así funciona el Parlamento Vasco.m4a')],[],topic);
  expect(rows.map(r=>r.number)).toEqual([5,5,0]);expect(rows.every(r=>r.classification==='review')).toBe(true);
  expect(getAudioBatchIssues(rows,topic,[]).size).toBe(3);
 });
 it('does not assign numbers to generic titles or other curricula without a plan',()=>{
  const rows=prepareAudioBatch([file('Una explicación completa.m4a')],[],topic);
  expect(rows[0].number).toBe(0);
  const other={...topic,curriculum_key:'otra-oposicion'};
  expect(episodePlanForTopic(other)).toHaveLength(0);
  expect(prepareAudioBatch([file('Introducción.mp3')],[],other)[0].number).toBe(0);
  expect(prepareAudioBatch([file('07 - Introducción.mp3')],[],other)[0].number).toBe(7);
 });
 it('blocks invalid files independently and permits processing the rest of the batch',()=>{
  const rows=prepareAudioBatch([file('Así funciona el Parlamento Vasco.m4a'),file('Departamentos órganos y altos cargos.exe')],[],topic);
  const issues=getAudioBatchIssues(rows,topic,[]);
  expect(issues.size).toBe(1);expect(issues.has(rows[0].id)).toBe(true);expect(issues.has(rows[1].id)).toBe(false);
 });
 it('never applies the C1 plan to another topic or curriculum by number alone',()=>{
  expect(episodePlanForTopic({...topic,topic_number:22})).toHaveLength(0);
  expect(identifyEpisode('El Parlamento Vasco',null,episodePlanForTopic(topic)).number).toBe(5);
 });
});
