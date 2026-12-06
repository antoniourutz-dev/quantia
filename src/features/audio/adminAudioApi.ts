import { supabase } from '../../lib/supabaseClient';
import type { AdminAudioEpisode, AdminAudioTopic } from './adminAudioModel';
import type { SanitizedAudio } from './audioSanitizer';

const PAGE_SIZE=500;
async function loadTopics(){
  const rows:AdminAudioTopic[]=[];
  for(let offset=0;;offset+=PAGE_SIZE){
    const {data,error}=await supabase.from('study_topics').select('id,curriculum_key,topic_number,title,status').order('curriculum_key').order('topic_number').order('id').range(offset,offset+PAGE_SIZE-1);
    if(error)throw error;
    const batch=(data??[]) as AdminAudioTopic[];rows.push(...batch);
    if(batch.length<PAGE_SIZE)return rows;
  }
}
async function loadEpisodes(){
  const rows:AdminAudioEpisode[]=[];
  for(let offset=0;;offset+=PAGE_SIZE){
    const {data,error}=await supabase.from('study_audio_episodes').select('id,title,episode_number,version,object_path,duration_seconds,size_bytes,status,study_audio_topic_links(topic_id)').order('episode_number').order('version',{ascending:false}).order('id').range(offset,offset+PAGE_SIZE-1);
    if(error)throw error;
    const batch=(data??[]) as AdminAudioEpisode[];rows.push(...batch);
    if(batch.length<PAGE_SIZE)return rows;
  }
}
export async function loadAdminAudio(){
  const [topics,episodes]=await Promise.all([loadTopics(),loadEpisodes()]);
  return {topics,episodes};
}
export async function registerAudioDraft(args:{topicId:string;title:string;number:number;version:number;path:string;duration:number;size:number}){
  const {data,error}=await supabase.rpc('admin_register_audio_draft',{p_topic:args.topicId,p_title:args.title,p_number:args.number,p_version:args.version,p_path:args.path,p_duration:args.duration,p_size:args.size});
  if(error)throw error;
  return String(data);
}
export async function uploadAdminAudio(path:string,clean:SanitizedAudio){
  const { isVerifiedAudio } = await import('./audioSanitizer');
  if(!isVerifiedAudio(clean))throw new Error('El archivo no ha superado la limpieza y verificación.');
  const {error}=await supabase.storage.from('kuantia-audio').upload(path,clean.file,{contentType:clean.mime,upsert:false,cacheControl:'3600'});
  if(error)throw error;
}
export async function setAdminAudioStatus(id:string,status:AdminAudioEpisode['status']){
  const {error}=await supabase.rpc('admin_set_audio_status',{p_episode:id,p_status:status});if(error)throw error;
}
