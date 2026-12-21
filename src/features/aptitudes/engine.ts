import { aptitudes, families, random, shuffle, skills, type Family, type Item, type Level, type Ref } from './model';
import { competency, reading, situations } from './competencies';
import { series, symbols } from './visual';
import { charts, logic, tables } from './numeric';

export type Mode = 'guided' | 'timed' | 'private';
export type Run = {
  id: string; refs: Ref[]; mode: Mode; deadline: number | null;
  position: number; picks: number[]; times: number[]; done: boolean;
};
export type Result = Ref & {
  user_id: string; run_id: string; position: number; outcome: 'correct'|'wrong'|'blank';
  duration_ms: number; finished_at: string;
};
export const capacities = { reading: reading.length, situation: situations.length, reflection: 160 };
export function build(ref: Ref): Item {
  const rng = random(Math.imul(ref.seed + 17, 2654435761));
  switch(ref.family){
    case 'clock': case 'gauge': case 'figures': case 'domino': return series(ref,rng);
    case 'symbols': return symbols(ref,rng);
    case 'graph': return charts(ref,rng);
    case 'table': return tables(ref,rng);
    case 'logic': return logic(ref,rng);
    default: return competency(ref,rng);
  }
}
export function generate(family: Family|'mixed',count: number,level: Level,seed:number): Ref[] {
  const rng = random(seed);
  if(family!=='mixed' && !aptitudes.includes(family)){
    const max = capacities[family as keyof typeof capacities];
    return shuffle(rng,Array.from({ length:max },(_,idx)=>idx)).slice(0,count).map(n=>({family,seed:n,level:1}));
  }
  const weights = [8,16,16,16,32,16,36,20];
  const order = shuffle(rng, family==='mixed' && count===160 ?
    aptitudes.flatMap((f,i)=>Array<Family>(weights[i]).fill(f)) : aptitudes);
  const seen = new Set<string>();
  return Array.from({length:count},(_,i) => {
    const name = family === 'mixed' ? order[i%order.length] : family;
    let ref:Ref;
    for(let n=0;;n++){
      ref = {family:name,level,seed:rng(0x100000000)};
      const item=build(ref);
      const fingerprint = JSON.stringify([name,item.text,item.diagram]);
      if(!seen.has(fingerprint)||n>=64){seen.add(fingerprint);break;}
    }
    return ref;
  });
}
export function start(refs:Ref[], timed:boolean, now=Date.now()):Run {
  const personal = refs[0].family==='reflection';
  const seconds = refs.reduce((sum,r)=>sum+families[r.family][3],0);
  return {id:crypto.randomUUID(),refs,mode:personal?'private':timed?'timed':'guided',deadline:timed&&!personal?now+seconds*1000:null,
    position:0,picks:refs.map(()=>-1),times:refs.map(()=>0),done:false};
}
export function finishRows(user:string, run:Run, now=Date.now()):Result[] {
  if(run.mode==='private' || !run.done || run.refs.some(x=>x.family==='reflection')) return [];
  return run.refs.map(({family,level,seed},i)=>({
    family,level,seed,user_id:user,run_id:run.id,position:i,
    outcome:run.picks[i]<0?'blank':build({family,level,seed}).key===run.picks[i]?'correct':'wrong',
    duration_ms:Math.min(86400000,Math.max(0,Math.round(run.times[i]))),finished_at:new Date(now).toISOString(),
  }));
}
export function recent(rows:Result[]) {
  const seen = new Set<string>();
  return rows.sort((a,b)=>Date.parse(b.finished_at)-Date.parse(a.finished_at)||b.position-a.position).filter(row=>{
    const id=row.run_id+'/'+row.position;
    if(seen.has(id))return false;
    seen.add(id);return true;
  }).slice(0,400);
}
export function mistakes(rows:Result[]):Ref[]{
  const seen = new Set<string>();
  return rows.filter(r=>{
    const id = [r.family,r.level,r.seed].join('/');
    if(seen.has(id))return false;
    seen.add(id);return r.outcome!=='correct';
  }).map(({family,level,seed})=>({family,level,seed}));
}
export function summary(rows:Result[]){
  const good=rows.filter(x=>x.outcome==='correct').length;
  const n=rows.length;
  return {good,n,accuracy:n?Math.round(good*100/n):0,seconds:n?Math.round(rows.reduce((sum,x)=>sum+x.duration_ms,0)/n/1000):0};
}
export function recommended(rows:Result[]):Family|'mixed'{
  const groups = aptitudes.map(family=>({family,...summary(rows.filter(x=>x.family===family).slice(0,20))}));
  const priority = groups.filter(g=>g.n>=3 && g.accuracy<80).sort((a,b)=>a.accuracy-b.accuracy);
  return priority[0]?.family ?? (groups.some(g=>!g.n)?'mixed':groups.sort((a,b)=>a.n-b.n)[0].family);
}
export function validDraft(v:Run){
  return !!v && typeof v.id==='string' && !v.done && (v.mode==='guided'||v.mode==='timed') &&
    (v.mode==='guided'?v.deadline===null:Number.isFinite(v.deadline)) &&
    Array.isArray(v.refs) && v.refs.length>0 && v.refs.length<=160 &&
    Number.isInteger(v.position) && v.position>=0 && v.position<v.refs.length &&
    v.refs.every(r=>r && skills.includes(r.family)&&r.family!=='reflection'&&[1,2,3].includes(r.level)&&Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=4294967295) &&
    Array.isArray(v.picks)&&v.picks.length===v.refs.length&&v.picks.every(p=>Number.isInteger(p)&&p>=-1&&p<4) &&
    Array.isArray(v.times)&&v.times.length===v.refs.length&&v.times.every(t=>Number.isFinite(t)&&t>=0);
}
