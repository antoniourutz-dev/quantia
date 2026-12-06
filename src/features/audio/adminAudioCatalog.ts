import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { episodePlanForTopic, normalizeEpisodeTitle } from './audioEpisodeClassifier';
import type { AdminAudioEpisode, AdminAudioTopic } from './adminAudioModel';

export type AdminAudioGroup={topic:AdminAudioTopic;title:string;episodes:AdminAudioEpisode[];planned:number;published:number;drafts:number;retired:number};
export function adminCurriculumLabel(key:string){
  return ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(key.toLowerCase().replace(/_/g,'-'))?'Gobierno Vasco · Administrativo C1':key.replace(/[_-]/g,' ');
}
export function adminAudioGroups(topics:AdminAudioTopic[],episodes:AdminAudioEpisode[]):AdminAudioGroup[]{
  const groups=new Map<string,AdminAudioGroup>();
  for(const topic of topics)groups.set(topic.id,{topic,title:shortStudyTopicTitle(topic.curriculum_key,topic.topic_number,topic.title),episodes:[],planned:episodePlanForTopic(topic).length,published:0,drafts:0,retired:0});
  for(const ep of episodes){
    for(const id of new Set(ep.study_audio_topic_links.map(l=>l.topic_id))){
      const group=groups.get(id);if(!group)continue;
      group.episodes.push(ep);
      if(ep.status==='published')group.published++;
      else if(ep.status==='draft')group.drafts++;
      else if(ep.status==='retired')group.retired++;
    }
  }
  return [...groups.values()].sort((a,b)=>a.topic.topic_number-b.topic.topic_number||a.topic.id.localeCompare(b.topic.id)).map(g=>({...g,episodes:g.episodes.sort((a,b)=>a.episode_number-b.episode_number||b.version-a.version||a.id.localeCompare(b.id))}));
}
export function filterAdminAudioGroups(groups:AdminAudioGroup[],query:string,status:string){
  const q=normalizeEpisodeTitle(query);
  return groups.flatMap(group=>{
    const n=group.topic.topic_number;
    const topicMatch=!q||normalizeEpisodeTitle(group.title+' '+group.topic.title).includes(q)||q===String(n)||q===String(n).padStart(2,'0')||q==='tema '+n||q==='tema '+String(n).padStart(2,'0');
    const matches=group.episodes.filter(ep=>{
      const number=String(ep.episode_number);
      const episodeMatch=normalizeEpisodeTitle(ep.title).includes(q)||q==='episodio '+number||q==='episodio '+number.padStart(2,'0');
      return (!status||ep.status===status)&&(topicMatch||episodeMatch);
    });
    return matches.length||(!status&&topicMatch)?[{...group,matches}]:[];
  });
}
export function adminContentPage<T>(items:readonly T[],requested:number,size:number){
  const pages=Math.max(1,Math.ceil(items.length/size));const page=Math.max(1,Math.min(pages,requested));
  return {page,pages,items:items.slice((page-1)*size,page*size)};
}
