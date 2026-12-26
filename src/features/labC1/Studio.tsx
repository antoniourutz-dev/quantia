import { useMemo,useState } from 'react';
import { ArrowRight,ArrowUpRight,CalendarCheck,Calculator,ScanEye,Target } from 'lucide-react';
import { simulateExamNetScore,formatNetScore,PENALTY_RULE_ORDER,type PenaltyRuleId } from '../../lib/netScore';
import { percentage,type Context } from '../kuantia3/record';
import { localKey,shift } from '../preparation/plan';
import { confidenceLevels,type Route,type Trial,type Confidence } from './route';
import { learning } from './insights';
import { modes,sources } from './free';
import { labels } from './Training';
import { Landscape } from './Landscape';
import type { Prefs } from './draft';
import type { ResourceTab } from './Resources';

const subjects={topics:'Temario',memory:'Memorización',audio:'Audios',bank:'Banco de preguntas',marks:'Mis marcas'};
const penaltyName={none:'Sin restar',quarter:'−¼ por fallo',third:'−⅓ por fallo'};
const penaltyOptions=PENALTY_RULE_ORDER.map(id=><option key={id} value={id}>{penaltyName[id]}</option>);
export function Banner({tab,route,section,cases,total,days,completed,quick,busy}:{
  quick:()=>void;busy:boolean;tab:string;route:Route;section:ResourceTab;cases:number;total:number;days:number|null;completed:number;
}){
  const scene=['Estudiar','Entrenar','Examinarme','Mi progreso'].indexOf(tab);
  if(scene===-1)return null;
  const n=route.bank.length.toLocaleString('es-ES');
  const day=days===null||days<0?'Fecha sin definir':!days?'Hoy es el examen':days===1?'Mañana es el examen':'Quedan '+days+' días';
  const subtitle=[
    route.covered+' de '+total+' temas practicados · '+n+' preguntas',
    n+' preguntas de teoría · '+cases+' casos prácticos',
    day+' · 90 segundos por pregunta',
    completed+(completed===1?' sesión local':' sesiones locales')+' · '+route.review.length+(route.review.length===1?' repaso disponible':' repasos disponibles'),
  ][scene];
  return <section className="lab-landscape">
    <Landscape scene={scene}/>
    <div><small><span/> {['Estudiar','Práctica libre','Simulacros','Mi progreso'][scene]}</small>
      <h1>{[subjects[section],'Elige qué practicar','Ensayo de examen','Mi expediente'][scene]}</h1>
      <p>{subtitle}</p>
    </div>
    {scene===1&&<button className="k3-secondary" disabled={busy||!route.bank.length} onClick={quick}>Bloque corto · 5 preguntas <ArrowRight size={16}/></button>}
  </section>;
}

