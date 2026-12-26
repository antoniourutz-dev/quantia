import type { ReactNode } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Clock3, Compass, LineChart } from 'lucide-react';
import Summit from '../kuantia3/Summit';
import { causes, strategies, translate } from '../preparation/plan';
import { labels, type Route } from './route';

const t=translate('es');
const when=(ms:number)=>new Date(Math.ceil(ms/60000)*60000).toLocaleString('es-ES',{
  day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',
});
export function Today({route:r,time,begin,busy,free}:{route:Route;time:ReactNode;begin:()=>void;busy:boolean;free:()=>void}){
  const n=r.plan.length;
  const count=new Set(r.plan.map(p=>p.number)).size;
  const review=r.plan.filter(p=>p.kind!=='fresh'&&p.kind!=='contrast').length;
  const transfer=r.plan.filter(p=>p.kind==='contrast').length;
  const reason=r.plan.find(p=>p.reason)?.reason;
  const next=r.pending[0];
  const change=r.impact;
  return <>
    <section className="k3-hero">
      <Summit/>
      <div className="k3-hero-copy">
        <div className="k3-kicker"><span/> {r.first?'Diagnóstico inicial':r.finalWeek?'Repaso final':'Tu itinerario de hoy'}</div>
        <h1>{r.title}</h1>
        <p aria-live="polite">{n?<>
          {n} {n===1?'pregunta':'preguntas'} de {count} {count===1?'tema':'temas'} · unos {Math.ceil(n*r.seconds/60)} min.{' '}
          {r.first?'Empezamos con temas distintos. Después de cada bloque reajustaremos el siguiente.':
            r.lastDay?'Solo lo que ya has visto. Termina con margen para descansar.':
            review?'Recupera lo pendiente y comprueba qué recuerdas sin pistas.':
            transfer?'Vuelve al mismo apartado con otro enunciado antes de repetir la pregunta.':
            'Avanza por temas con poca práctica. Las preguntas recientes descansan.'}
        </>:next?'El próximo repaso se abre el '+when(next.due)+'.':'Puedes consultar el temario cuando quieras.'}</p>
        {!r.lastDay&&time}
        <div className="ft-actions">
          {!!n&&<button className="k3-primary" disabled={busy} onClick={begin}>Empezar sesión <ArrowRight size={17}/></button>}
          <button type="button" className="ft-own" onClick={free} disabled={busy}>Crear mi test</button>
        </div>
      </div>
    </section>
    {!!n&&<section className="k3-panel lab-reasons">
      <header><h2><Compass size={18}/> Tu selección</h2><small>{r.seconds} s por pregunta</small></header>
      <div className="lab-band" aria-hidden="true">{[review,transfer,n-review-transfer].map((v,i)=>
        <i key={i} style={{width:100*v/n+'%'}}/>)}</div>
      <div className="lab-key">{[review,transfer,n-review-transfer].map((v,i)=><span key={i} hidden={!v}>
        <b>{v}</b> {['de repaso','del mismo apartado','nuevas'][i]}</span>)}</div>
      {change&&<p className="lab-impact"><b>Último bloque de teoría</b> · {change.right} aciertos sin duda, {change.doubts} con duda, {change.wrong} fallos y {change.blanks} en blanco.{' '}
        {!!change.corrected&&<>Has recuperado {change.corrected} {change.corrected===1?'pregunta':'preguntas'}. Volveremos a comprobarlo con tiempo de separación. </>}
        {next&&<>Próximo repaso disponible el {when(next.due)}.</>}</p>}
      {reason&&<p><b>{causes(t)[reason]}.</b> {strategies(t)[reason]}</p>}
      <details>
        <summary>¿Por qué estas preguntas?</summary>
        <p>{r.source!=='all'&&<>Origen elegido en Opciones · {r.source==='own'?'Kuantia':'Externas'}. </>}{r.sample?'El ritmo se ajusta con la mediana de hasta 40 respuestas recientes y 15 segundos para corregir.':
          'Partimos de un minuto por pregunta hasta reunir cinco tiempos válidos.'} {r.lastDay?'En la víspera solo repasas.':
          'El objetivo de repaso es del '+Math.round(r.ratio*100)+' %. La selección final depende de lo que ya esté disponible.'}</p>
        {count>1&&n>count&&<p>Intercalamos otros temas para que una explicación reciente no te dé la respuesta a la siguiente pregunta.</p>}
        <ol>{r.plan.map((row,i)=><li key={row.q.id}><span>{i+1}. Tema {row.number}</span><b>{row.conflict?'Alta seguridad · ':''}{labels[row.kind]}</b></li>)}</ol>
      </details>
    </section>}
  </>;
}

