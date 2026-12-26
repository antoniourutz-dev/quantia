import { describe,it,expect } from 'vitest';
import { defaults } from '../preparation/plan';
import { curriculum,hydrate,catalogue,type Row } from './catalogue';
import { allowed } from './guard';
import { itinerary,examSample,type Trial } from './route';
import type { Context } from '../kuantia3/record';
import type { Question } from '../../types';
import { initial,persist,readProgress,clearLocal } from './progress';

const now=Date.parse('2026-03-30T12:00:00+02:00'),day=86400000;
const questions=Array.from({length:340},(_,i):Question=>({id:String(i),category:'Tema '+(i%34+1)+'. Asunto',
  studySectionKey:'group',number:i,text:'',correctAnswer:'a',options:[],explanation:'',syllabus:'specific',questionScope:'specific'}));
const ctx:Context={userId:'profile',questions,concepts:[],activity:[],cases:[],practicalUnavailable:false};
const base={ctx,now,days:null,minutes:20,calendar:defaults(),entries:[],trials:[]};
function event(question:number,ago:number,right:boolean,other:Partial<Trial>={}):Trial{
  return {questionId:String(question),sessionId:String(ago),answeredAt:new Date(now-ago).toISOString(),isCorrect:right,...other};
}
describe('C1 · itinerario',()=>{
  it('distributes cold starts and never duplicates questions',()=>{
    const r=itinerary(base);
    expect(r.first).toBe(true);
    expect(new Set(r.plan.map(p=>p.number)).size).toBe(20);
    expect(new Set(r.plan.map(p=>p.q.id)).size).toBe(20);
  });
  it('ignores future answers and deduplicates a corrected decision in the same session',()=>{
    const r=itinerary({...base,trials:[event(0,day,false,{sessionId:'s'}),event(0,60000,true,{sessionId:'s'}),event(1,-6000,false),event(2,day,false,{sessionId:''})]});
    expect(r.review).toHaveLength(0);expect(r.pending).toHaveLength(1);
    expect(r.covered).toBe(1);
  });
  it('keeps mistakes out during cooldown and offers another question from the same section and topic',()=>{
    const trials=[event(0,599999,false)];
    const r=itinerary({...base,trials});
    expect(r.plan[0]).toMatchObject({number:1,kind:'contrast'});
    expect(r.plan.map(p=>p.q.id)).not.toContain('0');
    expect(itinerary({...base,trials,now:now+1}).plan[0]).toMatchObject({kind:'repair',q:{id:'0'}});
    const short=itinerary({...base,trials,ctx:{...ctx,questions:questions.slice(0,34)}});
    expect(short.transfer).toHaveLength(0);
  });
  it('spaces questions on the same topic without changing the highest priority or dropping items',()=>{
    const r=itinerary({...base,minutes:10,trials:[event(0,day,false)]});
    const numbers=r.plan.map(p=>p.number);
    expect(r.plan[0].kind).toBe('repair');
    expect(r.plan).toHaveLength(10);
    expect(numbers.filter(n=>n===1).length).toBeGreaterThan(1);
    expect(numbers.every((n,i)=>n!==numbers[i-1]&&n!==numbers[i-2])).toBe(true);
    const single=itinerary({...base,ctx:{...ctx,questions:questions.filter(q=>q.category===questions[0].category)}});
    expect(single.plan).toHaveLength(10);
    expect(new Set(single.plan.map(p=>p.q.id)).size).toBe(10);
  });
  it('spreads an equally overdue backlog across topics before adding a second item from any topic',()=>{
    const trials=questions.map((_,i)=>event(i,day,false));
    const r=itinerary({...base,trials,minutes:20});
    expect(r.plan).toHaveLength(20);
    expect(new Set(r.plan.map(p=>p.number)).size).toBe(20);
    expect(r.plan.every(p=>p.kind==='repair')).toBe(true);
    const priority=itinerary({...base,trials:[...trials,event(82,2*day,false)]});
    expect(priority.plan[0].q.id).toBe('82');
  });
  it('requires confident retrieval after 24 h and renews long-term checks even after consolidation',()=>{
    const trials=[event(0,0,true)];
    let at=now;
    for(const interval of [1,3,7,14,30,30]){
      const due=at+interval*day;
      const before=itinerary({...base,trials,now:due-1});
      expect(before.pending[0].due).toBe(due);
      expect(before.topics[0].consolidated).toBe(trials.length>1?1:0);
      expect(itinerary({...base,trials,now:due}).review[0].kind).toBe('recall');
      at=due;trials.push(event(0,now-at,true));
    }
    for(const patch of [{blank:true},{doubt:true},{isCorrect:false}]){
      const r=itinerary({...base,trials:[...trials,event(0,now-at-day,true,patch)],now:at+day});
      expect(r.topics[0].consolidated).toBe(0);
    }
  });
  it('distinguishes confidence, blanks, slow answers and repeated mistakes',()=>{
    const trials=[event(2,day,false),event(2,3600000,false),event(0,3600000,true,{doubt:true}),
      event(1,3600000,false,{blank:true}),event(3,day,true,{timeMs:117000})];
    const r=itinerary({...base,trials});
    expect(r.review.map(q=>q.kind)).toEqual(['repeat','blank','doubt','slow']);
    expect(r.priorities[0].number).toBe(3);
  });
  it('links the reported cause to the original question and to a transfer task',()=>{
    const trials=[event(1,30000,false,{sessionId:'local',position:3})];
    const r=itinerary({...base,trials,entries:[{day:'2026-03-30',session:'local',question:3,reason:'confusion'}]});
    expect(r.transfer[0].reason).toBe('confusion');
    expect(r.pending[0].reason).toBe('confusion');
  });
  it('advances only after spaced retrieval and resets after a lapse',()=>{
    const trials=[event(0,4*day,true),event(0,3*day,true),event(0,2*day,true)];
    expect(itinerary({...base,trials}).review[0].q.id).toBe('0');
    const again=[...trials,event(0,0,true)];
    expect(itinerary({...base,trials:again}).pending[0].due).toBe(now+7*day);
    expect(itinerary({...base,trials:[...again,event(0,-day,false)],now:now+day}).pending[0].due).toBe(now+day+600000);
  });
  it('uses the available calendar, limits the last day and stops after the exam',()=>{
    const trials=questions.slice(0,30).map((_,i)=>event(i,2*day,false));
    expect(itinerary({...base,trials,days:2}).plan.filter(p=>p.kind==='repair').length)
      .toBeGreaterThan(itinerary({...base,trials,days:90}).plan.filter(p=>p.kind==='repair').length);
    const r=itinerary({...base,trials,days:1});
    expect(r.totalMinutes).toBe(10);expect(r.plan).toHaveLength(10);
    expect(r.plan.every(p=>p.kind==='repair')).toBe(true);
    expect(itinerary({...base,days:1}).plan).toHaveLength(0);
    for(const days of [-1,0])expect(itinerary({...base,days,trials}).plan).toHaveLength(0);
    expect(itinerary({...base,days:7,minutes:10}).totalMinutes).toBe(170);
  });
  it('fits a slower median pace, ignores outliers and uses separate budgets',()=>{
    const trials=[80000,90000,85000,90000,90000,600000].map((timeMs,i)=>event(i,12000,true,{timeMs}));
    const r=itinerary({...base,trials,minutes:10});
    expect(r.seconds).toBe(105);expect(r.plan).toHaveLength(5);
    expect(itinerary({...base,trials:trials.slice(0,4)}).seconds).toBe(60);
  });
  it('carries overload past rest days, reserves dedicated slots and reports real recoveries',()=>{
    const calendar=defaults();
    calendar[2]={minutes:0,target:'auto'};
    calendar[3]={minutes:75,target:'exam'};
    const trials=questions.slice(0,20).map((_,i)=>event(i,day,false));
    const r=itinerary({...base,trials,calendar,minutes:10});
    expect(r.week.map(w=>w.backlog).slice(0,4)).toEqual([10,10,10,0]);
    const fixed=itinerary({...base,trials:[...trials,event(1,0,true),event(2,0,true,{doubt:true}),event(3,0,false,{blank:true})]});
    expect(fixed.impact).toMatchObject({corrected:1,right:1,doubts:1,blanks:1,wrong:0});
  });
  it('samples complete exams without duplicates or topic bias',()=>{
    const exam=examSample(questions,100,518);
    expect(new Set(exam.map(q=>q.id)).size).toBe(100);
    expect(new Set(exam.map(q=>q.category)).size).toBe(34);
    expect(()=>examSample(questions.slice(0,49),50,15)).toThrow();
  });
});

