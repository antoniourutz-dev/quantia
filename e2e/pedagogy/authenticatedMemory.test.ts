import { describe,it,expect,beforeAll,afterAll } from 'vitest';
import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { createStagingGateway,localClients,type LocalConfig } from './authenticatedMemoryGateway';
import { restoreMemory,type MemoryRow,type PublishedBinding } from '../../src/features/pedagogy/memoryProjection';
import { localDay } from '../../src/features/pedagogy/learningEngine';

const cfg:LocalConfig={url:process.env.LE03_API_URL??'',anonKey:process.env.LE03_ANON_KEY??'',serviceKey:process.env.LE03_SERVICE_KEY??''};
const {service,client}=localClients(cfg),handle=createStagingGateway(cfg);
const opposition='00000000-0000-4000-8000-000000000010';
const catalog=(n:number)=>'60000000-0000-4000-8000-00000000000'+n;
const created:string[]=[];
type Learner={id:string;email:string;password:string;token:string};
async function login(email:string,password:string){
 const c=client();const {data,error}=await c.auth.signInWithPassword({email,password});
 if(error||!data.session||!data.user)throw Error('Actual Auth login failed');
 return {id:data.user.id,email,password,token:data.session.access_token};
}
async function learner(enrolled:boolean):Promise<Learner>{
 const email='le03-'+randomUUID()+'@example.com',password=randomUUID()+'Aa1!';
 const {data,error}=await service.auth.admin.createUser({email,password,email_confirm:true});
 if(error||!data.user)throw Error('Auth user creation failed');
 created.push(data.user.id);
 if(enrolled){
  const {error:e}=await service.from('student_opposition_access').insert({user_id:data.user.id,opposition_id:opposition});if(e)throw Error('Test enrollment failed');
 }
 return login(email,password);
}
async function request(path:string,token?:string,body?:Record<string,unknown>){
 return handle(new Request('http://localhost'+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}));
}
async function ok<T>(path:string,token:string,body?:Record<string,unknown>):Promise<T>{
 const r=await request(path,token,body);if(r.status!==200)throw Error(path+' returned '+r.status);return r.json() as Promise<T>;
}
async function complete(token:string,n:number,optionId:string,attemptId=randomUUID()){
 const q=await ok<{attempt:MemoryRow;prompt:string;options:{id:string;label:string}[]}>('/open',token,{catalogId:catalog(n),attemptId});
 expect(q.attempt.completed_at).toBeNull();expect(q.prompt.length).toBeGreaterThan(0);
 expect(q.options.map(x=>x.id)).toEqual(['a','b']);
 expect(Object.keys(q).sort()).toEqual(['attempt','options','prompt']);
 expect(q.options.every(o=>Object.keys(o).sort().join(',')==='id,label')).toBe(true);
 return ok<MemoryRow>('/submit',token,{attemptId,optionId});
}
let a:Learner,b:Learner,c:Learner;
beforeAll(async()=>{a=await learner(true);b=await learner(true);c=await learner(false);});
afterAll(async()=>{for(const id of created){await service.auth.admin.deleteUser(id);}});
describe('LE03.2 actual Supabase Auth + PostgREST + memory',()=>{
 it('authenticates, persists three different subjects and restores the same plan in an independent session',async()=>{
  const bindings=await ok<PublishedBinding[]>('/catalog',a.token);
  expect(bindings).toHaveLength(6);
  expect(new Set(bindings.map(x=>x.ref.concept.topic)).size).toBe(3);
  expect(bindings.every(x=>!('correct_option' in x)&&!('prompt' in x))).toBe(true);
  expect((await complete(a.token,1,'a')).result).toBe('pass');
  expect((await complete(a.token,2,'a')).result).toBe('fail');
  expect((await complete(a.token,3,'a')).result).toBe('pass');
  expect((await complete(a.token,4,'a')).result).toBe('fail');
  expect((await complete(a.token,5,'a')).result).toBe('pass');
  const rows=await ok<MemoryRow[]>('/history',a.token);
  expect(rows).toHaveLength(5);expect(new Set(rows.map(r=>r.source_kind)).size).toBe(3);
  const now=new Date().toISOString();
  const first=restoreMemory(a.id,bindings,rows,now);
  expect(first.states).toHaveLength(3);
  const chair=first.states.find(s=>s.concept.conceptId==='chair')!;
  expect(chair.counts.recall.attempts).toBe(2);expect(chair.counts.transfer.attempts).toBe(1);
  expect(first.states.find(s=>s.concept.conceptId==='three-clocks')?.lastObjectiveResult).toBe('fail');
  const second=await login(a.email,a.password);
  expect(second.token).not.toBe(a.token);expect(second.id).toBe(a.id);
  const freshRows=await ok<MemoryRow[]>('/history',second.token),freshBindings=await ok<PublishedBinding[]>('/catalog',second.token);
  expect(freshRows).toEqual(rows);
  expect(restoreMemory(second.id,freshBindings,freshRows,now)).toEqual(first);
  expect(await ok('/history',b.token)).toEqual([]);
  expect(await ok('/catalog',c.token)).toEqual([]);
 });
 it('rejects forged identities, scores, invalid tokens, direct writes and direct privileged RPCs',async()=>{
  expect((await request('/history')).status).toBe(401);
  expect((await request('/history','invalid.token.value')).status).toBe(401);
  expect((await request('/open',a.token,{attemptId:randomUUID(),catalogId:catalog(3),userId:b.id})).status).toBe(400);
  expect((await request('/submit',a.token,{attemptId:randomUUID(),optionId:'a',result:'pass'})).status).toBe(400);
  expect((await request('/open',c.token,{attemptId:randomUUID(),catalogId:catalog(3)})).status).toBe(403);
  const foreign=await client(b.token).from('learning_memory_attempts').select('*').eq('user_id',a.id);
  expect(foreign.error).toBeNull();expect(foreign.data).toEqual([]);
  const anon=await client().from('learning_memory_attempts').select('*');expect(anon.error).not.toBeNull();
  const direct=await client(a.token).from('learning_memory_attempts').update({result:'pass'}).eq('user_id',a.id);expect(direct.error).not.toBeNull();
  const rpc=await client(a.token).rpc('learning_memory_open',{p_user:b.id,p_activity:catalog(3),p_attempt:randomUUID()});expect(rpc.error).not.toBeNull();
 });
 it('serializes exposure across two actual sessions, preserves abandonment, and makes submissions idempotent',async()=>{
  const second=await login(a.email,a.password),id1=randomUUID(),id2=randomUUID();
  const [x,y]=await Promise.all([ok<{attempt:MemoryRow}>('/open',a.token,{attemptId:id1,catalogId:catalog(6)}),ok<{attempt:MemoryRow}>('/open',second.token,{attemptId:id2,catalogId:catalog(6)})]);
  expect([x.attempt.previously_exposed,y.attempt.previously_exposed].sort()).toEqual([false,true]);
  const retry=await ok<{attempt:MemoryRow}>('/open',second.token,{attemptId:id1,catalogId:catalog(6)});
  expect(retry.attempt.exposed_at).toBe(x.attempt.exposed_at);
  expect((await request('/open',a.token,{attemptId:id1,catalogId:catalog(3)})).status).toBe(409);
  expect((await request('/submit',b.token,{attemptId:id1,optionId:'a'})).status).toBe(403);
  const before=await ok<MemoryRow[]>('/history',second.token);
  expect(before.filter(r=>r.catalog_id===catalog(6)&&r.completed_at===null)).toHaveLength(2);
  const bindings=await ok<PublishedBinding[]>('/catalog',a.token);
  const future=new Date(Date.now()+48*3600*1000).toISOString();
  const plan=restoreMemory(a.id,bindings,before,future).plan;
  expect(plan.find(p=>p.concept.conceptId==='chair')).toMatchObject({reason:'due',activity:null});
  const repeated=x.attempt.previously_exposed?id1:id2;
  const [r1,r2]=await Promise.all([ok<MemoryRow>('/submit',a.token,{attemptId:repeated,optionId:'a'}),ok<MemoryRow>('/submit',second.token,{attemptId:repeated,optionId:'a'})]);
  expect(r1.completed_at).toBe(r2.completed_at);expect(r1.result).toBe('pass');
  expect((await request('/submit',a.token,{attemptId:repeated,optionId:'b'})).status).toBe(409);
  const rows=await ok<MemoryRow[]>('/history',a.token);
  expect(rows.filter(r=>r.attempt_id===repeated)).toHaveLength(1);
  const state=restoreMemory(a.id,bindings,rows,new Date().toISOString()).states.find(s=>s.concept.conceptId==='chair')!;
  expect(state.delayedIndependentPasses).toBe(0);
  expect(localDay(r1.completed_at?new Date(r1.completed_at).toISOString():future,'Europe/Madrid')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
 });
});
