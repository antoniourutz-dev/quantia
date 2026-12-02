import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';
import { boundPosition, type Episode, type AudioProgress } from './audioModel';
export type ListenFilter='all'|'started'|'unstarted'|'completed';
type ProgressMap=Record<string,AudioProgress>;
export type AudioTopicGroup={id:string;number:number;title:string;officialTitle:string;episodes:Episode[];totalSeconds:number;completed:number;percent:number};
export function groupAudioTopics(episodes:Episode[],progress:ProgressMap,curriculum=''):AudioTopicGroup[]{
  const groups=new Map<string,AudioTopicGroup>();
  for(const ep of episodes){
    let group=groups.get(ep.topicId);
    if(!group){group={id:ep.topicId,number:ep.topicNumber,title:shortStudyTopicTitle(curriculum,ep.topicNumber,ep.topicTitle),officialTitle:ep.topicTitle,episodes:[],totalSeconds:0,completed:0,percent:0};groups.set(ep.topicId,group);}
    if(group.episodes.some(e=>e.id===ep.id))continue;
    group.episodes.push(ep);group.totalSeconds+=ep.duration_seconds;if(progress[ep.id]?.completed)group.completed++;
  }
  return Array.from(groups.values()).sort((a,b)=>a.number-b.number||a.id.localeCompare(b.id)).map(g=>({...g,episodes:g.episodes.sort((a,b)=>a.episode_number-b.episode_number||a.id.localeCompare(b.id)),percent:g.totalSeconds?Math.round(g.episodes.reduce((sum,e)=>sum+(progress[e.id]?.completed?e.duration_seconds:boundPosition(progress[e.id]?.position_seconds??0,e.duration_seconds)),0)/g.totalSeconds*100):0}));
}
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
export function filterAudioTopics(groups:AudioTopicGroup[],query:string,status:ListenFilter,progress:ProgressMap){
  const q=normalize(query);
  return groups.flatMap(group=>{
    const topicMatch=!q||normalize(group.title).includes(q)||normalize(group.officialTitle).includes(q)||q===String(group.number)||q===String(group.number).padStart(2,'0')||q==='tema '+group.number||q==='tema '+String(group.number).padStart(2,'0');
    const matches=group.episodes.filter(e=>{
      const p=progress[e.id];
      const match=status==='all'||(status==='completed'?!!p?.completed:status==='started'?!!p&&!p.completed&&p.position_seconds>0:!p?.completed&&!(p&&p.position_seconds>0));
      return match&&(topicMatch||normalize(e.title).includes(q));
    });
    return matches.length?[{...group,matches}]:[];
  });
}
export function latestUnfinishedAudio(episodes:Episode[],progress:ProgressMap):Episode|undefined{
  return episodes.filter(e=>{const p=progress[e.id];return !!p&&!p.completed&&p.position_seconds>0&&p.position_seconds<e.duration_seconds-1;}).sort((a,b)=>progress[b.id].updated_at.localeCompare(progress[a.id].updated_at))[0];
}
export function audioPage<T>(items:T[],requested:number,size:number){
  const pages=Math.max(1,Math.ceil(items.length/size));const page=Math.max(1,Math.min(pages,requested));
  return {page,pages,items:items.slice((page-1)*size,page*size)};
}