describe('C1 · laboratorio aislado',()=>{
  it('rejects unknown POST, logout-all, other hosts, unsupported verbs and table mutations',()=>{
    const host='https://mock.supabase.co';
    const ok=(p:string,m:string)=>allowed(host,new URL(p,host),m);
    expect(ok('/rest/v1/rpc/get_c1_personal_coach_bootstrap','POST')).toBe(true);
    expect(ok('/rest/v1/preguntas','GET')).toBe(true);
    const mine='/rest/v1/user_notes?select=question_id,content&user_id=eq.fixture&question_id=in.(3,8)';
    expect(ok(mine,'GET')).toBe(true);
    expect(ok('/rest/v1/user_notes','GET')).toBe(false);
    expect(ok('/rest/v1/user_highlights_v2','GET')).toBe(false);
    expect(ok(mine.replace('id=eq.','id=neq.'),'GET')).toBe(false);
    expect(ok(mine.replace('question_id,content','*'),'GET')).toBe(false);
    expect(ok(mine,'POST')).toBe(false);
    expect(ok('/auth/v1/logout','POST')).toBe(false);
    expect(ok('/auth/v1/logout?scope=local','POST')).toBe(true);
    expect(ok('/rest/v1/rpc/record_practice','POST')).toBe(false);
    expect(ok('https://other.supabase.co/rest/v1/preguntas','GET')).toBe(false);
    for(const method of ['POST','PUT','PATCH','DELETE'])expect(ok('/rest/v1/preguntas',method)).toBe(false);
  });
  it('ignores private or incomplete case inputs before planning',()=>{
    const pack=catalogue({topics:[],theory:[{id:'1',topicId:'t'},{id:'2',topicId:'t'},{id:'3',topicId:'draft'}],
      cases:[{case:{id:'p',title:'Example',case_number:1,source_title:'',source_pages:[],statement:'',curriculum_key:curriculum},
        questionIds:['4','5']}],activity:[]},[{id:'t',number:1,title:'Uno',resources:[]}],new Set(['1','3','4']),'uid');
    expect(pack.bank.questions.map(q=>q.id)).toEqual(['1']);
    expect(pack.bank.cases).toHaveLength(0);expect(pack.bank.practicalUnavailable).toBe(true);
  });
  it('never scores missing, private, incomplete or unapproved data',()=>{
    const row:Row={id:'5',numero:4,pregunta:'Enunciado',opcion_a:'a',opcion_b:'b',opcion_c:'c',opcion_d:'d',respuesta_correcta:'B',
      explicacion:'Razón',explicacion_editorial:null,question_origin:'own',ley_referencia:null,audit_status:'approved',
      curriculum_key:curriculum,private_owner_user_id:null};
    expect(hydrate(row).correctAnswer).toBe('b');
    for(const patch of [{audit_status:'review'},{private_owner_user_id:'uid'},{respuesta_correcta:'?'},{opcion_b:''},{curriculum_key:'other'}])
      expect(()=>hydrate({...row,...patch})).toThrow();
    expect(()=>hydrate(undefined)).toThrow();
  });
  it('isolates trial records by learner and omits unrelated fields',()=>{
    const sample={...event(3,day,true),text:'private text'};
    expect(persist('test-a',{...initial(),trials:[sample]})).toBe(true);
    expect(readProgress('test-b').trials).toHaveLength(0);
    expect(JSON.stringify(readProgress('test-a'))).not.toContain('private text');
    expect(readProgress('test-a').trials).toHaveLength(1);
    clearLocal('test-a');expect(readProgress('test-a').trials).toHaveLength(0);
  });
});
