import {c1EpisodePlan} from './c1EpisodePlan';
import type {AdminAudioTopic} from './adminAudioModel';

export type PlannedEpisode={number:number;title:string};
export type Identification={number:number;classification:'indexed'|'numbered'|'review';detail:string};
const stop=new Set('a al ante bajo con contra de del desde durante e el ella en entre es esta este esto hacia hasta la las lo los o para por que se sin sobre su sus un una unos unas y como asi funciona funcionan explicacion explicado explicada guia claves entender descubre episodio audio podcast capitulo'.split(' '));
export function normalizeEpisodeTitle(title:string){
  return title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
function tokens(title:string){
  return [...new Set(normalizeEpisodeTitle(title).split(' ').filter(t=>t.length>1&&!stop.has(t)))];
}
export function episodePlanForTopic(topic:AdminAudioTopic):readonly PlannedEpisode[]{
  const key=topic.curriculum_key.trim().toLowerCase().replace(/_/g,'-');
  return ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(key)?c1EpisodePlan[topic.topic_number]??[]:[];
}
export function identifyEpisode(title:string,explicitNumber:number|null,plan:readonly PlannedEpisode[]):Identification{
  if(!plan.length)return explicitNumber!==null&&explicitNumber>0&&explicitNumber<=999
    ?{number:explicitNumber,classification:'numbered',detail:'Número indicado en el archivo; tema sin índice.'}
    :{number:0,classification:'review',detail:'Sin índice para este tema. Elige el número del episodio.'};
  const query=tokens(title);
  const indexed=plan.map(ep=>({ep,words:tokens(ep.title)}));
  const exact=plan.filter(ep=>normalizeEpisodeTitle(ep.title)===normalizeEpisodeTitle(title));
  const weight=(word:string)=>1+Math.log((plan.length+1)/(1+indexed.filter(row=>row.words.includes(word)).length));
  const total=(words:string[])=>words.reduce((sum,w)=>sum+weight(w),0);
  const ranked=indexed.map(({ep,words})=>{
    const shared=query.filter(w=>words.includes(w));
    const overlap=total(shared);
    const precision=overlap/Math.max(1,total(query));
    const coverage=overlap/Math.max(1,total(words));
    return {ep,precision,coverage,shared:shared.length,score:0.7*precision+0.3*coverage};
  }).sort((a,b)=>b.score-a.score||a.ep.number-b.ep.number);
  const best=ranked[0];
  const strong=exact.length===1?exact[0]:exact.length===0&&best.shared>=2&&best.precision>=0.72&&best.coverage>=0.35&&best.score>=0.62&&best.score-(ranked[1]?.score??0)>=0.18?best.ep:undefined;
  if(explicitNumber!==null){
    const named=plan.find(ep=>ep.number===explicitNumber);
    if(!named)return {number:0,classification:'review',detail:'El número del archivo no está en el índice.'};
    if(strong&&strong.number!==explicitNumber)return {number:0,classification:'review',detail:'El número del archivo ('+explicitNumber+') no coincide con el título (posible episodio '+strong.number+').'};
    if(strong)return {number:strong.number,classification:'indexed',detail:'Coincide con el índice: '+strong.title};
    return {number:explicitNumber,classification:'review',detail:'Número indicado en el archivo, pero el título no permite verificarlo: '+named.title};
  }
  if(strong)return {number:strong.number,classification:'indexed',detail:'Coincidencia por título: '+strong.title};
  return {number:0,classification:'review',detail:best.score>=0.25?'Posible episodio '+best.ep.number+': '+best.ep.title+'. Confirma el número.':'No se ha encontrado una coincidencia fiable. Elige el episodio.'};
}
