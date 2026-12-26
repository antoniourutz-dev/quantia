import { useState,useEffect } from 'react';
export const MEMORY_ACCESS_CHANGE_EVENT='quantia:memory-access-changed';
export type MemoryAccessStatus='checking'|'allowed'|'denied';

// Entering the module always requires a fresh check. While open, revalidate periodically.
// A response from a previous user/view, a timeout or offline state never grants access.
export function useMemoryGate(userId:string,active:boolean,checkMemoryAccess:(id:string)=>Promise<boolean>):MemoryAccessStatus{
  const scope=JSON.stringify([userId,active]);
  const [snapshot,setSnapshot]=useState<{scope:string;status:MemoryAccessStatus}|null>(null);
  useEffect(()=>{
    let alive=true,sequence=0,inflight=false;
    let timeout:ReturnType<typeof setTimeout>|undefined;
    const publish=(status:MemoryAccessStatus)=>{if(alive)setSnapshot({scope,status});};
    const cancel=()=>{
      ++sequence;inflight=false;
      if(timeout!==undefined){clearTimeout(timeout);timeout=undefined;}
    };
    const deny=()=>{cancel();publish('denied');};
    const refresh=()=>{
      if(!alive||inflight)return;
      if(!userId||navigator.onLine===false){deny();return;}
      inflight=true;
      const request=++sequence;
      const finish=(allowed:boolean)=>{
        if(!alive||request!==sequence)return;
        cancel();publish(allowed?'allowed':'denied');
      };
      timeout=setTimeout(()=>finish(false),8000);
      void checkMemoryAccess(userId).then(finish,()=>finish(false));
    };
    const visible=()=>{if(document.visibilityState!=='hidden')refresh();};
    publish('checking');
    refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('online',refresh);
    window.addEventListener('offline',deny);
    window.addEventListener(MEMORY_ACCESS_CHANGE_EVENT,refresh);
    document.addEventListener('visibilitychange',visible);
    const interval=active?setInterval(refresh,30000):undefined;
    return ()=>{
      alive=false;cancel();
      if(interval!==undefined)clearInterval(interval);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('online',refresh);
      window.removeEventListener('offline',deny);
      window.removeEventListener(MEMORY_ACCESS_CHANGE_EVENT,refresh);
      document.removeEventListener('visibilitychange',visible);
    };
  },[scope,userId,active,checkMemoryAccess]);
  return snapshot?.scope===scope?snapshot.status:'checking';
}
