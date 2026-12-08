import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';
import { loadPublishedQuestionExplanation } from './publishedQuestionExplanationApi';
const {rpc, abortSignal}=vi.hoisted(()=>({rpc:vi.fn(),abortSignal:vi.fn()}));
vi.mock('./supabaseClient',()=>({supabase:{rpc}}));
const q:Question={id:'123',number:123,text:'Pregunta',options:[{id:'a',text:'Uno'},{id:'b',text:'Dos'},{id:'c',text:'Tres'},{id:'d',text:'Cuatro'}],correctAnswer:'a',explanation:'Original',syllabus:'specific',category:null,questionScope:'specific'};
const curriculum='gv_adm_c1_2026';
describe('pilot RPC',()=>{
 beforeEach(()=>{vi.clearAllMocks();rpc.mockReturnValue({abortSignal});abortSignal.mockResolvedValue({data:[],error:null});});
 it('requests only IDs through the gated RPC',async()=>{
   const {signal}=new AbortController();
   expect(await loadPublishedQuestionExplanation(q,curriculum,signal)).toBeNull();
   expect(rpc).toHaveBeenCalledWith('qa_editorial_published',{p_ids:[123]});
   expect(abortSignal).toHaveBeenCalledWith(signal);
 });
 it('does not request protected questions or other curricula',async()=>{
   const {signal}=new AbortController();
   for(const question of [{...q,practiceSource:'official' as const},{...q,correctAnswer:null},{...q,auditIncident:true}])expect(await loadPublishedQuestionExplanation(question,curriculum,signal)).toBeNull();
   expect(await loadPublishedQuestionExplanation(q,'other',signal)).toBeNull();
   expect(rpc).not.toHaveBeenCalled();
 });
 it('fails closed on error, draft and offline',async()=>{
   const {signal}=new AbortController();
   abortSignal.mockResolvedValueOnce({data:null,error:{message:'unavailable'}}).mockResolvedValueOnce({data:[{id:123,qa_explanation:{status:'draft_pending_editorial'}}],error:null}).mockRejectedValueOnce(new Error('offline'));
   for(let i=0;i<3;i++)expect(await loadPublishedQuestionExplanation(q,curriculum,signal)).toBeNull();
 });
});
