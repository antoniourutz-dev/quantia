import { audioExtension, audioObjectPath, MAX_AUDIO_BYTES, type AdminAudioEpisode, type AdminAudioTopic } from './adminAudioModel';
export type BatchRow={id:string;file:File;title:string;number:number;version:number;status:'pending'|'processing'|'done'|'error'|'draft';detail:string};
function parseName(file:File){
  const base=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim();
  const match=base.match(/^(\d{1,3})(?:\s*[-.]\s*|\s+)(.+)$/);
  return {title:(match?.[2]??base).replace(/\s+/g,' ').trim(),number:match?Number(match[1]):null};
}
export function prepareAudioBatch(files:File[],existing:AdminAudioEpisode[]):BatchRow[]{
  const used=new Set(existing.map(ep=>ep.episode_number));
  const sorted=[...files].sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true,sensitivity:'base'}));
  const reserved=new Set(sorted.map(f=>parseName(f).number).filter((n):n is number=>n!==null&&n>0&&!used.has(n)));
  return sorted.map((file,i)=>{
    const parsed=parseName(file);
    let number=parsed.number??0;
    if(number<=0||used.has(number)){number=1;while(used.has(number)||reserved.has(number))number++;}
    used.add(number);reserved.delete(number);
    return {id:String(i),file,title:parsed.title,number,version:1,status:'pending',detail:''};
  });
}
export function validateAudioBatch(rows:BatchRow[],topic:AdminAudioTopic,existing:AdminAudioEpisode[]):string[]{
  const errors:string[]=[];
  const keys=new Set(existing.map(ep=>ep.episode_number+':'+ep.version));
  const paths=new Set(existing.map(ep=>ep.object_path));
  for(const row of rows){
    if(row.status==='done'||row.status==='draft'||row.status==='processing')continue;
    const label=row.file.name;
    const ext=audioExtension(label);
    if(row.file.size<=0||row.file.size>MAX_AUDIO_BYTES){errors.push(label+': tamaño no permitido.');continue;}
    try{
      const path=audioObjectPath(topic,row.title,row.number,row.version,ext);
      const key=row.number+':'+row.version;
      if(keys.has(key)||paths.has(path))errors.push(label+': número y versión o ruta ya existentes.');
      keys.add(key);paths.add(path);
    }catch{errors.push(label+': revisa título, orden, versión y extensión.');}
  }
  return errors;
}
