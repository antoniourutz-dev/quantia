import type { Question } from '../../types';
import type { PenaltyRuleId } from '../../lib/netScore';
import type { Context } from '../kuantia3/record';
import { random,shuffle } from '../aptitudes/model';
import type { BankItem as Item,Route } from './route';

export const modes=['topics','cases','challenge','custom','errors'] as const;
export type Mode=typeof modes[number];
export const sources={all:'Todo el banco',own:'Kuantia',external:'Externas'};
export const statuses={all:'Todas',fresh:'Sin practicar',errors:'Falladas',repeat:'Fallos repetidos',doubt:'Con duda',blank:'En blanco',due:'Repaso pendiente',right:'Acertadas'};
export const orders={balanced:'Alternar temas',random:'Aleatorio',number:'Por número'};
type Status=keyof typeof statuses;
export type Settings={
  mode:Mode;topic:number|null;topics:number[];section:string;
  source:keyof typeof sources;status:Status;order:keyof typeof orders;count:number;
  deferred:boolean;pace:0|45|60|90|120;penalty:PenaltyRuleId;includeCase:boolean;
};
export const initialSettings=():Settings=>({mode:'topics',topic:null,topics:[],section:'',source:'all',status:'all',
  order:'balanced',count:10,deferred:false,pace:0,penalty:'none',includeCase:false});
export const setupKey=(uid:string)=>'kuantia.lab.c1.setup.v1.'+uid;
export function getSetup(uid:string):Settings|null{
  try{
    const v=JSON.parse(localStorage.getItem(setupKey(uid))??'null');
    const topic=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=34;
    if(!v||!modes.includes(v.mode)||!(v.topic===null||topic(v.topic))||!Array.isArray(v.topics)||v.topics.length>34||
      !v.topics.every(topic)||typeof v.section!=='string'||!Object.keys(sources).includes(v.source)||
      !Object.keys(statuses).includes(v.status)||!Object.keys(orders).includes(v.order)||
      !Number.isInteger(v.count)||v.count<1||v.count>100||typeof v.deferred!=='boolean'||typeof v.includeCase!=='boolean'||
      ![0,45,60,90,120].includes(v.pace)||!['none','quarter','third'].includes(v.penalty))return null;
    return Object.fromEntries(Object.keys(initialSettings()).map(k=>[k,v[k]])) as Settings;
  }catch{return null;}
}
export function changeMode(value:Settings,mode:Mode):Settings{
  if(mode===value.mode)return value;
  return {...initialSettings(),mode,status:mode==='errors'?'errors':'all',count:value.count,deferred:value.deferred,penalty:value.penalty,
    pace:value.pace,topic:value.topic,topics:mode==='errors'||value.mode==='errors'?[]:value.topics,section:value.section};
}
export type Index=Item[];
export function matches(item:Item,status:Status){
  const {last}=item;
  switch(status){
    case 'fresh':return !last;
    case 'errors':return !!last&&!last.isCorrect&&!last.blank;
    case 'repeat':return item.repeated;
    case 'doubt':return !!last?.doubt;
    case 'blank':return !!last?.blank;
    case 'due':return item.due;
    case 'right':return !!last?.isCorrect&&!last.blank;
    default:return true;
  }
}
export function poolFor(index:Item[],settings:Settings,ctx:Context){
  const {mode,source,topic,topics,section}=settings;
  const chosen=new Set(topics);
  const scope=mode==='topics'&&section?new Set(ctx.concepts.find(c=>c.topicNumber===topic&&c.id===section)?.questions.map(q=>q.id)??[]):null;
  const status=mode==='errors'&&!['errors','repeat','blank','doubt'].includes(settings.status)?'errors':settings.status;
  const candidates=index.filter(item=>{
    if(mode==='cases')return false;
    if(mode==='challenge')return !item.last||item.due;
    if(source!=='all'&&(item.question.originLabel==='Kuantia')!==(source==='own'))return false;
    return matches(item,status);
  });
  const counts=new Map<number,number>();
  for(const row of candidates)counts.set(row.topic,(counts.get(row.topic)??0)+1);
  const pool=candidates.filter(row=>mode==='topics'?row.topic===topic&&(!scope||scope.has(row.question.id)):
    mode==='challenge'||!chosen.size||chosen.has(row.topic));
  return {pool,counts};
}

// Only choose from the already authorised, filtered theory set. Do not silently
// fill a short test from a different topic, origin or type of attempt.
export function choose(pool:Item[],settings:Settings,route:Route,seed:number):Question[]{
  const all=new Map(pool.map(row=>[row.question.id,row]));
  const rows=[...all.values()];
  const count=Math.max(0,Math.min(rows.length,100,Math.floor(settings.count)));
  const rng=random(seed);
  if(settings.mode==='challenge'){
    const due=route.review.flatMap(x=>all.get(x.q.id)??[]);
    const fresh=rows.filter(x=>!x.last);
    const n=Math.min(due.length,Math.ceil(count*.6));
    return [...due.slice(0,n).map(x=>x.question),...choose(fresh,{...settings,mode:'custom',order:'balanced',count:count-n},route,seed),
      ...due.slice(n).map(x=>x.question)].slice(0,count);
  }
  if(settings.order==='number')return rows.map(x=>x.question)
    .sort((a,b)=>(a.number??Infinity)-(b.number??Infinity)||a.id.localeCompare(b.id,'es',{numeric:true})).slice(0,count);
  const shuffled=shuffle(rng,rows);
  if(settings.order==='random')return shuffled.slice(0,count).map(x=>x.question);
  const groups=new Map<number,Question[]>();
  for(const row of shuffled){
    const list=groups.get(row.topic)??[];
    list.push(row.question);groups.set(row.topic,list);
  }
  const bins=shuffle(rng,[...groups.values()]);
  const picks:Question[]=[];
  while(picks.length<count){
    for(const bin of bins){
      if(bin.length)picks.push(bin.pop()!);
      if(picks.length===count)break;
    }
  }
  return picks;
}

