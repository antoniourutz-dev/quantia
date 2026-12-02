import {describe,it,expect} from 'vitest';
import {groupAudioTopics,filterAudioTopics,latestUnfinishedAudio,audioPage} from './audioLibraryModel';
import type {Episode,AudioProgress} from './audioModel';
const ep=(id:string,n:number,title:string):Episode=>({id,title,topicId:'t'+n,topicNumber:n,topicTitle:n===2?'Organización territorial':'Constitución',episode_number:1,version:1,duration_seconds:100,object_path:id+'.m4a'});
const episodes=[ep('b',2,'Autonomías'),ep('a',1,'Derechos'),{...ep('c',2,'Financiación'),episode_number:2}];
const progress:Record<string,AudioProgress>={b:{episode_id:'b',completed:false,position_seconds:50,updated_at:'2026-12-01T10:00:00Z'},c:{episode_id:'c',completed:true,position_seconds:100,updated_at:'2026-12-02T10:00:00Z'}};
describe('Audio library',()=>{
 it('uses the same short C1 titles as tests, retaining official title search and other curricula',()=>{
  const group=groupAudioTopics([{...episodes[0],topicTitle:'La organización territorial del Estado. Las comunidades autónomas'}],{},'gv_adm_c1_2026');
  expect(group[0].title).toBe('Organización territorial del Estado');
  expect(filterAudioTopics(group,'comunidades autonomas','all',{})).toHaveLength(1);
  expect(groupAudioTopics(episodes,{},'otra-oposicion')[1].title).toBe('Organización territorial');
 });
 it('groups numerically and computes progress',()=>{const groups=groupAudioTopics(episodes,progress);expect(groups.map(g=>g.number)).toEqual([1,2]);expect(groups[1].percent).toBe(75);expect(groups[1].completed).toBe(1);});
 it('searches accent-insensitively and filters individual episodes',()=>{const groups=groupAudioTopics(episodes,progress);expect(filterAudioTopics(groups,'autonomias','all',progress)[0].matches.map(e=>e.id)).toEqual(['b']);expect(filterAudioTopics(groups,'tema 02','completed',progress)[0].matches.map(e=>e.id)).toEqual(['c']);expect(filterAudioTopics(groups,'','unstarted',progress)[0].id).toBe('t1');});
 it('resumes unfinished audio and bounds page indices',()=>{expect(latestUnfinishedAudio(episodes,progress)?.id).toBe('b');expect(audioPage(Array.from({length:34},(_,i)=>i),4,12)).toEqual({page:3,pages:3,items:[24,25,26,27,28,29,30,31,32,33]});});
});
