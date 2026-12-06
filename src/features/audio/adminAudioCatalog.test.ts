import {describe,it,expect} from 'vitest';
import {adminAudioGroups,filterAdminAudioGroups,adminContentPage,adminCurriculumLabel} from './adminAudioCatalog';
import type {AdminAudioEpisode,AdminAudioTopic} from './adminAudioModel';
const topic=(n:number):AdminAudioTopic=>({id:'t'+n,curriculum_key:'gv_adm_c1_2026',topic_number:n,title:n===4?'Organización política y administrativa de Euskadi':'Enunciado oficial '+n,status:'published'});
const ep=(id:string,n:number,status:AdminAudioEpisode['status'],links:string[],version=1):AdminAudioEpisode=>({id,title:'Así funciona el Parlamento Vasco',episode_number:n,version,object_path:id+'.m4a',duration_seconds:60,size_bytes:20,status,study_audio_topic_links:links.map(topic_id=>({topic_id}))});
describe('admin audio catalogue',()=>{
 it('groups by topic including empty topics and sorts by number and version',()=>{
  const groups=adminAudioGroups([topic(4),topic(1)],[ep('a',5,'published',['t4','t4']),ep('b',5,'draft',['t4'],2)]);
  expect(groups.map(g=>g.topic.topic_number)).toEqual([1,4]);expect(groups[0].episodes).toEqual([]);
  expect(groups[1].title).toBe('Instituciones de Euskadi');expect(groups[1].planned).toBe(13);
  expect(groups[1].published).toBe(1);expect(groups[1].drafts).toBe(1);expect(groups[1].episodes.map(e=>e.id)).toEqual(['b','a']);
 });
 it('finds short and official topic titles, episode titles and states',()=>{
  const groups=adminAudioGroups([topic(4),topic(1)],[ep('a',5,'published',['t4'])]);
  expect(filterAdminAudioGroups(groups,'constitucion','')).toHaveLength(1);
  expect(filterAdminAudioGroups(groups,'organizacion politica','')[0].topic.id).toBe('t4');
  expect(filterAdminAudioGroups(groups,'parlamento','published')[0].matches.map(e=>e.id)).toEqual(['a']);
  expect(filterAdminAudioGroups(groups,'','draft')).toHaveLength(0);
  expect(filterAdminAudioGroups(groups,'tema 04','')[0].matches).toHaveLength(1);
 });
 it('keeps pages bounded at hundreds of episodes',()=>{
  expect(adminContentPage(Array.from({length:34},(_,i)=>i),1,12).items).toHaveLength(12);
  expect(adminContentPage(Array.from({length:269},(_,i)=>i),99,20)).toMatchObject({page:14,pages:14});
  expect(adminContentPage([],9,20)).toEqual({page:1,pages:1,items:[]});
  expect(adminCurriculumLabel('gv_adm_c1_2026')).toBe('Gobierno Vasco · Administrativo C1');
 });
});
