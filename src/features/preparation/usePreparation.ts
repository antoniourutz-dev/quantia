import { useEffect, useMemo, useState } from 'react';
import { defaults,normalizeCalendar,localKey,shift,type Calendar,type Signal } from './plan';

export type Entry={day:string;session:string;question:number;reason:Signal};
export type PersonalPlan={
  calendar:Calendar;
  customized:boolean;
  entries:Entry[];
  warning:boolean;
  save:(v:Calendar|null)=>void;
  label:(session:string,question:number,reason:Signal|null)=>void;
  forget:()=>void;
};
type Saved={calendar:Calendar|null;entries:Entry[]};
const fresh=():Saved=>({calendar:null,entries:[]});
function recent(rows:Entry[],now=new Date()){
  const min=localKey(shift(now,-6));
  const max=localKey(now);
  return rows.filter(r=>r&&typeof r.day==='string'&&r.day>=min&&r.day<=max&&typeof r.session==='string'&&
    Number.isInteger(r.question)&&r.question>0&&['knowledge','confusion','reading','time'].includes(r.reason)).slice(-160);
}
function get(key:string|null){
  if(!key)return fresh();
  try{
    const v=JSON.parse(localStorage.getItem(key)??'null');
    return {calendar:normalizeCalendar(v?.calendar),entries:Array.isArray(v?.entries)?recent(v.entries):[]};
  }catch{return fresh();}
}
export function causeOfWeek(rows:Entry[],now=new Date()):Signal|undefined{
  const counts=new Map<Signal,number>();
  for(const entry of recent(rows,now).reverse())counts.set(entry.reason,(counts.get(entry.reason)??0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
}
// No question content, selected answers or free text. The standalone demo passes a null scope.
export function usePreparation(scope:string|null):PersonalPlan{
  const key=scope?'kuantia.plan.v1.'+scope:null;
  const [snapshot,setSnapshot]=useState(()=>({key,data:get(key),warning:false}));
  const current=useMemo(()=>snapshot.key===key?snapshot:{key,data:get(key),warning:false},[snapshot,key]);
  const {calendar,entries}=current.data;
  const update=(patch:Partial<Saved>)=>{
    const data={...current.data,entries:recent(entries),...patch};
    let warning=false;
    if(key)try{localStorage.setItem(key,JSON.stringify(data));}catch{warning=true;}
    setSnapshot({key,data,warning});
  };
  useEffect(()=>{
    setSnapshot(old=>old.key===key?old:{key,data:get(key),warning:false});
    if(!key)return;
    const prune=()=>{
      try{
        const raw=localStorage.getItem(key);
        if(!raw)return;
        const old=JSON.parse(raw);
        if(!Array.isArray(old?.entries))return;
        const data=get(key);
        if(old.entries.length===data.entries.length)return;
        localStorage.setItem(key,JSON.stringify(data));
        setSnapshot({key,data,warning:false});
      }catch{ /* The in-memory plan stays usable if storage is unavailable. */ }
    };
    prune();
    const sync=(e:StorageEvent)=>{if(e.key===key||!e.key)setSnapshot({key,data:get(key),warning:false});};
    window.addEventListener('storage',sync);
    window.addEventListener('focus',prune);
    return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('focus',prune);};
  },[key]);
  const schedule=useMemo(()=>calendar??defaults(),[calendar]);
  return {
    calendar:schedule,customized:!!calendar,entries,warning:current.warning,
    save:calendar=>update({calendar}),
    label:(session,question,reason)=>{
      const next=entries.filter(r=>r.session!==session||r.question!==question);
      if(reason)next.push({day:localKey(new Date()),session,question,reason});
      update({entries:recent(next)});
    },
    forget:()=>update({entries:[]}),
  };
}
