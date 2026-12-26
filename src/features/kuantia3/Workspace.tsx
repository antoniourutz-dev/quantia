import TopicIcon from '../../components/TopicIcon';
import { useMemo, useState, useRef, useEffect, type ReactNode } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, Clock3, Flag, Layers, ListChecks, RotateCcw, Search, Shapes, Sparkles, Target, Timer, Trophy, type LucideIcon } from 'lucide-react';
import type { Question } from '../../types';
import type { CoachCase } from '../../lib/c1PersonalCoach';
import { buildC1TodayPlan } from '../../lib/c1PersonalCoach';
import { selectC1ConceptMission } from '../../lib/c1ConceptMastery';
import { DAILY_DURATION_OPTIONS, type DailyDuration } from '../../lib/dailyDuration';
import { families, type Family } from '../aptitudes/model';
import { aptitudeRecord, clean, getRecord, labels, percentage, type Attempt, type Context, type Status } from './record';
import Summit from './Summit';
import { ExamGuide } from '../preparation/ExamGuide';
import { Week,ScheduledToday,type WeekInput } from '../preparation/Week';
import { asDuration,type Slot } from '../preparation/plan';
import './workspace.css';

import { RouteNav,type Section } from '../preparation/RouteNav';
export type Action =
 | { kind:'practice'; title:string; theory:Question[]; practical?:CoachCase }
 | { kind:'study'; topic:number; anchor?:string }
 | { kind:'exam'; count:50|100 }
 | { kind:'aptitudes'; family?:Family }
 | { kind:'gold'|'bank'|'tests'|'stats'|'settings'|'classic' };
