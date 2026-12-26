import { useState, useEffect, useRef } from 'react';
import { getSafeSupabaseSession, supabase } from '../../lib/supabaseClient';
import { loadC1PersonalCoachContext, hydrateC1CoachTheoryQuestions } from '../../lib/c1TrainingProgressApi';
import { getGoldJourney, readGoldChoice } from '../../lib/goldJourneyApi';
import { startCaseQuestions } from '../../lib/practicalCases';
import type { DailyDuration } from '../../lib/dailyDuration';
import type { Question } from '../../types';
import Workspace, { type Position, type Action, type GoldState } from './Workspace';
import type { Context, Attempt } from './record';

type Props = {
  agenda:import('../preparation/Week').WeekInput;
  user:string; goldAllowed:boolean; days:number|null; disabled:boolean;
  canStudy:boolean; canExam:boolean; minutes:DailyDuration; setMinutes:(m:DailyDuration)=>void;
  position:Position; move:(p:Position)=>void;
  launch:(qs:Question[],title:string)=>void; open:(a:Exclude<Action,{kind:'practice'}>)=>void;
};

type Row=Attempt & {user_id:string;run_id:string;position:number};
async function readAttempts(user:string){
  let rows:Row[]=[];
  try {
    const book=JSON.parse(localStorage.getItem('kuantia.c1.aptitudes.v1.'+user)??'null');
    if(Array.isArray(book?.history))rows=book.history.slice(0,400);
  } catch { /* the cloud can still be available */ }
  let offline=false;
  try {
    const {data,error}=await supabase.from('c1_aptitude_results')
      .select('user_id,run_id,position,finished_at,duration_ms,family,outcome')
      .eq('user_id',user).order('finished_at',{ascending:false}).order('position',{ascending:false}).limit(400);
    if(error)throw error;
    rows.push(...(data??[]) as Row[]);
  } catch {offline=true;}
  const merged=new Map<string,Row>();
  for(const r of rows) if(r?.user_id===user&&r.run_id&&Number.isInteger(r.position)&&r.family!=='reflection')
    merged.set(r.run_id+'/'+r.position,r);
  return {offline,attempts:[...merged.values()]};
}
const goldDefault={title:'GOLD-LEARNING',detail:'Lectura guiada, práctica y corrección'};
export default function C1Home({user,goldAllowed,disabled,launch,open,...rest}:Props){
  const [context,setContext]=useState<Context|null>(null);
  const [skills,setSkills]=useState<{offline:boolean;attempts:Attempt[]}>({offline:false,attempts:[]});
  const [gold,setGold]=useState<GoldState>(goldDefault);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [retry,refresh]=useState(0);
  const lock=useRef(false);
  const alive=useRef(false);
  useEffect(()=>{
    let current=true;
    alive.current=true;
    setError('');
    void loadC1PersonalCoachContext(user).then(ctx=>{
      if(ctx.userId!==user)throw Error();
      if(current)setContext(ctx);
    }).catch(()=>{if(current)setError('No se pudo recuperar el plan. Puedes usar los entrenamientos mientras tanto.');});
    void readAttempts(user).then(data=>{if(current)setSkills(data);});
    return ()=>{current=false;alive.current=false;};
  },[user,retry]);
  useEffect(()=>{
    let current=true;
    setGold(goldDefault);
    if(goldAllowed && readGoldChoice(user))void getGoldJourney(user).then(({journey:j})=>{
      if(!current||!j||j.phase==='invalidated'||j.phase==='closed')return;
      const phase={reading:'Lectura',ready:'Listo para practicar',practicing:'Práctica',feedback:'Corrección'}[j.phase];
      setGold({resume:true,title:'Continuar GOLD-LEARNING',detail:[phase,j.topic_number?'Tema '+j.topic_number:'Bloque mixto',j.objective_label].filter(Boolean).join(' · ')});
    }).catch(()=>{ /* The protected workspace performs its own access check. */ });
    return ()=>{current=false;};
  },[goldAllowed,user,retry]);

  async function act(a:Action){
    if(lock.current)return;
    if(a.kind!=='practice'){open(a);return;}
    if(!context||disabled)return;
    lock.current=true;
    setBusy(true);
    setError('');
    try {
      if((await getSafeSupabaseSession())?.user.id!==user||!alive.current)throw Error();
      const [theory,practical]=await Promise.all([
        context.questionsAreStubs?hydrateC1CoachTheoryQuestions(a.theory):a.theory,
        a.practical?startCaseQuestions('gv_adm_c1_2026',[a.practical.case]):[],
      ]);
      if(!alive.current||(await getSafeSupabaseSession())?.user.id!==user)throw Error();
      const ids=new Set(theory.map(q=>q.id));
      const caseIds=new Set(practical.map(q=>q.id));
      const all=[...theory,...practical];
      if(!all.length||a.theory.length!==theory.length||a.theory.some(q=>!ids.has(q.id))||
        practical.length!==(a.practical?.questionIds.length??0)||a.practical?.questionIds.some(id=>!caseIds.has(id))||
        new Set(all.map(q=>q.id)).size!==all.length||all.some(q=>q.correctAnswer===null))throw Error();
      if(alive.current)launch(all,a.title);
    } catch {if(alive.current)setError('No se pudo preparar el bloque completo. No se ha iniciado el test.');}
    finally {lock.current=false;if(alive.current)setBusy(false);}
  }
  return <Workspace {...rest} {...skills} context={context} onAction={act} blocked={busy||disabled}
    gold={goldAllowed?gold:undefined} notice={error?<div className="k3-note" role="alert">{error} <button onClick={()=>refresh(r=>r+1)}>Reintentar</button></div>:
      !context||busy?<div role="status">{busy?'Preparando preguntas…':'Actualizando tu expediente…'}</div>:null}/>;
}
