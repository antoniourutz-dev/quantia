import {useEffect,useState} from 'react';
import {checkGoldAiPermission} from '../lib/goldAiTutorApi';

// No inference, and no display of another user's permission during account switches.
export function useGoldAiPermission(userId:string|null|undefined,enabled:boolean){
  const [access,setAccess]=useState<{userId:string;allowed:boolean}|null>(null);
  useEffect(()=>{
    if(!enabled||!userId)return;
    let active=true;
    const refresh=()=>{void checkGoldAiPermission(userId).then(allowed=>{if(active)setAccess({userId,allowed});}).catch(()=>{if(active)setAccess({userId,allowed:false});});};
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{active=false;window.removeEventListener('focus',refresh);};
  },[userId,enabled]);
  return enabled&&!!userId&&access?.userId===userId&&access.allowed;
}
