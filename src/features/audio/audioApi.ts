import { supabase } from '../../lib/supabaseClient';
import { curriculumKeyCandidates } from '../studyTopics/studyTopicsApi';
import type { AudioProgress, Episode } from './audioModel';

type LinkRow = {
  topic_id: string;
  study_topics: { id: string; topic_number: number; title: string };
  study_audio_episodes: Omit<Episode, 'topicId' | 'topicNumber' | 'topicTitle'>;
};

const PAGE_SIZE=500;
export async function listAudioEpisodes(curriculum: string): Promise<Episode[]> {
  const rows:LinkRow[]=[];
  for(let offset=0;;offset+=PAGE_SIZE){
    const { data, error } = await supabase.from('study_audio_topic_links')
      .select('topic_id,study_topics!inner(id,topic_number,title,curriculum_key),study_audio_episodes!inner(id,title,object_path,duration_seconds,version,episode_number)')
      .in('study_topics.curriculum_key', curriculumKeyCandidates(curriculum))
      .eq('study_audio_episodes.status', 'published')
      .order('topic_id').order('episode_id').range(offset,offset+PAGE_SIZE-1);
    if(error)throw error;
    const batch=(data??[]) as unknown as LinkRow[];
    rows.push(...batch);
    if(batch.length<PAGE_SIZE)break;
  }
  return rows.map(row=>({...row.study_audio_episodes,topicId:row.topic_id,topicNumber:row.study_topics.topic_number,topicTitle:row.study_topics.title})).sort((a,b)=>a.topicNumber-b.topicNumber||a.episode_number-b.episode_number||a.id.localeCompare(b.id));
}
export async function listAudioProgress(userId: string): Promise<AudioProgress[]> {
  const rows:AudioProgress[]=[];
  for(let offset=0;;offset+=PAGE_SIZE){
    const {data,error}=await supabase.from('user_audio_progress')
      .select('episode_id,position_seconds,completed,updated_at').eq('user_id',userId)
      .order('episode_id').range(offset,offset+PAGE_SIZE-1);
    if(error)throw error;
    const batch=(data??[]) as AudioProgress[];
    rows.push(...batch);
    if(batch.length<PAGE_SIZE)break;
  }
  return rows;
}

export async function getAudioUrl(path: string) {
  const {data,error} = await supabase.storage.from('kuantia-audio').createSignedUrl(path,3600);
  if (error || !data?.signedUrl) throw error ?? new Error('Audio no disponible');
  return data.signedUrl;
}

export async function saveAudioProgress(userId: string, progress: AudioProgress) {
  // The RPC rejects stale writes from another device using a server-side timestamp comparison.
  const {error} = await supabase.rpc('save_study_audio_progress', {
    p_episode: progress.episode_id,
    p_position: progress.position_seconds,
    p_completed: progress.completed,
    p_updated_at: progress.updated_at,
  });
  if (error) throw error;
  void userId; // caller scopes local storage; RPC derives identity from auth.uid().
}
