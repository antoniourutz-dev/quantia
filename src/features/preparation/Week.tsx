import Summit from '../kuantia3/Summit';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,CalendarDays,Check,ChevronDown,ChevronUp,Clock3,Settings2,X} from 'lucide-react';
import {availableTargets,causes,defaults,historySummary,localKey,names,planWeek,strategies,translate,windows,type Calendar,type Evidence,type Minutes,type Slot,type Target} from './plan';
import {causeOfWeek,type PersonalPlan} from './usePreparation';
import type {PracticeSessionSummary} from '../../types';
import {getWeekdayLabels,type AppLocale} from '../../lib/locale';

export type WeekInput=Pick<WeekProps,'personal'|'sessions'|'request'|'onSeen'|'onDate'>;
export type WeekProps={
  personal:PersonalPlan;
  sessions:PracticeSessionSummary[];
  locale:AppLocale;
  days:number|null;
  evidence:Evidence;
  busy?:boolean;
  lab?:boolean;
  adaptive?:Pick<Slot,'goal'|'minutes'|'reason'>;
  demo?:boolean;
  request?:number;
  onSeen?:()=>void;
  run:(slot:Slot)=>void;
  onDate?:()=>void;
};
function safeCalendar(value:Calendar,e:Evidence):Calendar{
  return value.map(({target,minutes})=>({minutes,target:minutes&&availableTargets(e,minutes).includes(target)?target:'auto'}));
}
export function ScheduledToday(props:WeekProps & {children:ReactNode}){
  const {personal,evidence,locale,days,sessions,busy,run,onDate,children,demo}=props;
  const [alternative,setAlternative]=useState(false);
  const t=translate(locale);
  const now=new Date();
  const slot=planWeek(now,personal.calendar,days,{
    ...evidence,signal:causeOfWeek(personal.entries,now),lastExam:historySummary(sessions,now).lastExam,
  },t)[0];
  const rest=!slot.minutes;
  const show=!props.adaptive&&(personal.customized||days===0||days===1||(props.lab&&days!==null&&days<0));
  // A late exam-date response can leave the actual slot unchanged. Preserve
  // a voluntary practice choice in that case, especially on a rest day.
  const dayKey=localKey(slot.day);
  useEffect(()=>setAlternative(false),[dayKey,slot.goal,slot.minutes]);
  if(!show)return <>{children}</>;
  if(alternative)return <>
    <button className="kp-link" type="button" onClick={()=>setAlternative(false)}>
      <CalendarDays size={16}/> {t('Volver a mi plan semanal','Itzuli asteko planera')}
    </button>{children}
  </>;
  return <section className="kp-scheduled">
    <Summit/>
    <span>{t('Hoy','Gaur')}{!rest&&' · '+slot.minutes+' min'}</span>
    <h1>{names(t)[slot.goal]}</h1>
    <p>{slot.reason} {demo&&slot.goal==='exam'&&t('Ensayo reducido en la demo.','Saio laburra demoan.')}</p>
    <div className="kp-controls">
      {!rest?<button type="button" disabled={busy} className="kp-cta" onClick={()=>run(slot)}>
        {slot.goal==='exam'?t('Preparar simulacro','Simulakroa prestatu'):t('Empezar sesión','Saioa hasi')}<ArrowRight size={16}/>
      </button>:onDate&&slot.goal==='past'&&<button type="button" className="kp-cta" onClick={onDate}>{t('Actualizar fecha','Data eguneratu')}</button>}
      <button type="button" className="kp-link" onClick={()=>props.lab&&rest?run(slot):setAlternative(true)}>
        {rest?t('Practicar por mi cuenta','Neure kabuz praktikatu'):t('Cambiar solo hoy','Gaur bakarrik aldatu')}
      </button>
    </div>
  </section>;
}
export function Week({adaptive,personal,locale,days,evidence,sessions,busy,run,onDate,request,onSeen,demo}:WeekProps){
  const [stamp,setStamp]=useState(Date.now);
  const [pick,setPick]=useState<number|null>(null);
  const [draft,setDraft]=useState<Calendar|null>(null);
  const box=useRef<HTMLElement>(null);
  const edit=useRef<HTMLButtonElement>(null);
  const now=new Date(stamp);
  const t=translate(locale);
  const dic=names(t);
  const date=(day:Date,format:Intl.DateTimeFormatOptions)=>{
    // Some mobile browsers have no eu-ES locale data and silently substitute English.
    if(locale==='eu'){
      const long=['igandea','astelehena','asteartea','asteazkena','osteguna','ostirala','larunbata'];
      if(format.weekday==='short')return getWeekdayLabels(locale)[day.getDay()];
      return long[day.getDay()]+(format.day?' · '+day.getDate():'');
    }
    return day.toLocaleDateString('es-ES',format);
  };
  const past=historySummary(sessions,now);
  const signal=causeOfWeek(personal.entries,now);
  const facts={...evidence,signal,lastExam:past.lastExam};
  const slots=planWeek(now,personal.calendar,days,facts,t);
  if(adaptive)slots[0]={...slots[0],...adaptive,examCount:undefined};
  const minutes=slots.reduce((sum,d)=>sum+d.minutes,0);
  const active=pick===null?null:slots[pick];
  const fmt=(m:number)=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');
  const buttons={
    learn:t('Abrir estudio','Ikasketara joan'),repair:t('Abrir repaso de fallos','Akatsen errepasora joan'),
    recall:t('Preparar repaso','Errepasoa prestatu'),mixed:t('Practicar','Praktikatu'),
    exam:t('Preparar simulacro','Simulakroa prestatu'),case:t('Trabajar un caso','Kasu bat landu'),aptitude:t('Entrenar aptitudes','Gaitasunak landu'),
    rest:'',examDay:'',past:'',
  };
  useEffect(()=>{
    const update=()=>setStamp(Date.now());
    const timer=setInterval(update,60000);
    window.addEventListener('focus',update);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  useEffect(()=>{
    if(!request)return;
    setPick(0);
    onSeen?.();
    requestAnimationFrame(()=>{
      box.current?.focus({preventScroll:true});
      box.current?.scrollIntoView?.({block:'center'});
    });
  },[request,onSeen]);
  const change=(i:number,patch:{minutes?:Minutes;target?:Target})=>{
    if(!draft)return;
    setDraft(safeCalendar(draft.map((d,k)=>k===i?{...d,...patch}:d),facts));
  };
  function organize(){
    if(draft){close();return;}
    setDraft(safeCalendar(personal.calendar,facts));
    requestAnimationFrame(()=>{
      if(box.current&&box.current.getBoundingClientRect().bottom>window.innerHeight-80)box.current.scrollIntoView?.({block:'start'});
    });
  }
  function close(){
    setDraft(null);
    requestAnimationFrame(()=>edit.current?.focus({preventScroll:true}));
  }
  return <section className="kp-week kp-panel" ref={box} tabIndex={-1} aria-label={t('Mi semana','Nire astea')}>
    <header className="kp-head">
      <div>
        <h2><CalendarDays size={18}/>{t('Mi semana','Nire astea')}</h2>
        <span>{personal.customized?t('Próximos 7 días','Hurrengo 7 egunak'):t('Propuesta de 7 días','7 eguneko proposamena')} · {fmt(minutes)}</span>
      </div>
      <button type="button" className="kp-link" ref={edit}
        onClick={organize} aria-expanded={!!draft}>
        {draft?<X size={16}/>:<Settings2 size={16}/>}{draft?t('Cerrar','Itxi'):t('Organizar','Antolatu')}
      </button>
    </header>
    {draft?<form className="kp-edit" onSubmit={ev=>{ev.preventDefault();personal.save(draft);setPick(0);close();}}>
      <p>{t('Este horario se repite cada semana. El modo automático ajusta el objetivo al volver a entrar.','Ordutegia astero errepikatuko da. Modu automatikoak helburua egokituko du berriz sartzean.')}</p>
      {slots.map(({day})=>{
        const i=day.getDay();
        const {target,minutes:m}=draft[i];
        const full=date(day,{weekday:'long'});
        return <div key={i} className="kp-fields">
          <strong>{date(day,{weekday:'short'})}</strong>
          <select aria-label={full+' · '+t('Tiempo','Denbora')} value={m} onChange={ev=>change(i,{minutes:Number(ev.target.value) as Minutes})}>
            {windows.map(n=><option key={n} value={n}>{n?n+' min':t('Libre','Libre')}</option>)}
          </select>
          <select aria-label={full+' · '+t('Objetivo','Helburua')} value={target} disabled={!m} onChange={ev=>change(i,{target:ev.target.value as Target})}>
            {availableTargets(facts,m).map(k=><option value={k} key={k}>{dic[k]}</option>)}
          </select>
        </div>;
      })}
      <small>{evidence.canExam&&t('El simulacro de 50 preguntas requiere 75 min. ','50 galderako simulakroak 75 min behar ditu. ')}
        {demo?t('La demo se reinicia al recargar.','Demoan, orria berriz kargatzean hutsetik hasiko zara.'):t('Este horario se guarda en este dispositivo para tu oposición.','Ordutegia gailu honetan gordeko da oposizio honetarako.')}</small>
      <div className="kp-controls">
        <button type="submit" className="kp-cta"><Check size={16}/>{t('Guardar semana','Astea gorde')}</button>
        <button type="button" className="kp-link" onClick={()=>setDraft(defaults())}>{t('Restablecer','Leheneratu')}</button>
        {personal.customized&&<button type="button" className="kp-link" onClick={()=>{personal.save(null);setPick(null);close();}}>
          {t('Quitar mi horario','Kendu nire ordutegia')}
        </button>}
      </div>
    </form>:<>
      <div className="kp-days">
        {slots.map((s,i)=><button type="button" key={localKey(s.day)} aria-pressed={pick===i} data-today={!i} data-rest={!s.minutes}
          title={dic[s.goal]}
          onClick={()=>setPick(pick===i?null:i)}>
          <span>{i?date(s.day,{weekday:'short'}):t('Hoy','Gaur')}</span>
          <b>{s.day.getDate()}</b>
          <i><i style={{width:Math.min(100,s.minutes/60*100)+'%'}}/></i>
          <small>{s.minutes||'—'}{!!s.minutes&&<span className="kp-min"> min</span>}</small>
          <span className="sr-only"> · {date(s.day,{weekday:'long'})} · {dic[s.goal]}</span>
        </button>)}
      </div>
      <button type="button" className="kp-summary" onClick={()=>setPick(active?null:0)} aria-expanded={!!active}>
        <span><Clock3 size={15}/>{active?date(active.day,{weekday:'long',day:'numeric'}):t('Hoy','Gaur')} · {dic[(active??slots[0]).goal]}</span>
        {active?<ChevronUp size={16}/>:<ChevronDown size={16}/>}
      </button>
      {active&&<div className="kp-day-detail">
        <p>{active.minutes>0&&<b>{fmt(active.minutes)} · </b>}{active.reason}</p>
        {active.goal==='exam'&&<small>{demo?t('Ensayo reducido en la demo.','Saio laburra demoan.'):active.examCount+' '+t('preguntas','galdera')}</small>}
        {active.offset===0&&past.recent.has(localKey(now))&&<small>{t('Ya terminaste una sesión hoy. Puedes hacer otra si te queda tiempo.','Gaur saio bat amaitu duzu. Beste bat egin dezakezu denbora baduzu.')}</small>}
        {buttons[active.goal]&&<button type="button" disabled={busy} className="kp-cta" onClick={()=>run(active)}>
          {active.offset?t('Adelantar esta práctica','Praktika hau aurreratu'):buttons[active.goal]}<ArrowRight size={16}/></button>}
        {onDate&&<button type="button" className="kp-link" onClick={onDate}>{t('Fecha de examen','Azterketa data')}</button>}
      </div>}
      {signal&&<div className="kp-tip">
        <strong>{t('Según tus marcas de los últimos 7 días','Azken 7 egunetan markatu duzunaren arabera')} · {causes(t)[signal]}</strong>
        <p>{strategies(t)[signal]}</p>
        <button type="button" className="kp-link" onClick={personal.forget}>{t('Borrar mis motivos guardados','Ezabatu gordetako arrazoiak')}</button>
      </div>}
    </>}
    {personal.warning&&<small role="alert">{t('Los cambios solo durarán esta sesión.','Aldaketek saio honetan bakarrik iraungo dute.')}</small>}
  </section>;
}
