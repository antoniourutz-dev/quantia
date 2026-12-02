export const MAX_AUDIO_BYTES = 50_000_000;
export type AdminAudioTopic = { id: string; curriculum_key: string; topic_number: number; title: string; status: string };
export type AdminAudioEpisode = { id: string; title: string; episode_number: number; version: number; object_path: string; duration_seconds: number; size_bytes: number; status: 'draft'|'published'|'retired'; study_audio_topic_links: {topic_id:string}[] };
export function audioSlug(value:string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'');
}
export function audioObjectPath(topic:AdminAudioTopic,title:string,number:number,version:number,extension:string) {
  const curriculum=audioSlug(topic.curriculum_key),name=audioSlug(title);
  if(!curriculum||!name||!Number.isInteger(number)||number<1||number>999||!Number.isInteger(version)||version<1||version>999||!['m4a','mp3'].includes(extension)) throw new Error('Revisa título, número, versión y formato.');
  return curriculum+'/tema-'+String(topic.topic_number).padStart(2,'0')+'/'+String(number).padStart(2,'0')+'-'+name+'-v'+String(version).padStart(2,'0')+'.'+extension;
}
export function audioExtension(name:string) { return name.toLowerCase().split('.').pop() ?? ''; }
export async function inspectAudioFile(file:File):Promise<{duration:number;extension:string;mime:string}> {
  const extension=audioExtension(file.name);
  if(!['m4a','mp3'].includes(extension)||file.size<=0||file.size>MAX_AUDIO_BYTES)throw new Error('Selecciona un M4A o MP3 de hasta 50 MB.');
  return new Promise((resolve,reject)=>{
    const el=document.createElement('audio');const url=URL.createObjectURL(file);
    const cleanup=()=>{clearTimeout(timer);el.removeAttribute('src');el.load();URL.revokeObjectURL(url);};
    const fail=()=>{cleanup();reject(new Error('No se pudo leer la duración del audio. Comprueba el archivo.'));};
    const timer=window.setTimeout(fail,15000);
    el.preload='metadata';
    el.onloadedmetadata=()=>{const duration=Math.ceil(el.duration);if(!Number.isFinite(duration)||duration<1){fail();return;}cleanup();resolve({duration,extension,mime:extension==='m4a'?'audio/mp4':'audio/mpeg'});};
    el.onerror=fail;el.src=url;
  });
}
