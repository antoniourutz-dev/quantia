import { learning } from './insights';
import { readDraft,restore,stash,version,forget } from './draft';
import { readProgress,clearLocal,initial,persist } from './progress';
import { describe,it,expect } from 'vitest';
import { defaults } from '../preparation/plan';
import { catalogue,curriculum } from './catalogue';
import { itinerary,type Trial } from './route';
import { initialSettings,changeMode,getSetup,setupKey,choose,poolFor,type Settings } from './free';
import type { Context } from '../kuantia3/record';
import type { Question } from '../../types';

const now=Date.parse('2026-03-30T12:00:00+02:00');
const questions=Array.from({length:210},(_,i):Question=>({id:String(i),number:i+1,
  category:'Tema '+(i%3+1)+'. Asunto',text:'',correctAnswer:'a',options:[],explanation:'',
  originLabel:i%2?'Externo':'Kuantia',syllabus:'specific',questionScope:'specific'}));
const bank:Context={userId:'profile',questions,concepts:[],activity:[],cases:[],practicalUnavailable:false};
const run=(trials:Trial[]=[],ctx=bank)=>itinerary({ctx,now,days:null,minutes:20,calendar:defaults(),entries:[],trials});
const testPlan=changeMode(initialSettings(),'custom');
function attempt(id:number,ago:number,other:Partial<Trial>={}):Trial{
  return {questionId:String(id),sessionId:String(ago),answeredAt:new Date(now-ago).toISOString(),isCorrect:false,...other};
}
describe('C1 · práctica libre',()=>{
  it('uses the same final answer per question and session as the itinerary',()=>{
    const first=attempt(0,800000);
    const trials=[first,attempt(0,0),attempt(1,0,{blank:true}),attempt(2,0,{isCorrect:true,doubt:true}),
      attempt(3,0,{isCorrect:true}),attempt(3,800000),attempt(4,-100),attempt(5,0,{sessionId:''}),
      attempt(6,0,{answeredAt:'bad'}),attempt(7,800000),attempt(7,810000,{sessionId:'800000',isCorrect:true})];
    const ctx={...bank,activity:[first,attempt(7,800000)]};
    const route=run(trials,ctx);
    const ids=(status:Settings['status'])=>poolFor(route.bank,{...testPlan,status},ctx).pool.map(r=>r.question.id);
    expect(ids('errors')).toEqual(['0','7']);
    expect(ids('repeat')).toEqual(['0']);
    expect(ids('blank')).toEqual(['1']);
    expect(ids('doubt')).toEqual(['2']);
    expect(ids('right')).toEqual(['3','2']);
    expect(ids('due')).toEqual(['7']);
    expect(ids('fresh')).toHaveLength(205);
    expect(ids('fresh')).toEqual(expect.arrayContaining(['4','5','6']));
  });
  it('combines source, section, selected topics and latest result without filling short tests',()=>{
    const route=run([attempt(0,0),attempt(3,2000),attempt(6,10000),attempt(1,2000)]);
    const v:Settings={...testPlan,source:'own',status:'errors',topics:[1],order:'number'};
    const {counts,pool}=poolFor(route.bank,v,bank);
    expect(counts.get(1)).toBe(2);
    expect(choose(pool,v,route,9).map(q=>q.id)).toEqual(['0','6']);
    expect(choose(poolFor(route.bank,{...v,source:'external'},bank).pool,v,route,9).map(q=>q.id)).toEqual(['3']);
    const single:Settings={...v,mode:'topics',topic:1,section:'no-longer-published'};
    expect(poolFor(route.bank,single,bank).pool).toHaveLength(0);
    expect(poolFor(route.bank,{...single,section:''},bank).pool).toHaveLength(2);
    expect(poolFor(route.bank,{...v,topics:[3]},bank).pool).toHaveLength(0);
    expect(poolFor(route.bank,changeMode(v,'errors'),bank).pool).toHaveLength(4);
  });
  it('keeps only scorable theory and never pulls a question out of a case',()=>{
    const {bank:ctx}=catalogue({topics:[],theory:[{id:'1',topicId:'t'}],
      cases:[{case:{id:'p',title:'Caso',case_number:1,source_title:'',source_pages:[],statement:'Supuesto',curriculum_key:curriculum},
        questionIds:['4','5']}],activity:[]},[{id:'t',number:1,title:'Uno',resources:[]}],new Set(['1','4','5']),'uid');
    const q=ctx.questions[0];
    const route=run([],{...ctx,questions:[q,q,{...q,id:'4'},{...q,id:'6',correctAnswer:null},
      {...q,id:'external-preview:9'},{...q,id:'10',category:'Sin clasificar'}]});
    expect(route.bank.map(r=>r.question.id)).toEqual(['1']);
    expect(poolFor(route.bank,changeMode(testPlan,'cases'),ctx).pool).toHaveLength(0);
  });
  it('spreads questions across themes and bounds arbitrary counts and duplicates',()=>{
    const route=run(),pool=route.bank;
    const selected=choose(pool,{...testPlan,count:9},route,4);
    for(const i of [0,3,6])expect(new Set(selected.slice(i,i+3).map(q=>q.category)).size).toBe(3);
    const hundred=choose([...pool,...pool],{...testPlan,count:180,order:'random'},route,4);
    expect(new Set(hundred.map(q=>q.id)).size).toBe(100);
    expect(choose(pool,{...testPlan,count:1},route,4)).toHaveLength(1);
    expect(choose([],{...testPlan,count:15},route,4)).toHaveLength(0);
  });
  it('respects the review interval in challenge while allowing voluntary corrections now',()=>{
    const route=run([...Array.from({length:8},(_,i)=>attempt(i,700000)),attempt(8,0),attempt(9,0,{isCorrect:true})]);
    const v=changeMode(testPlan,'challenge');
    const {pool}=poolFor(route.bank,v,bank);
    const items=choose(pool,v,route,4);
    expect(items.filter(q=>Number(q.id)<8)).toHaveLength(6);
    expect(items.filter(q=>Number(q.id)>9)).toHaveLength(4);
    expect(poolFor(route.bank,changeMode(v,'errors'),bank).pool.map(x=>x.question.id)).toContain('8');
    const onlyDue=pool.filter(x=>x.due);
    expect(choose(onlyDue,v,route,4)).toHaveLength(8);
  });
  it('loads one local configuration per learner, ignores unknown fields and rejects invalid values',()=>{
    const key=setupKey('free-a');
    try{
      localStorage.setItem(key,JSON.stringify({...testPlan,extra:'test'}));
      expect(getSetup('free-a')).toEqual(testPlan);
      expect(getSetup('free-b')).toBeNull();
      for(const patch of [{topics:[0]},{count:101},{pace:23},{source:'x'},{status:'bad'},{mode:'other'}]){
        localStorage.setItem(key,JSON.stringify({...testPlan,...patch}));
        expect(getSetup('free-a')).toBeNull();
      }
    }finally{localStorage.removeItem(key);}
  });
});