export type GoldState={title:string; detail:string; resume?:boolean};
export type Position={tab:Section; topic:number|null; query:string; filter:Status|'all'};
export const home:Position={tab:'Hoy',topic:null,query:'',filter:'all'};
type Props={
  agenda:WeekInput;
  pilot?:{
    heading?:ReactNode; resources?:ReactNode; study?:ReactNode; topicTools?:(n:number)=>ReactNode;
    hero:(time:ReactNode)=>ReactNode; insights:ReactNode; today:ReactNode;
    shortcuts:ReactNode; training:(extra:ReactNode)=>ReactNode; openErrors:()=>void;
    planned:Question[]; review:Question[]; nextReview:number;
    topics:{number:number;consolidated:number;ready:number;issues:number}[];
    adaptive?:{goal:'mixed'|'repair'|'recall'|'rest';reason:string;minutes:DailyDuration|0};
  };
  context:Context|null; attempts:Attempt[]; minutes:DailyDuration; setMinutes:(m:DailyDuration)=>void;
  days:number|null; gold?:GoldState; blocked?:boolean; canStudy:boolean; canExam:boolean;
  onAction:(a:Action)=>void; notice?:ReactNode; offline?:boolean; demo?:boolean;
  position:Position; move:(p:Position)=>void;
};
function LinkRow({icon:Icon,label,info,go,tone='',disabled=false}:{icon:LucideIcon;label:string;info:string;go:()=>void;tone?:string;disabled?:boolean}){
  return <button className="k3-row" onClick={go} disabled={disabled}>
    <span className={'k3-icon '+tone}><Icon size={20}/></span><span><strong>{label}</strong><small>{info}</small></span><ChevronRight size={17}/>
  </button>;
}
function Metric({value,label,detail}:{value:string;label:string;detail:string}){
  return <div className="k3-metric"><small>{label}</small><b>{value}</b><small>{detail}</small></div>;
}
function Tag({status}:{status:Status}){
  return <span className={'k3-tag k3-'+status}>{labels[status]}</span>;
}
const empty:Context={userId:'',concepts:[],questions:[],activity:[],cases:[],practicalUnavailable:false};
const fill=(part:number,total:number)=>total?(100*part/total)+'%':'0%';
const num=(n:number)=>String(n).padStart(2,'0');
export default function Workspace({agenda,pilot,context,attempts,minutes,setMinutes,days,gold,canStudy,canExam,blocked,onAction:go,notice,offline,demo,position,move}:Props){
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),60_000);
    return ()=>clearInterval(timer);
  },[]);
  const root=useRef<HTMLDivElement>(null);
  const {tab,topic,query,filter}=position;
  const navigate=(tab:Section,topic:number|null=null,filter:Position['filter']='all')=>{
    move({...home,tab,topic,filter});
    if((root.current?.getBoundingClientRect().top??0)<0) root.current?.scrollIntoView({block:'start'});
    root.current?.querySelector<HTMLButtonElement>('[data-tab="'+tab+'"]')?.focus({preventScroll:true});
  };
  const ctx=context??empty;
  const report=useMemo(()=>getRecord(ctx,now),[ctx,now]);
  const {stats,days:week,repair,errors,seen,covered}=report;
  const topics=pilot?report.topics.map(topic=>{
    const current=pilot.topics.find(t=>t.number===topic.number);
    if(!current)return topic;
    const status:Status=topic.stats.reinforce?'repair':current.ready?'review':
      current.consolidated===topic.stats.total?'secure':current.issues||topic.seen?'active':topic.status;
    return {...topic,status,stats:{...topic.stats,mastered:current.consolidated}};
  }):report.topics;
  const mastered=pilot?pilot.topics.reduce((v,t)=>v+t.consolidated,0):stats.mastered;
  const due=pilot?.review??report.due;
  const nextReview=pilot?.nextReview??report.nextReview;
  const skills=useMemo(()=>aptitudeRecord(attempts),[attempts]);
  const near=days!==null && days>=0 && days<=7;
  const plan=useMemo(()=>buildC1TodayPlan({...ctx,minutes,now,examNear:near}),[ctx,minutes,now,near]);
  const practical=ctx.cases.find(c=>c.case.id===plan.case?.id);
  const selected=topics.find(t=>t.number===topic);
  const read=(n:number,anchor?:string)=>go({kind:'study',topic:n,anchor});
  const practice=(theory:Question[],title:string,practical?:CoachCase)=>go({kind:'practice',theory:theory.slice(0,minutes),title,practical});
  const train=(questions:Question[],title:string)=>{
    const picked=selectC1ConceptMission(questions,ctx.activity,minutes,Date.now());
    practice(picked.length?picked:questions,title);
  };
  const reading=plan.kind==='study' && plan.study && canStudy ? plan.study : null;
  const actionable=Boolean(reading||plan.theory.length||practical);
  const planIds=new Set(plan.theory.map(q=>q.id));
  const reviewCount=[...repair,...due].filter(q=>planIds.has(q.id)).length;
  const activityMax=Math.max(1,...week.map(d=>d.total));
  const priority=skills.priority?.family;
  const when=(ts:number)=>new Date(Math.ceil(ts/60000)*60000).toLocaleString('es-ES',{weekday:'short',hour:'2-digit',minute:'2-digit'});
  const selectedTopic=topics.find(t=>t.questions.some(q=>plan.theory[0]?.id===q.id));
  const privateItems=ctx.questions.some(q=>q.id.startsWith('external-preview:'));
  const rehearsal=report.alternatives.slice(0,Math.min(minutes,5));
  const continuation=gold?.resume;
  const weakest=topics.filter(row=>row.stats.reinforce>0).sort((a,b)=>b.stats.reinforce-a.stats.reinforce)[0];
  const runSlot=(slot:Slot)=>{
    if(pilot&&!slot.minutes){navigate('Entrenar');return;}
    const limit=asDuration(slot.minutes);
    setMinutes(limit);
    if(slot.goal==='exam'&&slot.examCount&&canExam){go({kind:'exam',count:slot.examCount});return;}
    if(slot.goal==='aptitude'){go({kind:'aptitudes',family:priority});return;}
    if(slot.goal==='learn'){
      const topic=topics.find(t=>t.status==='new')??weakest??selectedTopic;
      if(topic&&canStudy){read(topic.number);return;}
      navigate('Estudiar',topic?.number);return;
    }
    if(slot.goal==='case'){
      const next=ctx.cases.filter(c=>c.questionIds.length>0&&c.questionIds.length*2<=limit)
        .sort((a,b)=>a.progress.completeAttempts-b.progress.completeAttempts||
          (a.progress.latestCompleteScore??0)-(b.progress.latestCompleteScore??0))[0];
      if(next){go({kind:'practice',title:next.case.title,theory:[],practical:next});return;}
      navigate('Entrenar');return;
    }
    const qs=pilot&&slot.offset===0&&pilot.adaptive?pilot.planned:slot.goal==='repair'?repair:slot.goal==='recall'&&due.length?due:selectC1ConceptMission(ctx.questions,ctx.activity,limit,Date.now());
    if(!qs.length){navigate('Entrenar');return;}
    go({kind:'practice',title:slot.goal==='repair'?'Laboratorio de fallos':slot.goal==='recall'?'Repaso de la semana':'Práctica mixta',theory:qs.slice(0,limit)});
  };
  const schedule={...agenda,demo,adaptive:pilot?.adaptive,lab:!!pilot,locale:'es' as const,run:runSlot,days,busy:blocked,
    evidence:{errors:repair.length,pending:due.length,area:weakest?.title,canExam,canCase:!!ctx.cases.length,canAptitude:true}};
  const selectedIds=useMemo(()=>new Set(selected?.questions.map(q=>q.id)),[selected]);
  const details=topics.filter(t=>(filter==='all'||filter===t.status) &&
    clean([t.number,num(t.number),t.title,context?.topicTitles?.find(x=>x.number===t.number)?.official,...t.concepts.map(c=>c.title)].join(' ')).includes(clean(query)));
  const nav=<RouteNav locale="es" active={tab} go={navigate} canExam={canExam}/>;
  const map=<section className="k3-panel k3-map">
    <header><h2>Mapa del temario</h2><button className="k3-link" onClick={()=>navigate('Estudiar')}>Explorar <ArrowRight size={15}/></button></header>
    <div className="k3-count"><b>{context?covered:'—'}</b><span> / {topics.length} temas practicados</span></div>
    <div className="k3-grid">{topics.map(t=><button key={t.number} className={'k3-'+t.status}
      title={t.title+' · '+labels[t.status]} aria-label={'Tema '+t.number+' · '+t.title+' · '+labels[t.status]}
      onClick={()=>navigate('Estudiar',t.number)}>{t.number}</button>)}</div>
    <div className="k3-legend">{(['secure','active','repair','review','new','empty'] as const).filter(s=>topics.some(t=>t.status===s)).map(s=>
      <span key={s}><i className={'k3-'+s}/>{labels[s]}</span>)}</div>
  </section>;
  const time=<div className="k3-time" role="group" aria-label="Tiempo disponible">
    <span><Clock3 size={16}/> Tengo</span>
    {DAILY_DURATION_OPTIONS.map(m=><button key={m} aria-label={m+' minutos'} aria-pressed={minutes===m} onClick={()=>setMinutes(m)}>{m}<span> min</span></button>)}
  </div>;
  const goldRow=gold&&<LinkRow icon={Sparkles} tone="k3-amber" label={gold.title} info={gold.detail} go={()=>go({kind:'gold'})}/>;
  const aptitudeRow=<LinkRow icon={Shapes} tone="k3-blue" label="Psicotécnicos y competencias" info={priority?'Refuerza '+families[priority][0].toLowerCase():'Ocho aptitudes y situaciones de oficina'} go={()=>go({kind:'aptitudes',family:priority})}/>;
  const errorRow=<LinkRow icon={RotateCcw} tone="k3-rose" label="Laboratorio de fallos" info={!context?'Consulta tus repasos':errors.length?errors.length+' por corregir · '+(repair.length===1?'1 disponible':repair.length+' disponibles'):'Sin fallos pendientes en teoría'} go={()=>pilot?pilot.openErrors():navigate('Entrenar')}/>;
  const chart=<section className="k3-panel">
    <header><h2>Últimos 7 días</h2><span className="k3-muted">{report.practiced} de 7 con práctica</span></header>
    <div className="k3-week">{week.map(({day,total,right},i)=><div key={i} aria-label={day.toLocaleDateString('es-ES')+', '+right+' aciertos de '+total}>
      <strong>{total}</strong><div><i style={{height:Math.max(3,100*total/activityMax)+'%'}}><span style={{height:fill(right,total)}}/></i></div>
      <small>{i===6?'Hoy':day.toLocaleDateString('es-ES',{weekday:'short'})}</small></div>)}</div>
    <small>Respuestas de teoría y casos. La parte verde indica los aciertos.</small>
  </section>;
  const hero=<section className="k3-hero">
    <Summit/>
    <div className="k3-hero-copy">
      <div className="k3-kicker"><span/> {near?'Recta final':'Tu sesión de hoy'}</div>
      <h1>{!context?'Prepara tu sesión':reading?'Estudia y practica':practical?plan.theory.length?'Del repaso al caso práctico':'Resuelve un caso práctico':reviewCount?'Afianza lo aprendido':plan.title.startsWith('Tema')?'Avanza en el temario':plan.title}</h1>
      <p aria-live="polite">{!context?'Tienes el temario y los entrenamientos a tu alcance.':reading?plan.description:
        actionable?[plan.theory.length?plan.theory.length+(plan.theory.length===1?' pregunta de teoría':' preguntas de teoría'):'',practical?'un caso de '+plan.caseQuestionCount+' preguntas':''].filter(Boolean).join(' y ')+'. ' +
        (reviewCount?(reviewCount===plan.theory.length?(reviewCount===1?'Repaso pendiente.':'Todas son de repaso.'):(reviewCount===1?'Una es':reviewCount+' son')+' de repaso.'):practical?'Practica con el caso completo.':plan.title.startsWith('Tema')?plan.title+'.':plan.description.split('. ').slice(1).join(' ')):plan.description}</p>
      {time}
      <button className="k3-primary" disabled={blocked} onClick={()=>reading?read(reading.topicNumber,reading.anchor):actionable?practice(plan.theory,plan.title,practical):go({kind:'tests'})}>
        {reading?'Abrir lectura':actionable?'Empezar sesión':'Elegir entrenamiento'}<ArrowRight size={18}/></button>
    </div>
  </section>;
  const meters=context&&<div className="k3-metrics">
    <Metric label="Cobertura" value={pilot&&seen>0&&seen*200<stats.total?'< 1 %':pilot&&seen<stats.total&&seen*200>=stats.total*199?'> 99 %':percentage(seen,stats.total)} detail={seen+' de '+stats.total+' preguntas'}/>
    <Metric label="Precisión" value={percentage(report.right,seen)} detail="Último intento por pregunta"/>
    <Metric label="Consolidadas" value={String(mastered)} detail={pilot?'Sin dudas y con 24 h de separación':'Aciertos separados por 24 h'}/>
    <Metric label="Casos completos" value={ctx.practicalUnavailable||!ctx.cases.length?'—':report.cases.length+' / '+ctx.cases.length}
      detail={ctx.practicalUnavailable?'Carga pendiente':ctx.cases.length?'Resueltos en una sesión':'Sin casos disponibles'}/>
  </div>;
  const results=<section className="k3-panel k3-skills">
    <header><h2>Perfil de aptitudes</h2><span className="k3-muted">{skills.covered} / 8 practicadas</span></header>
    <p>Hasta 20 ejercicios recientes por aptitud. El estilo de trabajo es privado y queda fuera de las notas.</p>
    {offline&&<small>Solo se muestran los datos de este dispositivo.</small>}
    {skills.breakdown.map(b=><button key={b.family} className="k3-skill" onClick={()=>go({kind:'aptitudes',family:b.family})}>
      <strong>{families[b.family][0]}</strong><span className="k3-track"><i style={{width:fill(b.right,b.total)}}/></span>
      <small>{b.total?b.right+'/'+b.total+' · '+b.time+' s de media':'Empezar'}</small><ChevronRight size={16}/>
    </button>)}
  </section>;
  return <div className="k3" ref={root} data-section={tab}>
    {nav}
    {notice}
    {pilot?.heading}
    {(tab==='Hoy'||tab==='Estudiar')&&pilot?.resources}
    {tab==='Hoy'&&<>
      <div className="k3-line"><span><CalendarDays size={16}/>{new Date(now).toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,s=>s.toUpperCase())}</span>
        {demo&&!agenda.onDate?<span>Administrativo C1</span>:<button className="k3-link" onClick={()=>agenda.onDate?agenda.onDate():go({kind:'settings'})}><Flag size={14}/>{days===null||days<0?'Fijar examen':days===0?'Examen hoy':days+' días para el examen'}</button>}</div>
      {pilot?<div className="ft-home">
        <div className="k3-stack ft-daily">
          <ScheduledToday {...schedule}>{pilot.hero(time)}</ScheduledToday>
          {pilot.today}
        </div>
        <div className="k3-stack ft-independent">{pilot.shortcuts}<Week {...schedule}/></div>
        <div className="k3-stack ft-snapshot">{map}{context&&chart}
          <section className="k3-panel ft-resources">{aptitudeRow}{errorRow}</section>
        </div>
      </div>:<div className="k3-columns">
        <div className="k3-stack">
          {continuation&&<div className="k3-resume">{goldRow}</div>}
          <ScheduledToday {...schedule}>
          {hero}
          {actionable&&<details className="k3-why"><summary>¿Por qué esta sesión?</summary>
            {selectedTopic&&<p>Empiezas por el tema {selectedTopic.number} · {selectedTopic.title}.</p>}
            {reading?<p>Lee el apartado y después comprueba lo aprendido con sus preguntas.</p>:<>
              {!!reviewCount&&<p>Recuperas {reviewCount===1?'una pregunta pendiente':reviewCount+' preguntas pendientes'} de corrección o de confirmación en una segunda sesión.</p>}
              {practical&&<p>El caso «{practical.case.title}» se incluye entero. Se reservan {plan.caseQuestionCount*2} minutos para resolverlo.</p>}
              <p>{plan.theory.length?'Calculamos un minuto por pregunta de teoría. ':''}Duración estimada de la práctica · {plan.estimatedMinutes} min.</p>
            </>}
            {privateItems&&<p>Las preguntas externas de vista previa se corrigen en la sesión y no se guardan en el historial.</p>}
          </details>}
          </ScheduledToday>
          <Week {...schedule}/>
          <section className="k3-panel"><header><h2>Por dónde seguir</h2><button className="k3-link" onClick={()=>navigate('Entrenar')}>Ver todo <ArrowRight size={15}/></button></header>
            {!continuation&&goldRow}{errorRow}{aptitudeRow}
          </section>
        </div>
        <div className="k3-stack">{map}{context&&chart}</div>
      </div>}
    </>}
    {tab==='Estudiar'&&pilot?.study}
    {tab==='Estudiar'&&!pilot?.study&&<>
      <header>{!pilot?.heading&&<h1>Tu temario</h1>}{!demo&&!pilot&&<button className="k3-link" onClick={()=>go({kind:'bank'})}>Banco de preguntas <ArrowRight size={15}/></button>}</header>
      {selected?<section className="k3-panel k3-stack ft-topic-page">
        <header><button className="k3-link" onClick={()=>move({...position,topic:null})}>← Todos los temas</button><Tag status={selected.status}/></header>
        <h2>Tema {selected.number} · {selected.title===('Tema '+selected.number)?'Ficha de estudio':selected.title}</h2>
        <p>{selected.seen} de {selected.stats.total} preguntas practicadas · {selected.stats.mastered} consolidadas · {selected.stats.reinforce} fallos</p>
        <div className="k3-actions">{canStudy&&<button className="k3-secondary" onClick={()=>read(selected.number)}><BookOpen size={17}/> Leer tema</button>}
          {!!selected.questions.length&&<button className="k3-primary" disabled={blocked} onClick={()=>train(selected.questions,'Tema '+selected.number)}>Practicar tema <ArrowRight size={17}/></button>}</div>
        {pilot?.topicTools?.(selected.number)}
        {!selected.stats.total&&<p>No hay preguntas disponibles aquí con tu selección actual.</p>}
        {selected.concepts.map(c=>{
          const qs=c.questions.filter(q=>selectedIds.has(q.id));
          if(!qs.length)return null;
          return <LinkRow key={c.id} icon={Layers} label={c.title} info={qs.length+' preguntas · Practicar apartado'} disabled={blocked} go={()=>train(qs,c.title)}/>;
        })}
      </section>:<section className="k3-panel ft-catalog">
        <div className="k3-search"><label><Search size={18}/><input aria-label="Buscar tema o apartado" placeholder="Buscar tema o apartado" value={query} onChange={e=>move({...position,query:e.target.value})}/></label>
          <select aria-label="Filtrar por estado" value={filter} onChange={e=>move({...position,filter:e.target.value as Position['filter']})}>
            <option value="all">Todos los estados</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
        {!details.length&&<p>No hay coincidencias. <button className="k3-link" onClick={()=>navigate('Estudiar')}>Quitar filtros</button></p>}
        {details.map(t=><button key={t.number} className="k3-topic" onClick={()=>move({...position,topic:t.number})}>
          <b>{num(t.number)}</b><span>{pilot&&<TopicIcon title={t.title}/>}<strong>{t.title}</strong><small>{t.seen} de {t.stats.total} practicadas</small>{pilot&&<i className="lab-level" aria-hidden="true"><i style={{width:100*t.seen/Math.max(1,t.stats.total)+'%'}}/></i>}</span><Tag status={t.status}/><ChevronRight size={16}/>
        </button>)}
      </section>}
    </>}
    {tab==='Entrenar'&&pilot&&pilot.training(<div className="ft-supplement">
      <section className="k3-panel"><h2>Otras modalidades</h2>{aptitudeRow}
        <LinkRow icon={RotateCcw} label="Repaso espaciado" disabled={blocked||!due.length}
          info={due.length?due.length+' pendientes · Practicar '+Math.min(due.length,minutes):Number.isFinite(nextReview)?'Disponible el '+when(nextReview):'Al día'}
          go={()=>practice(due,'Repaso espaciado')}/>
        {!!rehearsal.length&&<LinkRow icon={Layers} label="Aplicar lo aprendido" info="Otras preguntas de los apartados que fallaste"
          go={()=>practice(rehearsal,'Aplicar lo aprendido')}/>}
      </section>
      {results}
    </div>)}
    {tab==='Entrenar'&&!pilot&&<>
      <header><h1>Elige tu entrenamiento</h1>{time}</header>
      <div className="k3-columns"><div className="k3-stack">
        <section className="k3-panel"><h2>Laboratorio de fallos</h2>
          <p>{!context?'Esperando el historial.':errors.length?errors.length+' preguntas con el último intento incorrecto. Damos prioridad a los errores repetidos.':'Sin fallos de teoría pendientes. Puedes comprobar lo aprendido o abrir otro tema.'}</p>
          {!!repair.length&&<button className="k3-primary" disabled={blocked} onClick={()=>practice(repair,'Laboratorio de fallos')}>Corregir {Math.min(minutes,repair.length)} <RotateCcw size={16}/></button>}
          {errors.length>repair.length&&<small>Dejamos pasar 10 minutos tras cada fallo. Próxima corrección disponible · {when(report.nextRepair)}.</small>}
          {rehearsal.length>0&&<div className="k3-transfer">
            <h3>Comprueba si has entendido la idea</h3>
            <p>{rehearsal.length===1?'Prueba una pregunta nueva del mismo apartado que fallaste.':'Prueba '+rehearsal.length+' preguntas nuevas de los apartados en los que has fallado.'} Los fallos originales seguirán pendientes de repaso.</p>
            <button className="k3-secondary" disabled={blocked} onClick={()=>practice(rehearsal,'Aplicar lo aprendido')}>Probar con otras preguntas <ArrowRight size={16}/></button>
          </div>}
          {topics.filter(t=>t.stats.reinforce>0).sort((a,b)=>b.stats.reinforce-a.stats.reinforce).map(t=>
            <LinkRow key={t.number} label={t.title} icon={BookOpen} info={t.stats.reinforce+' por corregir · Ver tema '+t.number} go={()=>navigate('Estudiar',t.number)}/>)}
        </section>
        <section className="k3-panel"><h2>Repaso espaciado</h2><p>{due.length?due.length+' preguntas para confirmar lo aprendido en otra sesión.':pilot?'Los aciertos seguros vuelven tras 1, 3, 7, 14 y 30 días. Las dudas vuelven antes.':'Cuando hayan pasado 24 horas desde el primer acierto, podrás volver a comprobarlo.'}</p>
          {Number.isFinite(nextReview)&&<p>Siguiente repaso · {when(nextReview)}.</p>}
          {due.length>0&&<button className="k3-secondary" disabled={blocked} onClick={()=>practice(due,'Repaso espaciado')}>Repasar {Math.min(minutes,due.length)} <Check size={17}/></button>}</section>
        <section className="k3-panel"><h2>Casos prácticos</h2>
          {!ctx.cases.length&&<p>{ctx.practicalUnavailable?'Los casos no se han podido cargar.':'No hay casos disponibles ahora.'}</p>}
          {ctx.cases.map(c=><LinkRow key={c.case.id} icon={ListChecks} label={c.case.title} disabled={blocked}
            info={c.questionIds.length+' preguntas · '+(c.progress.latestCompleteScore===null?'Sin completar':'Último caso completo '+percentage(c.progress.latestCompleteScore,1))}
            go={()=>practice([],c.case.title,c)}/>)}
        </section>
      </div><div className="k3-stack"><section className="k3-panel"><h2>Otras modalidades</h2>{goldRow}{aptitudeRow}
        {!demo&&!pilot&&<LinkRow icon={Target} label="Test a tu medida" info="Elige origen, bloque y cantidad" go={()=>go({kind:'tests'})}/>}</section>{results}</div></div>
    </>}
    {tab==='Examinarme'&&<>
      {!pilot?.heading&&<h1>Ensayo de examen</h1>}
      <div className="k3-columns"><section className="k3-panel"><h2>Simulacro cronometrado</h2>
        <p>{demo?'Prueba reducida con preguntas de ejemplo. Cada fallo resta 0,25 en este ensayo. Verás la corrección al finalizar.':'Elige la longitud y confirma la configuración antes de empezar. Tendrás 90 segundos de media por pregunta y verás la corrección al final.'}</p>
        {demo&&<ExamGuide count={6} sessions={agenda.sessions} locale="es"/>}
        {canExam?(demo?[50] as const:[50,100] as const).map(n=><LinkRow key={n} icon={Timer} label={demo?'Iniciar prueba de 6 preguntas':n+' preguntas'} info={(demo?9:n*1.5)+' min · '+(demo?'Sin registro':'Configurar simulacro')} go={()=>go({kind:'exam',count:n})}/>):<LinkRow icon={Flag} label="Activar Simulacro" info="Ajustes de modalidades" go={()=>go({kind:'settings'})}/>}
      </section><section className="k3-panel"><h2>Antes de empezar</h2><p>Reserva el tiempo completo y deja las dudas para la segunda vuelta. Revisa las preguntas en blanco antes de entregar.</p>
        {aptitudeRow}<LinkRow icon={Trophy} label="Consultar mi progreso" info="Cobertura, aciertos y constancia" go={()=>navigate('Mi progreso')}/></section></div>
    </>}
    {tab==='Mi progreso'&&<>
      <header>{!pilot?.heading&&<h1>Mi expediente</h1>}{!demo&&!pilot&&<button className="k3-link" onClick={()=>go({kind:'stats'})}>Estadísticas completas <ArrowRight size={15}/></button>}</header>
      {meters}
      {pilot?.insights}
      {context&&<section className="k3-panel">
        <header><h2>Cómo evolucionan tus fallos</h2><button className="k3-link" onClick={()=>pilot?pilot.openErrors():navigate('Entrenar')}>Ir al laboratorio <ArrowRight size={15}/></button></header>
        <div className="k3-recovery">
          <Metric label="Corregidos" value={String(report.recovered)} detail="Último intento correcto tras un fallo"/>
          <Metric label="Recurrentes" value={String(report.recurring)} detail="Dos o más fallos y aún pendientes"/>
          <Metric label="Para confirmar" value={String(due.length)} detail="Aciertos que toca volver a comprobar"/>
        </div>
        {privateItems&&<small>Las preguntas externas de vista previa no guardan intentos y quedan fuera de tu historial.</small>}
      </section>}
      <div className="k3-columns"><div className="k3-stack">{context&&chart}{results}</div>
        <div className="k3-stack">{map}<section className="k3-panel"><h2>Próximo paso</h2>{errorRow}{goldRow}
          <LinkRow icon={BookOpen} label="Temas sin empezar" info="Busca contenido nuevo" go={()=>navigate('Estudiar',null,'new')}/>
          <p>Las cifras de teoría se calculan sobre tu banco disponible. {pilot?'Para consolidar una pregunta necesitas dos aciertos sin duda, separados al menos 24 horas. Un fallo, una duda o una respuesta en blanco reinician la comprobación.':'Consolidar exige acertar en sesiones distintas con 24 h de separación, sin errores intermedios.'}</p>
        </section></div></div>
    </>}
    {!demo&&!pilot&&<footer><button className="k3-link" onClick={()=>go({kind:'classic'})}>Ir al inicio clásico</button></footer>}
  </div>;
}
