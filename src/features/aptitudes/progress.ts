import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { recent, validDraft, type Result, type Run } from './engine';
import { skills } from './model';

export function storeKey(user:string){return 'kuantia.c1.aptitudes.v1.'+user;}
type Book = { draft:Run|null; history:Result[]; queue:Result[] };
function readBook(user:string):Book{
  const empty={draft:null,history:[],queue:[]};
  try{
    const v=JSON.parse(localStorage.getItem(storeKey(user))||'null');
    if(!v)return empty;
    const valid=(r:Result)=>r && r.user_id===user && skills.includes(r.family) && r.family!=='reflection' &&
      [1,2,3].includes(r.level) && Number.isInteger(r.seed) && Number.isFinite(r.duration_ms) && Number.isFinite(Date.parse(r.finished_at));
    return {draft:validDraft(v.draft)?v.draft:null,history:v.history.filter(valid).slice(0,400),queue:v.queue.filter(valid)};
  }catch{return empty;}
}
export function useProgress(user:string){
  const [book,setBook]=useState(()=>readBook(user));
  const [warning,setWarning]=useState(false);
  const [status,setStatus]=useState<'syncing'|'offline'|'ready'>('syncing');
  const current=useRef(book);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const inFlight=useRef(false);
  const write=useCallback((patch:Partial<Book>)=>{
    if(!mounted.current)return;
    const next={...current.current,...patch};
    current.current=next;
    setBook(next);
    try{localStorage.setItem(storeKey(user),JSON.stringify(next));setWarning(false);}
    catch{setWarning(true);}
  },[user]);
  const sync=useCallback(async()=>{
    if(inFlight.current)return;
    inFlight.current=true;
    setStatus('syncing');
    try{
      const table='c1_aptitude_results';
      while(mounted.current && current.current.queue.length){
        const batch=current.current.queue.slice(0,160);
        const {error}=await supabase.from(table).upsert(batch,{onConflict:'user_id,run_id,position',ignoreDuplicates:true});
        if(error)throw error;
        write({queue:current.current.queue.slice(batch.length)});
      }
      if(!mounted.current)return;
      const {data,error}=await supabase.from(table).select('user_id,run_id,position,seed,level,family,outcome,duration_ms,finished_at')
        .eq('user_id',user).order('finished_at',{ascending:false}).order('position',{ascending:false}).limit(400);
      if(error)throw error;
      write({history:recent([...current.current.history,...((data??[]) as Result[])])});
      setStatus('ready');
    }catch{setStatus('offline');}
    finally{inFlight.current=false;}
  },[user,write]);
  useEffect(()=>{
    void sync();
    const online=()=>void sync();
    window.addEventListener('online',online);
    return ()=>window.removeEventListener('online',online);
  },[sync]);
  useEffect(()=>{if(book.queue.length && status==='ready')void sync();},[status,book.queue.length,sync]);
  return {book,warning,status,sync,save:(draft:Run|null)=>write({draft}),
    record:(rows:Result[])=>{
      if(!rows.length)return;
      write({draft:null,history:recent([...rows,...current.current.history]),queue:[...current.current.queue,...rows]});
      void sync();
    }};
}