type Info={route:Route;days:number|null;read:(n:number)=>void;setDate:()=>void};
export function Outlook({route:r,days,read,setDate}:Info){
  const next=r.pending[0];
  const {week}=r;
  const backlog=week.filter((_,i)=>days===null||i<days).slice(-1)[0]?.backlog??0;
  const peak=Math.max(1,...week.map(x=>x.count));
  return <section className="k3-panel lab-outlook">
    <header><h2><LineChart size={18}/> Horizonte de estudio</h2>
      <button className="k3-link" onClick={setDate}>{days===null||days<0?'Fijar fecha':'Cambiar fecha'}</button>
    </header>
    {r.stopped?<p>Sin carga programada. Puedes seguir entrenando por tu cuenta.</p>:<>
      <div className="lab-forecast">
        <div><b>{r.totalMinutes.toLocaleString('es-ES')}</b><small>min previstos {days===null?'en 7 días':'hasta el examen'}</small></div>
        <div><b>{r.freshCount.toLocaleString('es-ES')}</b><small>preguntas por explorar</small></div>
        <div><b>≈ {r.capacity.toLocaleString('es-ES')}</b><small>intentos al ritmo actual</small></div>
      </div>
      <p>{days===null?'Fija la fecha del examen para ajustar la proporción de repaso.':
        r.capacity<r.freshCount?'El tiempo previsto no alcanza para ver todo el banco. Priorizamos errores, dudas y temas poco practicados.':
        'Reserva parte de tu tiempo para comprobar lo aprendido en días distintos.'} La estimación supone que dedicas todo el tiempo a teoría. Las lecturas, los casos y los simulacros reducen esa cifra.</p>
    </>}
    <h3>Cuándo vuelve cada repaso</h3>
    <div className="lab-week">{week.map(({key,count,date,off},i)=><div key={key} data-off={off}>
      <b>{count}</b><div><i style={{height:count/peak*100+'%'}}/></div>
      <small>{i?date.toLocaleDateString('es-ES',{weekday:'short'}):'Hoy'}</small>
    </div>)}</div>
    <small>Preguntas que estarán disponibles. El gris indica descanso. Las pendientes se conservan.</small>
    {next&&<p className="lab-next"><Clock3 size={16}/> Próxima · Tema {next.number} · {when(next.due)}</p>}
    {!r.stopped&&<details><summary>¿Me da tiempo a repasar?</summary>
      <p>{backlog?'Incluso dedicando a repaso los huecos de teoría, quedarían '+backlog+' preguntas pendientes en este periodo. Reserva más tiempo en Mi semana o empieza por los fallos repetidos.':
        'Los repasos conocidos caben en tus huecos de teoría si los dedicas a ponerte al día.'} Esta previsión se recalcula al practicar y respeta los días reservados para otras actividades.</p>
      <div className="lab-table"><table>
        <thead><tr><th>Día</th><th>Disponibles</th><th>Caben</th><th>Pendientes</th></tr></thead>
        <tbody>{week.filter((_,i)=>days===null||i<days).map((w,i)=><tr key={w.key}>
          <th>{i?w.date.toLocaleDateString('es-ES',{weekday:'short',day:'numeric'}):'Hoy'}</th><td>{w.count+(i?week[i-1].backlog:0)}</td><td>{w.possible}</td><td>{w.backlog}</td>
        </tr>)}</tbody>
      </table></div>
    </details>}
    <details><summary>Cómo se calcula el repaso</summary>
      <p>Un fallo, una duda o una respuesta en blanco vuelven a partir de diez minutos. Los aciertos seguros se comprueban al cabo de 1, 3, 7, 14 y 30 días. Repetir de inmediato no adelanta el intervalo. Una respuesta lenta se comprueba al día siguiente.</p>
      <p>La cobertura y la precisión del expediente cuentan respuestas con opción elegida. Las preguntas en blanco también influyen en el itinerario. Los intervalos son orientativos y no predicen tu nota.</p>
    </details>
    {r.priorities.length>0&&<div className="ft-priorities"><h3>Temas que merecen atención</h3>
      {r.priorities.slice(0,5).map(x=><button key={x.number} className="k3-row" onClick={()=>read(x.number)}>
        <span className="k3-icon"><BookOpen size={18}/></span>
        <span><strong>{x.number}. {x.title}</strong><small>{x.right} aciertos de {x.seen} vistas · {x.ready} para repasar{x.repeat?' · '+x.repeat+' fallos recurrentes':''}</small></span><ChevronRight size={16}/>
      </button>)}</div>}
  </section>;
}
