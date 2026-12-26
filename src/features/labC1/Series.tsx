import { useState } from 'react';
import { skills,type Family } from '../aptitudes/model';
import AptitudeCore from '../aptitudes/AptitudeCore';
import { recent,validDraft,type Result,type Run } from '../aptitudes/engine';
import { scope } from './progress';

type Book={draft:Run|null;history:Result[]};
const storage=(user:string)=>'kuantia.lab.series.'+user;

function read(user:string):Book{
  try{
    const v=JSON.parse(localStorage.getItem(storage(user))??'{}');
    return {draft:validDraft(v.draft)?v.draft:null,history:Array.isArray(v.history)?v.history.filter((r:Result)=>r&&r.user_id===user&&
      skills.includes(r.family)&&r.family!=='reflection'&&Number.isInteger(r.seed)&&[1,2,3].includes(r.level)&&
      ['correct','wrong','blank'].includes(r.outcome)&&Number.isFinite(r.duration_ms)&&Number.isFinite(Date.parse(r.finished_at))).slice(0,400):[]};
  }catch{return {draft:null,history:[]};}
}
export function hasSeries(uid:string){return !!read(scope(uid)).draft;}

export function Series({uid,initialFamily,back,finished}:{
  uid:string;initialFamily?:Family;back:()=>void;finished:(rows:Result[])=>void;
}){
  const user=scope(uid);
  const [book,set]=useState(()=>read(user));
  const [warning,warn]=useState(false);
  const write=(value:Book)=>{
    set(value);
    try{localStorage.setItem(storage(user),JSON.stringify(value));warn(false);}catch{warn(true);}
  };
  return <div className="lab-series">
    <AptitudeCore user={user} onBack={back} initialFamily={initialFamily} local progress={{book,warning,status:'ready',sync:async()=>{},
      save:draft=>{if(!draft||validDraft(draft))write({...book,draft});},
      record:rows=>{
        if(!rows.length||rows.some(r=>r.family==='reflection'||r.user_id!==user)||book.history.some(r=>r.run_id===rows[0].run_id))return;
        write({draft:null,history:recent([...rows,...book.history])});finished(rows);
      },
    }}/>
  </div>;
}
