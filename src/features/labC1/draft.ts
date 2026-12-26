import { modes,type Mode,type Settings } from './free';
import type { Context } from '../kuantia3/record';
import { isPenaltyRuleId,type PenaltyRuleId } from '../../lib/netScore';
import { scope } from './progress';
import type { Block,Exercise } from './Session';
import type { Confidence } from './route';

export type Prefs={visible:Mode[];notes:boolean;marks:boolean;review:number;source:Settings['source'];penalty:PenaltyRuleId;recall:boolean;shuffle:boolean;large:boolean;focus:boolean;daily:number;fresh:number};
export function preferences(uid:string):Prefs{
  let p:Partial<Prefs>={};
  try{p=JSON.parse(localStorage.getItem('kuantia.lab.prefs.'+scope(uid))??'{}')??{};}catch{/* Defaults */}
  const visible=modes.filter(m=>Array.isArray(p.visible)&&p.visible.includes(m));
  return {visible:visible.length?visible:[...modes],notes:p.notes===true,marks:p.marks===true,
    source:p.source==='own'||p.source==='external'?p.source:'all',review:[0,5,10,20,30,40].includes(p.review??-1)?p.review!:60,
    penalty:isPenaltyRuleId(p.penalty)?p.penalty:'quarter',recall:p.recall===true,shuffle:p.shuffle===true,
    large:p.large===true,focus:p.focus===true,daily:[5,10,20,30,40,60].includes(p.daily??0)?p.daily!:60,
    fresh:[0,5,10,20,30,60].includes(p.fresh??-1)?p.fresh!:60};
}

export type Snapshot={
  index:number;answers:number[];assisted?:boolean[];flags:boolean[];confidence:(Confidence|null)[];times:number[];visited:number[];before:number[];started:number;
};
export type Draft=Snapshot & {
  theory:string[];cases:string[];version:string;seed?:string;aids?:boolean;exam:boolean;manual:boolean;
  deferred:boolean;pace:number;penalty:PenaltyRuleId;
};
const key=(uid:string)=>'kuantia.lab.draft.'+scope(uid);

// Detect edits between pause and resume. Never keep stems, solutions or source text in local storage.
export function version(items:Exercise[]){
  let value=0;
  for(const item of items){
    const text=JSON.stringify([item.id,item.text,item.options]);
    for(let i=0;i<text.length;i++)value=(Math.imul(value,31)+text.charCodeAt(i))|0;
  }
  return String(value);
}
export function stash(uid:string,block:Block,state:Snapshot){
  const draft:Draft={...state,theory:block.items.slice(0,block.caseStart??block.items.length).map(x=>x.id),
    cases:block.parts?.map(p=>p.id)??[],version:version(block.items),aids:block.aids,seed:block.seed,
    exam:!!block.exam,manual:!!block.manual,deferred:!!block.deferred,pace:block.pace??0,penalty:block.penalty??'none'};
  localStorage.setItem(key(uid),JSON.stringify(draft));
  return draft;
}
export function readDraft(uid:string):Draft|null{
  try{
    const d:Draft=JSON.parse(localStorage.getItem(key(uid))??'null');
    if(!d||!Array.isArray(d.theory)||!Array.isArray(d.cases)||!Array.isArray(d.answers)||!d.answers.length||
      !Number.isSafeInteger(d.started)||d.started<1||d.started>Date.now()+1000||!Number.isInteger(d.index)||d.index<0||d.index>=d.answers.length||
      ![d.flags,d.confidence,d.times,d.visited,d.before].every(a=>Array.isArray(a)&&a.length===d.answers.length)||
      (d.assisted!==undefined&&(!Array.isArray(d.assisted)||d.assisted.length!==d.answers.length||!d.assisted.every(v=>typeof v==='boolean')))||
      !d.visited.every(v=>Number.isInteger(v)&&v>=0&&v<=15)||!d.before.every(v=>Number.isInteger(v)&&v>=-1&&v<=3)||
      !d.answers.every(v=>Number.isInteger(v)&&v>=-1&&v<=3)||!d.times.every(t=>Number.isFinite(t)&&t>=0)||
      !d.confidence.every(c=>[null,'sure','unsure','guess'].includes(c))||![...d.flags,d.exam,d.deferred,d.manual].every(v=>typeof v==='boolean')||
      ![0,45,60,90,120].includes(d.pace)||!isPenaltyRuleId(d.penalty)||d.seed!==undefined&&typeof d.seed!=='string')return null;
    return d;
  }catch{return null;}
}
export function forget(uid:string,started:number){
  if(readDraft(uid)?.started===started)localStorage.removeItem(key(uid));
}
export function restore(bank:Context,draft:Draft){
  const questions=new Map(bank.questions.map(q=>[q.id,q]));
  const cases=new Map(bank.cases.map(c=>[c.case.id,c]));
  const theory=draft.theory.flatMap(id=>questions.get(id)??[]);
  const series=draft.cases.flatMap(id=>cases.get(id)??[]);
  const ids=[...draft.theory,...series.flatMap(c=>c.questionIds)];
  if(theory.length!==draft.theory.length||series.length!==draft.cases.length||new Set(ids).size!==ids.length||
    ids.length!==draft.answers.length||draft.exam&&(series.length||![50,100].includes(ids.length)))return null;
  return {theory,series};
}
