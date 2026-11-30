import { useState } from 'react';
import { computeDeadline, parseHolidays, procedureExample, type DeadlineUnit, type ProcedureMode } from './atlasSimulations';

const format=(date:string)=>date.split('-').reverse().join('/');
const unitNames:Record<DeadlineUnit,string>={business:'Días hábiles',calendar:'Días naturales',months:'Meses',years:'Años'};
const stateNames={counted:'Computa',excluded:'Inhábil, excluido',nominal:'Vencimiento nominal',rolled:'Prórroga del último día'};
const modes:Record<ProcedureMode,{label:string;article:string;note:string}>={
 ordinary:{label:'Sin ajuste',article:'21',note:'Plazo aplicable según la norma reguladora; no presupone tres meses en todos los procedimientos.'},
 pause:{label:'Suspensión acordada o preceptiva',article:'22',note:'Supuesto didáctico: causa válida, periodo de suspensión ya determinado. El reloj se detiene durante ese periodo; no se amplía el plazo activo.'},
 maxExtension:{label:'Ampliación excepcional del máximo',article:'23',note:'Supuesto: medios agotados, acuerdo motivado del órgano competente y notificado. La ampliación no supera el plazo original.'},
 stepExtension:{label:'Ampliación ordinaria de un trámite',article:'32.1–3',note:'Supuesto: plazo no vencido, petición y decisión a tiempo, circunstancias justificadas, sin perjuicio de tercero y sin norma contraria. No representa 32.4–5.'},
 urgent:{label:'Urgencia: trámite reducible',article:'33',note:'Supuesto: acuerdo de urgencia por interés público; plazo ordinario de un trámite distinto de la presentación de solicitudes y recursos.'},
 urgentException:{label:'Urgencia: presentación de solicitud o recurso',article:'33',note:'Estos plazos se exceptúan de la reducción a la mitad.'},
};
export function DeadlineCalendar(){
 const [start,setStart]=useState('2027-02-01');
 const [unit,setUnit]=useState<DeadlineUnit>('business');
 const [amount,setAmount]=useState('10');
 const [holidays,setHolidays]=useState('');
 const [revealed,setRevealed]=useState(false);
 const [guess,setGuess]=useState('');
 const change=()=>{setRevealed(false);setGuess('')};
 let result:ReturnType<typeof computeDeadline>|null=null,error='';
 try{result=computeDeadline(start,Number(amount),unit,parseHolidays(holidays))}catch(e){error=e instanceof Error?e.message:'Supuesto inválido.'}
 return <section className="esk-simulation" aria-label="Calendario jurídico didáctico">
 <h4>Calendario manipulable · artículo 30.2–7</h4>
 <p className="esk-small">Supuesto de estudio: notificación, publicación o silencio. Sábados y domingos se excluyen en días hábiles. Introduce los festivos del lugar de residencia y de la sede del órgano; no se cargan automáticamente. No aplica al calendario único del registro electrónico del art. 31.3 ni a plazos por horas.</p>
 <div className="esk-simulation-controls">
 <label>Fecha del hecho inicial<input type="date" min="1900-01-01" max="2090-12-31" value={start} onChange={e=>{setStart(e.target.value);change()}}/></label>
 <label>Tipo de plazo<select value={unit} onChange={e=>{setUnit(e.target.value as DeadlineUnit);setAmount(e.target.value==='months'||e.target.value==='years'?'1':'10');change()}}>{Object.entries(unitNames).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label>Duración<input type="number" min={1} max={unit==='months'?24:unit==='years'?5:60} value={amount} onChange={e=>{setAmount(e.target.value);change()}}/></label>
 <label>Festivos adicionales (AAAA-MM-DD)<textarea rows={2} placeholder="2027-02-08, 2027-02-15" value={holidays} onChange={e=>{setHolidays(e.target.value);change()}}/></label>
 </div>
 {unit==='calendar'&&<p className="esk-small">Días naturales: presupone habilitación por ley o Derecho de la UE e indicación en la notificación (30.2).</p>}
 {error?<p role="alert">{error}</p>:result&&<><label className="esk-simulation-guess">¿Qué fecha de vencimiento calculas?<input type="date" value={guess} onChange={e=>{setGuess(e.target.value);setRevealed(false)}}/></label><button type="button" className="esk-control esk-primary" onClick={()=>setRevealed(true)}>Comprobar cómputo</button>
 {revealed&&<div aria-live="polite">
 {guess&&<p><strong>{guess===result.end?'Coincide con el supuesto.':'Revisa tu cálculo.'}</strong></p>}
 <div className="esk-sim-summary"><div><small>Primer día del cómputo</small><strong>{format(result.start)}</strong></div><div><small>Vencimiento nominal</small><strong>{format(result.nominal)}</strong></div><div><small>Vencimiento ajustado</small><strong>{format(result.end)}</strong></div></div>
 {result.clipped&&<p>El mes de vencimiento no tiene el día equivalente: se toma su último día (30.4).</p>}
 {result.nominal!==result.end&&<p>El último día es inhábil: se avanza al primer hábil siguiente (30.5).</p>}
 <ol className="esk-calendar-steps" aria-label="Días del ejemplo">{result.steps.map((s,i)=><li key={i} className={'esk-cal-'+s.state}><strong>{format(s.date)}</strong><small>{stateNames[s.state]}{s.count?' · '+s.count:''}</small></li>)}</ol>
 </div>}</>}
 <p className="esk-small">Calendario simulado, no apto para fijar vencimientos reales. Contrasta los calendarios oficiales y las reglas especiales.</p>
 </section>;
}
export function ProcedureTimeline(){
 const [mode,setMode]=useState<ProcedureMode>('ordinary');
 const [base,setBase]=useState('10');
 const [delta,setDelta]=useState('2');
 const [show,setShow]=useState(false);
 const change=()=>setShow(false);
 const adjusted=mode==='pause'||mode==='maxExtension'||mode==='stepExtension';
 let result:ReturnType<typeof procedureExample>|null=null,error='';
 try{result=procedureExample(Number(base),mode,adjusted?Number(delta):0)}catch(e){error=e instanceof Error?e.message:'Supuesto inválido.'}
 return <section className="esk-simulation" aria-label="Cronograma comparado">
 <h4>Cronograma ajustable · artículos 21–23, 32 y 33</h4>
 <p className="esk-small">Comparación de duraciones abstractas, no fechas. Se analiza una figura por separado y se presupone que cumple sus requisitos. Usa unidades homogéneas; no convierte meses en días ni calcula un vencimiento real.</p>
 <div className="esk-simulation-controls"><label>Figura<select value={mode} onChange={e=>{setMode(e.target.value as ProcedureMode);change()}}>{Object.entries(modes).map(([v,m])=><option key={v} value={v}>{m.label}</option>)}</select></label><label>Duración inicial (par)<input type="number" min={2} max={60} step={2} value={base} onChange={e=>{setBase(e.target.value);change()}}/></label>{adjusted&&<label>{mode==='pause'?'Duración suspendida':'Ampliación acordada'}<input type="number" min={0} max={60} value={delta} onChange={e=>{setDelta(e.target.value);change()}}/></label>}</div>
 <p><strong>Art. {modes[mode].article}.</strong> {modes[mode].note}</p>
 {error?<p role="alert">{error}</p>:result&&<><button type="button" className="esk-control esk-primary" onClick={()=>setShow(v=>!v)}>{show?'Ocultar comparación':'Comprobar mi previsión'}</button>{show&&<div aria-live="polite" className="esk-procedure-bars">
 <div><strong>Ordinario · {base}</strong><div className="esk-bar-track"><span className="esk-bar-active" style={{width:100*Number(base)/Math.max(Number(base),result.total)+'%'}}/></div></div>
 <div><strong>Ajustado · {result.total} unidades</strong><div className="esk-bar-track"><span className="esk-bar-active" style={{width:100*result.active/Math.max(Number(base),result.total)+'%'}}/>{result.paused>0&&<span className="esk-bar-pause" style={{width:100*result.paused/Math.max(Number(base),result.total)+'%'}}/>}</div><p>{result.active} activas{result.paused>0?' + '+result.paused+' de pausa (posición ilustrativa)':''}</p></div></div>}</>}
 </section>;
}