describe('C1 3.5 · transferencia y reanudación',()=>{
  const classified={...bank,questions:questions.map(q=>({...q,studySectionKey:'2.1'}))};
  it('respects distinct first attempts, 24 hours, topic and section, and collects one event per session',()=>{
    const day=86400000;
    const miss=attempt(0,day+30000,{confidence:'sure'});
    const early=attempt(3,360000,{isCorrect:true});
    const same=attempt(0,5000,{isCorrect:true});
    const other=attempt(1,15000,{isCorrect:true});
    const first=attempt(6,0,{confidence:'unsure',isCorrect:true});
    expect(learning(classified,[miss],now-31000).contrast).toHaveLength(0);
    expect(learning(classified,[miss,early,same,other],now).contrast[0].id).toBe('6');
    const result=learning({...classified,activity:[miss,first]},[miss,early,same,other,first,attempt(9,0,{isCorrect:true})],now);
    expect(result.observations).toBe(1);
    expect(result.applied).toBe(0);
    expect(result.contrast).toHaveLength(0);
    expect(result.confidence.sure).toEqual([0,1]);
    expect(learning(classified,[miss,{...first,confidence:'sure'}],now).applied).toBe(1);
    expect(learning(bank,[miss,first],now).observations).toBe(0);
    expect(learning(classified,[miss,{...first,sessionId:miss.sessionId}],now).observations).toBe(0);
  });
  it('prioritises high-confidence mistakes, and a lucky guess cannot count as mastery',()=>{
    const trials=[attempt(0,200000),attempt(1,800000),attempt(2,800000,{confidence:'sure'}),attempt(3,90000000,{isCorrect:true}),attempt(3,800000,{isCorrect:true,confidence:'guess'})];
    const plan=run(trials,classified);
    expect(plan.plan[0].q.id).toBe('2');
    expect(plan.plan[0].conflict).toBe(true);
    expect(plan.transfer[0].conflict).toBe(true);
    expect(plan.bank.find(q=>q.question.id==='3')?.last?.doubt).toBe(true);
    expect(plan.topics.reduce((n,t)=>n+t.consolidated,0)).toBe(0);
    const p={...initial(),trials};
    expect(persist('fixture',p)).toBe(true);
    expect(readProgress('fixture').trials[2].confidence).toBe('sure');
    clearLocal('fixture');
  });
  it('limits only the planned round, deduplicating the same activity in local history',()=>{
    const trials=[attempt(0,900000)];
    const base={trials,now,ctx:{...classified,activity:trials},entries:[],calendar:defaults(),days:null,minutes:20 as const};
    expect(itinerary({...base,source:'external'}).plan.every(p=>p.q.originLabel==='Externo')).toBe(true);
    expect(itinerary({...base,reviewLimit:0}).plan.every(p=>p.kind==='contrast'||p.kind==='fresh')).toBe(true);
    expect(itinerary({...base,freshLimit:0}).plan.map(p=>p.q.id)).toEqual(['0']);
    expect(itinerary({...base,daily:5}).plan).toHaveLength(4);
    expect(itinerary({...base,freshLimit:2}).plan).toHaveLength(2);
    expect(poolFor(run(trials).bank,testPlan,bank).pool).toHaveLength(210);
  });
  it('combines multiple sections, number boundaries, recent attempts and the whole selected topic',()=>{
    const ctx={...bank,concepts:[0,1,2].map(n=>({topicNumber:1,id:'g'+n,title:'Bloque',questions:[questions[n*3]]}))};
    const plan=run([attempt(0,5000),attempt(3,10000),attempt(6,90000000)],ctx);
    const one={...initialSettings(),topic:1,sections:['g0','g1'],from:1,to:7};
    const ids=(v:Settings)=>poolFor(plan.bank,v,ctx,now).pool.map(row=>row.question.id);
    expect(ids(one)).toEqual(['0','3']);
    expect(ids({...one,recent:1})).toEqual(['0']);
    expect(ids({...one,sections:[],recent:24})).toEqual(['0','3']);
    expect(ids({...one,from:4})).toEqual(['3']);
    expect(ids({...one,from:9})).toEqual([]);
    const pool=poolFor(plan.bank,{...one,to:0,sections:[]},ctx,now).pool;
    expect(choose(pool,{...one,all:true},plan,1)).toHaveLength(70);
  });
  it('keeps only a per-user snapshot and rejects stale or incomplete selections',()=>{
    const items=[{id:'0',text:'Ficticio',options:['Uno','Dos'],reason:'Explicación',key:0}];
    const started=Date.now()-4000;
    const data={index:0,answers:[0],flags:[false],confidence:[null],times:[2300],visited:[1],before:[-1],started};
    const d=stash('learner',{items,name:'Ejemplo'},data);
    expect(readDraft('learner')).toEqual(d);
    expect(readDraft('second')).toBeNull();
    expect(JSON.stringify(d)).not.toMatch(/Ficticio|Uno|Dos|Explicación/);
    expect(version([{...items[0],text:'Corregido'}])).not.toBe(d.version);
    expect(restore(bank,d)?.theory[0].id).toBe('0');
    expect(restore(bank,{...d,theory:['unavailable']})).toBeNull();
    expect(restore(bank,{...d,cases:['unavailable']})).toBeNull();
    forget('learner',started-1);expect(readDraft('learner')).not.toBeNull();
    clearLocal('learner');expect(readDraft('learner')).toBeNull();
  });
});