export function StudyOptions({prefs,change}:{prefs:Prefs;change:(part:Partial<Prefs>)=>void}){
  return <details className="lab-caption">
    <summary>Preferencias de estudio y examen</summary>
    <div className="lab-form-grid">
      <label>Tope diario de teoría<select value={prefs.daily} onChange={e=>change({daily:Number(e.target.value)})}>
        {[5,10,20,30,40].map(n=><option key={n}>{n}</option>)}<option value="60">Según mi tiempo</option></select></label>
      <label>Nuevas por día<select value={prefs.fresh} onChange={e=>change({fresh:Number(e.target.value)})}>
        {[0,5,10,20,30].map(n=><option value={n} key={n}>{n||'Solo repaso'}</option>)}<option value="60">Automático</option></select></label>
      <label>Repasos por día<select value={prefs.review} onChange={e=>change({review:Number(e.target.value)})}>
        {[0,5,10,20,30,40].map(n=><option value={n} key={n}>{n||'Solo nuevas'}</option>)}<option value="60">Automático</option></select></label>
      <label>Origen en Hoy<select value={prefs.source} onChange={e=>change({source:e.target.value as Prefs['source']})}>
        {Object.entries(sources).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label>
      <label>Penalización inicial<select value={prefs.penalty} onChange={e=>change({penalty:e.target.value as PenaltyRuleId})}>{penaltyOptions}</select></label>
    </div>
    <p>Los límites se aplican al itinerario de Hoy y tienen en cuenta la teoría que ya has practicado. Puedes crear más test por tu cuenta.</p>
    <h3>Accesos rápidos de Hoy</h3>
    <div className="lab-options">{modes.map(m=><button key={m} className="k3-secondary" aria-pressed={prefs.visible.includes(m)}
      disabled={prefs.visible.length===1&&prefs.visible[0]===m}
      onClick={()=>change({visible:prefs.visible.includes(m)?prefs.visible.filter(x=>x!==m):modes.filter(x=>x===m||prefs.visible.includes(x))})}>
      {labels[m][0]}</button>)}</div>
    <p>En Entrenar seguirás teniendo todas las modalidades.</p>
    <h3>Durante los test</h3>
    {([['recall','Recordar sin pistas antes de mostrar las opciones al entrenar'],['shuffle','Mezclar opciones de teoría si la explicación lo permite'],['large','Letra grande en los test'],['focus','Concentración al responder'],['notes','Ofrecer mis notas en A tu medida'],['marks','Ofrecer mis subrayados en A tu medida']] as const).map(([k,label])=>
      <label key={k}><input type="checkbox" checked={prefs[k]} onChange={e=>change({[k]:e.target.checked})}/>{label}</label>)}
    <p>Las ayudas solo están disponibles con corrección inmediata. Si las abres, el acierto queda pendiente de confirmar sin pistas.</p>
  </details>;
}

function Simulator({initial}:{initial:PenaltyRuleId}){
  const [size,resize]=useState(100);
  const [rate,accuracy]=useState(75);
  const [blank,skip]=useState(10);
  const [goal,aim]=useState(7);
  const [rule,penalty]=useState(initial);
  const result=simulateExamNetScore({examQuestions:size,accuracyRate:rate/100,answerRate:1-blank/size,penaltyRule:rule,targetScoreBase10:goal});
  return <section className="k3-panel lab-simulator">
    <h2><Calculator size={19}/> Simulador de nota neta</h2>
    <p>Define un escenario. Ajusta la penalización y el objetivo a tu convocatoria.</p>
    <div className="lab-form-grid">
      <label>Preguntas<select value={size} onChange={e=>{resize(Number(e.target.value));skip(Math.min(blank,Number(e.target.value)));}}>
        {[50,75,80,100,120,150].map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Por fallo<select value={rule} onChange={e=>penalty(e.target.value as PenaltyRuleId)}>{penaltyOptions}</select></label>
    </div>
    <label>Aciertos entre las contestadas · {rate} %<input type="range" min={0} max={100} value={rate} onChange={e=>accuracy(+e.target.value)}/></label>
    <label>En blanco · {blank}<input type="range" min={0} max={size} value={blank} onChange={e=>skip(+e.target.value)}/></label>
    <label>Objetivo sobre 10 · {formatNetScore(goal,1)}<input type="range" min={0} max={10} step={.1} value={goal} onChange={e=>aim(+e.target.value)}/></label>
    <div className="lab-signal" aria-live="polite">
      <strong>{formatNetScore(result.scoreBase10)} / 10</strong>
      <p>{result.requiredAccuracyPct===null?'Con tantos blancos el objetivo queda fuera de alcance.':
        'Para llegar al objetivo necesitas al menos un '+result.requiredAccuracyPct+' % de aciertos entre las contestadas.'}</p>
    </div>
    <small>Estimación matemática. Las bases y la nota de corte pueden variar.</small>
  </section>;
}
type Props={route:Route;ctx:Context;now:number;trials:Trial[];prefs:Prefs;busy:boolean;read:(n:number)=>void;start:(qs:Context['questions'],title:string)=>void};
export function Insights({route,ctx,now,trials,prefs,busy,read,start}:Props){
  const stats=useMemo(()=>learning(ctx,trials,now),[ctx,trials,now]);
  const [period,choose]=useState(7);
  const [count,expand]=useState(5);
  const today=new Date(now);today.setHours(0,0,0,0);
  const from=+shift(today,1-period);
  const previous=+shift(today,1-period*2);
  const sessions=stats.sessions.filter(s=>!period||s.stamp>=from);
  const last=stats.sessions.filter(s=>s.stamp>=previous&&s.stamp<from);
  const summarize=(rows:typeof last)=>rows.reduce((r,s)=>({n:r.n+s.count,ok:r.ok+s.correct,blank:r.blank+s.blank}),{n:0,ok:0,blank:0});
  const a=summarize(sessions),b=summarize(last);
  const conflicts=route.bank.filter(q=>q.last?.confidence==='sure'&&!q.last.isCorrect&&!q.last.blank);
  const verification=stats.contrast.slice(0,5);
  const prompt=conflicts[0]?.topic;
  return <>
    <div className="lab-insights">
      <section className="k3-panel">
        <h2><ScanEye size={19}/> Seguridad al responder</h2>
        <p>Compara cómo te sentías con lo que acertaste. Solo cuentan respuestas de teoría con seguridad indicada.</p>
        {(Object.keys(confidenceLevels) as Confidence[]).map(k=>{
          const [right,n]=stats.confidence[k];
          return <div key={k} className="lab-rating"><b>{confidenceLevels[k]}</b><span>{right} / {n} · {percentage(right,n)}</span>
            <i className="lab-level" aria-hidden="true"><i style={{width:100*right/Math.max(1,n)+'%'}}/></i></div>;
        })}
        {prompt?<button className="k3-link" onClick={()=>read(prompt)}>Revisar un fallo con alta seguridad · Tema {prompt} <ArrowUpRight size={17}/></button>:
          <small>Antes de responder en Entrenar, marca tu seguridad para descubrir qué dabas por sabido.</small>}
      </section>
      <section className="k3-panel lab-transfer">
        <h2><Target size={19}/> ¿Sabes aplicar la regla?</h2>
        <strong>{stats.applied} / {stats.observations}</strong>
        <p>Aciertos sin duda marcada en una pregunta distinta del mismo apartado, al menos 24 horas después de un error.</p>
        <small>Se usa el primer intento registrado con el historial disponible. Cada error genera como máximo una comprobación.</small>
        {verification.length?<button className="k3-primary" disabled={busy} onClick={()=>start(verification,'Aplicar la regla')}>Comprobar con {verification.length} {verification.length===1?'pregunta nueva':'preguntas nuevas'} <ArrowRight size={16}/></button>:
          <p>Cuando haya otra pregunta sin intentar en un apartado que fallaste, podrás comprobarla aquí tras el intervalo.</p>}
      </section>
      <Simulator initial={prefs.penalty}/>
      <section className="k3-panel lab-history">
        <header><h2><CalendarCheck size={18}/> Historial de teoría</h2>
          <select aria-label="Periodo de actividad" value={period} onChange={e=>{choose(+e.target.value);expand(5);}}>
            <option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option><option value="0">Desde el inicio</option>
          </select></header>
        <p>Racha actual de {stats.streak} {stats.streak===1?'día':'días'} · {sessions.length} {sessions.length===1?'sesión':'sesiones'} · {a.blank} en blanco</p>
        <b>{a.ok} de {a.n} aciertos · {percentage(a.ok,a.n)}</b>
        {!!period&&!!b.n&&<p>En los {period} días anteriores, {b.ok} de {b.n} · {percentage(b.ok,b.n)}</p>}
        <p>Los blancos cuentan en el total. La dificultad puede cambiar entre sesiones.</p>
        {sessions.slice(0,count).map((s,i)=><div className="lab-rating" key={i}>
          <span>{new Date(s.stamp).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span>
          <b>{s.correct}/{s.count} · {percentage(s.correct,s.count)}</b>
          <small>{localKey(new Date(s.stamp))===localKey(today)?'Hoy · ':''}{s.blank} en blanco{s.ms?' · '+Math.round(s.ms/s.count/1000)+' s por pregunta':''}</small>
        </div>)}
        {sessions.length>count&&<button className="k3-link" onClick={()=>expand(count+10)}>Ver anteriores</button>}
      </section>
    </div>
  </>;
}
