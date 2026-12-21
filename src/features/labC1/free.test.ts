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
