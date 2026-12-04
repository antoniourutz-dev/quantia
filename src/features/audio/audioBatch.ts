import { audioExtension, audioObjectPath, MAX_AUDIO_BYTES, type AdminAudioEpisode, type AdminAudioTopic } from './adminAudioModel';
import { episodePlanForTopic, identifyEpisode, normalizeEpisodeTitle } from './audioEpisodeClassifier';
export type BatchRow={id:string;file:File;title:string;number:number;version:number;classification:'indexed'|'numbered'|'review'|'manual';classificationDetail:string;status:'pending'|'processing'|'done'|'error'|'draft';detail:string};
function parseName(file:File){
  const base=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').replace(/\s*\(\d+\)\s*$/,'').trim();
  const match=base.match(/^(\d{1,3})(?:\s*[-.]\s*|\s+)(.+)$/);
  return {title:(match?.[2]??base).replace(/\s+/g,' ').trim(),number:match?Number(match[1]):null};
}
export function prepareAudioBatch(files:File[],existing:AdminAudioEpisode[],topic?:AdminAudioTopic):BatchRow[]{
  const plan=topic?episodePlanForTopic(topic):[];
  const rows:BatchRow[]=files.map((file,i)=>{
    const parsed=parseName(file);
    const id=identifyEpisode(parsed.title,parsed.number,plan);
    const occupied=id.number>0&&existing.some(ep=>ep.episode_number===id.number);
    return {id:String(i),file,title:parsed.title,number:id.number,version:1,classification:occupied?'review':id.classification,classificationDetail:occupied?id.detail+'. Este número ya existe; revisa el catálogo antes de crear otra versión.':id.detail,status:'pending',detail:''};
  });
  const counts=new Map<number,number>();
  rows.forEach(row=>{if(row.number>0)counts.set(row.number,(counts.get(row.number)??0)+1);});
  return rows.map(row=>row.number>0&&(counts.get(row.number)??0)>1?{...row,classification:'review' as const,classificationDetail:row.classificationDetail+'. Varios archivos apuntan a este episodio; revisa ambos.'}:row).sort((a,b)=>(a.number||1000)-(b.number||1000)||a.file.name.localeCompare(b.file.name,'es',{numeric:true,sensitivity:'base'}));
}
export function getAudioBatchIssues(rows:BatchRow[],topic:AdminAudioTopic,existing:AdminAudioEpisode[]):Map<string,string[]>{
  const issues=new Map<string,string[]>();
  const add=(id:string,message:string)=>issues.set(id,[...(issues.get(id)??[]),message]);
  const active=rows.filter(row=>row.status==='pending'||row.status==='error');
  const reserved=rows.filter(row=>row.status==='done'||row.status==='draft'||row.status==='processing');
  const plan=episodePlanForTopic(topic);
  for(const row of active){
    if(row.classification==='review')add(row.id,'Confirma el número del episodio.');
    if(plan.length&&!plan.some(ep=>ep.number===row.number))add(row.id,'Selecciona un episodio del índice.');
    if(row.file.size<=0||row.file.size>MAX_AUDIO_BYTES)add(row.id,'Tamaño no permitido.');
    try{
      const path=audioObjectPath(topic,row.title,row.number,row.version,audioExtension(row.file.name));
      if(existing.some(ep=>ep.episode_number===row.number&&ep.version===row.version||ep.object_path===path))add(row.id,'Este episodio y versión o ruta ya existen.');
      if(existing.some(ep=>ep.episode_number!==row.number&&normalizeEpisodeTitle(ep.title)===normalizeEpisodeTitle(row.title)))add(row.id,'Este título ya está registrado con otro número. Revisa el catálogo.');
      if(reserved.some(other=>other.number===row.number&&other.version===row.version))add(row.id,'El episodio ya se procesó en este lote.');
      if(active.some(other=>other.id!==row.id&&(other.number===row.number||normalizeEpisodeTitle(other.title)===normalizeEpisodeTitle(row.title))))add(row.id,'Otro archivo del lote apunta al mismo episodio o tiene el mismo título.');
    }catch{add(row.id,'Revisa el título, número, versión y extensión.');}
  }
  return issues;
}
export function validateAudioBatch(rows:BatchRow[],topic:AdminAudioTopic,existing:AdminAudioEpisode[]):string[]{
  const issues=getAudioBatchIssues(rows,topic,existing);
  return rows.flatMap(row=>(issues.get(row.id)??[]).map(issue=>row.file.name+': '+issue));
}
