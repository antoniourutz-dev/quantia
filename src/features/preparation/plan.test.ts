import {describe,expect,it} from 'vitest';
import {asDuration,availableTargets,defaults,historySummary,localKey,normalizeCalendar,planWeek,shift,translate,type Evidence} from './plan';
import {analyze,examPace,markedDecisions,scenario,type AnswerEvidence} from './analysis';
import {causeOfWeek, type Entry} from './usePreparation';

const today=new Date(2026,11,21,17);
const facts:Evidence={errors:0,pending:0,canExam:true,canCase:false,canAptitude:false};
const t=translate('es');
describe('Semana de preparación',()=>{
  it('recorre siete fechas locales al pasar de mes, año y hora de verano',()=>{
    for(const start of [new Date(2026,11,29,23),new Date(2026,2,27),new Date(2026,9,23)]){
      const days=planWeek(start,defaults(),null,facts,t);
      expect(new Set(days.map(d=>localKey(d.day))).size).toBe(7);
      expect(days.map(d=>d.day.getDay())).toEqual(Array.from({length:7},(_,i)=>(i+start.getDay())%7));
      expect(days.find(d=>d.day.getDay()===0)?.goal).toBe('rest');
    }
  });
  it('prioriza el primer día libre para estudiar, respeta descansos y ajustes expresos',()=>{
    const cal=defaults();
    cal[1].minutes=0;
    expect(planWeek(today,cal,null,{...facts,errors:3,pending:4},t).slice(0,2).map(d=>d.goal)).toEqual(['rest','repair']);
    expect(planWeek(today,cal,null,{...facts,pending:3},t)[1].goal).toBe('recall');
    cal[2].target='mixed';
    expect(planWeek(today,cal,null,{...facts,errors:4},t)[1].goal).toBe('mixed');
  });
  it('no asigna trabajo el día del examen ni después, y reduce el repaso de la víspera',()=>{
    const list=planWeek(today,defaults(),1,facts,t);
    expect(list.map(d=>d.goal)).toEqual(['recall','examDay','past','past','past','past','past']);
    expect(list.reduce((n,d)=>n+d.minutes,0)).toBe(10);
    expect(planWeek(today,defaults(),-1,facts,t).every(d=>!d.minutes)).toBe(true);
  });
  it('exige tiempo suficiente y acceso antes de abrir un simulacro',()=>{
    const cal=defaults();
    for(const minutes of [60,75,150] as const){
      cal[1]={minutes,target:'exam'};
      const [a,b]=planWeek(today,cal,null,facts,t);
      expect(a.examCount).toBe(minutes===150?100:minutes===75?50:undefined);
      if(minutes>=75)expect(b.goal).toBe('repair');
      expect(planWeek(today,cal,null,{...facts,canExam:false},t)[0].goal).not.toBe('exam');
    }
    expect(availableTargets({...facts,canRepair:false},30)).toEqual(['auto','learn','recall','mixed']);
    expect(asDuration(150)).toBe(60);
  });
  it('no vuelve a programar un simulacro automático tras otro reciente',()=>{
    const cal=defaults();
    cal[1].minutes=75;
    expect(planWeek(today,cal,null,facts,t)[0].goal).toBe('exam');
    expect(planWeek(today,cal,null,{...facts,lastExam:localKey(shift(today,-1))},t)[0].goal).not.toBe('exam');
  });
  it('valida preferencias de los siete días y descarta datos dañados',()=>{
    expect(normalizeCalendar(defaults())).toEqual(defaults());
    expect(normalizeCalendar([])).toBeNull();
    expect(normalizeCalendar(defaults().fill({minutes:90,target:'auto'} as never))).toBeNull();
    expect(normalizeCalendar(defaults().fill({minutes:30,target:'unknown'} as never))).toBeNull();
  });
  it('descarta duplicados, sesiones futuras y sesiones fuera de los siete días',()=>{
    const summary=(id:string,n:number)=>({id,mode:'simulacro' as const,score:2,total:5,startedAt:'',finishedAt:shift(today,n).toISOString(),title:'test'});
    const h=historySummary([summary('1',-6),summary('1',-6),summary('2',0),summary('3',1),summary('4',-7)],today);
    expect(h.questions).toBe(10);
    expect(h.recent.size).toBe(2);
    expect(h.lastExam).toBe(localKey(today));
  });
  it('usa la causa más repetida y la más reciente en caso de empate, nunca datos caducados',()=>{
    const entry=(n:number,reason:Entry['reason']):Entry=>({day:localKey(shift(today,n)),session:'s',question:1,reason});
    const rows=[entry(-7,'confusion'),entry(-6,'confusion'),entry(-2,'reading')];
    expect(causeOfWeek(rows,today)).toBe('reading');
    expect(causeOfWeek([...rows,entry(0,'confusion')],today)).toBe('confusion');
    expect(causeOfWeek([rows[0],entry(1,'time')],today)).toBeUndefined();
  });
});
const answers:AnswerEvidence[]=[
  {number:1,outcome:'wrong',time:20000,topic:'A'},
  {number:2,outcome:'wrong',time:4000,topic:'A',changedFromCorrect:true},
  {number:3,outcome:'right',time:8000,topic:'B',flagged:true},
  {number:4,outcome:'blank',time:123456,topic:'B'},
  {number:5,outcome:'right',time:6000,topic:'B'},
];
describe('Corrección formativa',()=>{
  it('distingue cambios de respuesta, dudas acertadas y blancos sin duplicar atajos',()=>{
    const d=analyze(answers);
    expect(d.main?.count).toBe(2);
    expect(d.priority.map(a=>a.number)).toEqual([2,4,3,1]);
    expect(d.median).toBe(7);
    expect(analyze(answers.slice(0,2)).median).toBeNull();
    expect(analyze([answers[4]]).priority).toEqual([]);
  });
  it('mide el coste de dejar en blanco las dudas contestadas, sin contar dos veces las que ya eran blancas',()=>{
    const marked=answers.map(a=>({...a,flagged:a.number<=4}));
    const result=markedDecisions(marked,'quarter');
    expect(result).toMatchObject({right:1,wrong:2,original:{scoreBase10:3},skipped:{scoreBase10:2,unanswered:4}});
    expect(markedDecisions([marked[3]],'none')).toBeNull();
    expect(markedDecisions([{...answers[0],flagged:true},answers[4]],'quarter')?.skipped.scoreBase10).toBe(5);
  });
  it('calcula el reloj restante, incluido el margen de revisión, sin cambiar el límite',()=>{
    const pace=examPace(50,10);
    expect(pace).toMatchObject({seconds:4500,reserve:450,average:81});
    expect(pace.milestones[1]).toEqual({number:25,left:2475});
    expect(pace.milestones[3]).toEqual({number:50,left:450});
    expect(examPace(100,0).average).toBe(90);
    expect(examPace(6,25).milestones[3].left).toBe(135);
  });
  it('aplica la penalización real y limita los cambios hipotéticos sin mutar el intento',()=>{
    const before=JSON.stringify(answers);
    expect(scenario(answers,'quarter',0,0).scoreBase10).toBe(3);
    expect(scenario(answers,'none',1,0).scoreBase10).toBe(6);
    expect(scenario(answers,'third',1,0).scoreBase10).toBeCloseTo(16/3);
    expect(scenario(answers,'third',80,8).scoreBase10).toBe(10);
    expect(scenario(answers,'quarter',-1,NaN).scoreBase10).toBe(3);
    expect(JSON.stringify(answers)).toBe(before);
  });
});
