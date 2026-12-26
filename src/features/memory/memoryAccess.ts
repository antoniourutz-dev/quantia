import { createContext, useContext } from 'react';
import { getSafeSupabaseSession, supabase } from '../../lib/supabaseClient';

export const MEMORY_FEATURE_KEY='memory_learning';
export { MEMORY_ACCESS_CHANGE_EVENT, type MemoryAccessStatus } from './useMemoryGate';
import { useMemoryGate } from './useMemoryGate';
export const MemoryNavigationContext=createContext(false);
export const useMemoryNavigation=()=>useContext(MemoryNavigationContext);

// The database checks the authenticated caller, global flag and individual grant.
// Never authorize from localStorage, user metadata, management role or an optimistic default.
export async function checkMemoryAccess(expectedUserId:string):Promise<boolean>{
  if(!expectedUserId)return false;
  try{
    if((await getSafeSupabaseSession())?.user.id!==expectedUserId)return false;
    const result=await supabase.rpc('kuantia_feature_enabled',{p_feature_key:MEMORY_FEATURE_KEY});
    if(result.error||result.data!==true)return false;
    return (await getSafeSupabaseSession())?.user.id===expectedUserId;
  }catch{return false;}
}

export function useMemoryAccess(userId:string,active:boolean){
  return useMemoryGate(userId,active,checkMemoryAccess);
}
