import { useMemo,useRef,useState,type ReactNode } from 'react';
import { ArrowRight,BookOpen,Bookmark,Check,ChevronRight,AlertCircle,Clock3,Layers3,RotateCcw,Search,SlidersHorizontal,Trophy,X,Zap } from 'lucide-react';
import type { Context } from '../kuantia3/record';
import { clean } from '../kuantia3/record';
import type { Question } from '../../types';
import type { Route } from './route';
import { choose,initialSettings,matches,modes,orders,poolFor,sources,statuses,type Index,type Mode,type Settings } from './free';

const labels={
  topics:['Temas','Practica un tema o un apartado',Zap],
  cases:['Casos prácticos','Resuelve un supuesto completo',BookOpen],
  challenge:['Desafío','Avanza hasta dominar el banco',Trophy],
  custom:['A tu medida','Combina temas y elige las preguntas',SlidersHorizontal],
  errors:['Corregir fallos','Recupera errores y revisa dudas',AlertCircle],
} as const;
const format=(n:number)=>n.toLocaleString('es-ES');
type MenuProps={current?:Mode;open:(m:Mode)=>void;index:Index;ctx:Context};
export function Menu({current,open,index,ctx}:MenuProps){
  const tally={topics:ctx.topicTitles?.length??0,cases:ctx.cases.length,challenge:index.filter(x=>x.due||!x.last).length,
    custom:index.length,errors:index.filter(x=>matches(x,'errors')).length};
  return <div className={'ft-menu'+(current?' ft-switch':'')} role="group" aria-label="Modalidades de práctica">
    {modes.map(mode=>{
      const [title,detail,Icon]=labels[mode];
      return <button key={mode} type="button" aria-pressed={current?mode===current:undefined} onClick={()=>open(mode)} data-mode={mode}>
        <span className="ft-icon"><Icon size={20}/></span>
        <span><strong>{title}</strong><small>{detail}</small></span>
        <span className="ft-tally" title={mode==='challenge'?'Preguntas listas':title}>{format(tally[mode])}<ChevronRight size={14}/></span>
      </button>;
    })}
  </div>;
}
export function Shortcuts(props:MenuProps){
  return <section className="k3-panel ft-shortcuts">
    <header><h2>Practica a tu aire</h2><span className="ft-note">Test libre</span></header>
    <Menu {...props}/>
  </section>;
}
type Case=Context['cases'][number];
export type Request={title:string;theory:Question[];practical?:Case;deferred:boolean;pace:Settings['pace'];penalty:Settings['penalty']};
type Props=MenuProps&{
  route:Route;value:Settings;set:(v:Settings)=>void;busy:boolean;start:(r:Request)=>void;
  saved:Settings|null;remember:(s:Settings|null)=>void;extra:ReactNode;read:(n:number)=>void;
};
const manualErrors=['errors','repeat','doubt','blank'] as const;
const width=(part:number,total:number)=>total?100*part/total+'%':'0%';
const countLabel=(n:number)=>format(n)+(n===1?' pregunta':' preguntas');
const caseOptions={all:'Todos',new:'Sin completar',review:'Para reforzar',done:'Completados'};
function caseMatches(c:Case,status:keyof typeof caseOptions){
  const score=c.progress.latestCompleteScore;
  if(status==='new')return score===null;
  if(status==='review')return score!==null&&score<.8;
  return status==='done'?score!==null:true;
}
function Find({query,set,label}:{query:string;set:(s:string)=>void;label:string}){
  return <label className="ft-find"><Search size={17}/><input aria-label={label} type="search" value={query} onChange={e=>set(e.target.value)} placeholder={label}/></label>;
}
export function Training({route,ctx,index,value:v,set,busy,open,start,saved,remember,extra,read}:Props){
  const config=useRef<HTMLElement>(null);
  const [query,search]=useState('');
  const [caseFilter,filter]=useState<keyof typeof caseOptions>('all');
  const [caseId,selectCase]=useState<string|null>(null);
  const [custom,edit]=useState(false);
  const mode=v.mode;
  const patch=(part:Partial<Settings>)=>set({...v,...part});
  const challenge=mode==='challenge',cases=mode==='cases',single=mode==='topics',errors=mode==='errors';
  const {pool,counts}=useMemo(()=>poolFor(index,v,ctx),[index,v,ctx]);
  const allTopics=ctx.topicTitles??[];
  const topics=allTopics.filter(t=>!errors||counts.has(t.number)||v.topics.includes(t.number))
    .filter(t=>clean([t.number,String(t.number).padStart(2,'0'),t.title,...ctx.concepts.filter(c=>c.topicNumber===t.number).map(c=>c.title)].join(' ')).includes(clean(query)));
  const one=single?allTopics.find(t=>t.number===v.topic):undefined;
  const sections=one?ctx.concepts.filter(c=>c.topicNumber===one.number):[];
  const items=ctx.cases.filter(c=>caseMatches(c,caseFilter)&&clean(c.case.case_number+' '+c.case.title).includes(clean(query)))
    .sort((a,b)=>a.case.case_number-b.case.case_number);
  const next=ctx.cases.find(c=>c.questionIds.length>0&&(c.progress.latestCompleteScore??0)<.8)??ctx.cases[0];
  const practical=cases?items.find(c=>c.case.id===caseId):challenge&&v.includeCase?next:undefined;
  const amount=cases?0:Math.min(v.count,pool.length);
  const total=amount+(practical?.questionIds.length??0);
  const valid=!!total&&(cases||Number.isInteger(v.count)&&v.count>0&&v.count<=100)&&total<=120;
  const estimated=Math.ceil((amount*route.seconds+(practical?.questionIds.length??0)*120)/60);
  const title=practical&&!amount?practical.case.title:one?'Tema '+one.number:labels[mode][0];
  const consolidated=route.topics.reduce((n,x)=>n+x.consolidated,0);
  const strong=ctx.cases.filter(c=>(c.progress.latestCompleteScore??0)>=.8).length;
  const selected=v.topics;
  const sentence=cases?practical?'Caso '+practical.case.case_number:'Elige un caso':
    single?one?'Tema '+one.number:'Elige un tema':challenge?'Dominio del banco':
    selected.length?selected.length+(selected.length===1?' tema':' temas'):'Todos los temas';
  const repeat=saved&&JSON.stringify(saved)===JSON.stringify(v);
  const switchMode=(m:Mode)=>{open(m);search('');selectCase(null);filter('all');edit(false);};
  const jump=valid&&<button type="button" className="ft-mobile" onClick={()=>{
    config.current?.focus({preventScroll:true});
    config.current?.scrollIntoView({block:'start'});
  }}>Configurar · {countLabel(total)}<ArrowRight size={16}/></button>;
  const go=()=>{
    if(!valid||busy)return;
    const theory=cases?[]:choose(pool,v,route,Date.now());
    if(theory.length!==amount)return;
    start({title,theory,practical,deferred:v.deferred,pace:v.deferred?v.pace:0,penalty:v.deferred?v.penalty:'none'});
  };
  return <>
    <header className="ft-head">
      <div><h1>Elige qué practicar</h1><p>Prepara tu propio test. Lo que hagas aquí también cuenta para tu itinerario.</p></div>
      {saved&&<button className="k3-secondary" onClick={()=>{search('');edit(false);set(saved);}}>
        <Bookmark size={16}/> Cargar configuración</button>}
    </header>
    <div className="ft-layout">
      <div className="ft-rail">
        <section className="k3-panel ft-modes">
          <h2>Práctica libre</h2>
          <Menu current={mode} open={switchMode} index={index} ctx={ctx}/>
        </section>
      </div>
      <section className="k3-panel ft-bank">
        <header><h2>{labels[mode][0]}</h2><button className="k3-link" onClick={()=>{set({...initialSettings(),mode,status:errors?'errors':'all'});search('');filter('all');selectCase(null);edit(false);}}>
          <RotateCcw size={14}/> Restablecer</button></header>
        {challenge?<div className="ft-challenge">
          <p>Completa el banco por bloques. En cada uno combinarás las preguntas que toca repasar con otras que aún no has visto.</p>
          <h3>Teoría consolidada</h3><div className="ft-big">{format(consolidated)} <small>de {format(index.length)}</small></div>
          <div className="ft-track"><i style={{width:width(consolidated,index.length)}}/></div>
          <p>Necesitas dos aciertos sin duda separados al menos 24 horas. Repetir de inmediato no adelanta el intervalo.</p>
          <div className="ft-pair"><span><b>{format(route.review.length)}</b> para repasar</span><span><b>{format(index.filter(x=>!x.last).length)}</b> sin practicar</span></div>
          <h3>Aplicación práctica</h3>
          <p>{strong} de {ctx.cases.length} casos con al menos un 80 % de aciertos en la última resolución completa.</p>
          {next&&<label className="ft-check"><input type="checkbox" checked={v.includeCase} onChange={e=>patch({includeCase:e.target.checked})}/>
            <span>Añadir un caso completo<small>{next.case.title} · {countLabel(next.questionIds.length)}</small></span>
          </label>}
          {!pool.length&&<p>No hay preguntas de teoría disponibles ahora. Los repasos se activan al terminar su intervalo.</p>}
        </div>:cases?<>
          <p>Elige un supuesto. Se mantienen el enunciado, el orden y todas sus preguntas.</p>
          <div className="ft-filter">
            <Find query={query} set={search} label="Buscar caso o número"/>
            <select aria-label="Estado del caso" value={caseFilter} onChange={e=>{filter(e.target.value as keyof typeof caseOptions);selectCase(null);}}>
              {Object.entries(caseOptions).map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          {jump}
          <div className="ft-rows" aria-label="Casos prácticos">
            {items.map(({case:c,questionIds,progress})=><button type="button" key={c.id} aria-pressed={caseId===c.id} onClick={()=>selectCase(c.id)}>
              <b>{c.case_number}</b><span><strong>{c.title}</strong><small>{countLabel(questionIds.length)} · {progress.latestCompleteScore===null?'Sin completar':Math.round(progress.latestCompleteScore*100)+' % de aciertos'}</small></span>
              {caseId===c.id?<Check size={18}/>:<ChevronRight size={16}/>}
            </button>)}
          </div>
          {!items.length&&<p role="status">No hay casos con estos filtros.</p>}
        </>:<>
          <p>{single?'Escoge un tema. Puedes centrarte en uno de sus apartados.':
            errors?'Vuelve sobre tu último intento, incluso si el repaso automático aún está en espera.':
            'Marca uno o varios temas. Si no marcas ninguno, entran todos los que cumplan tus filtros.'}</p>
          <div className="ft-filter">
            <label>Origen<select value={v.source} onChange={e=>patch({source:e.target.value as Settings['source']})}>
              {Object.entries(sources).map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select></label>
            <label>Último intento<select value={v.status} onChange={e=>patch({status:e.target.value as Settings['status']})}>
              {(errors?manualErrors:Object.keys(statuses) as Settings['status'][]).map(k=><option key={k} value={k}>{statuses[k]}</option>)}
            </select></label>
          </div>
          {single&&one&&<div className="ft-one">
            <div className="ft-title"><strong>Tema {one.number} · {one.title}</strong><button className="k3-link" aria-label="Quitar tema" onClick={()=>patch({topic:null,section:''})}><X size={17}/></button></div>
            {!!sections.length&&<label>Apartado<select value={v.section} onChange={e=>patch({section:e.target.value})}><option value="">Tema completo</option>
              {sections.map(c=><option value={c.id} key={c.id}>{c.title}</option>)}
            </select></label>}
            <button type="button" className="k3-link" onClick={()=>read(one.number)}><BookOpen size={15}/> Consultar material</button>
          </div>}
          <div className="ft-filter">
            <Find query={query} set={search} label="Buscar tema o apartado"/>
            {!single&&!!selected.length&&<button className="k3-link" onClick={()=>patch({topics:[]})}>Todos los temas</button>}
          </div>
          {!single&&!!selected.length&&<div className="ft-chips">{selected.map(n=><button key={n} aria-label={'Quitar tema '+n} onClick={()=>patch({topics:selected.filter(x=>x!==n)})}>T{n} <X size={12}/></button>)}</div>}
          {!topics.length&&<p role="status">{!query&&errors?'No tienes preguntas pendientes con este filtro. Puedes revisar tus dudas o las que dejaste en blanco.':'Ningún tema coincide con la búsqueda.'}</p>}
          {jump}
          <div className="ft-rows" aria-label="Selección de temas">
            {topics.map(({number:n,title:name})=>{
              const count=counts.get(n)??0,on=single?n===v.topic:selected.includes(n);
              return <button key={n} type="button" aria-pressed={on} disabled={!count&&!on}
                onClick={()=>single?patch({topic:n,section:''}):patch({topics:on?selected.filter(x=>x!==n):[...selected,n]})}>
                <b>{n}</b><span><strong>{name}</strong><small>{countLabel(count)}</small></span>
                {on?<Check size={17}/>:single?<ChevronRight size={16}/>:<i/>}
              </button>;
            })}
          </div>
        </>}
      </section>
      <section className="k3-panel ft-config" ref={config} tabIndex={-1} aria-label="Configuración de la sesión">
        <header><h2>Tu sesión</h2><span className="ft-note">{sentence}</span></header>
        {!cases&&<>
          <div className="ft-available"><b>{format(pool.length)}</b> {pool.length===1?'pregunta disponible':'preguntas disponibles'}</div>
          <fieldset><legend>Número de preguntas{challenge?' de teoría':''}</legend>
            <div className="ft-choices">{[5,10,20,30,50,100].map(n=><button type="button" key={n} aria-pressed={!custom&&v.count===n} onClick={()=>{edit(false);patch({count:n});}}>{n}</button>)}</div>
            {custom||![5,10,20,30,50,100].includes(v.count)?
              <label className="ft-quantity">Cantidad (1–100)<input type="number" inputMode="numeric" min={1} max={100} value={v.count||''} onChange={e=>patch({count:Number(e.target.value)})}/></label>:
              <button type="button" className="k3-link" onClick={()=>edit(true)}>Otra cantidad</button>}
          </fieldset>
          {!challenge&&<label>Orden<select value={v.order} onChange={e=>patch({order:e.target.value as Settings['order']})}>
            {Object.entries(orders).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>}
        </>}
        <fieldset><legend>Corrección</legend><div className="ft-choices">
          <button type="button" aria-pressed={!v.deferred} onClick={()=>patch({deferred:false})}>Al responder</button>
          <button type="button" aria-pressed={v.deferred} onClick={()=>patch({deferred:true})}>Al terminar</button>
        </div></fieldset>
        {v.deferred&&<div className="ft-filter">
          <label>Tiempo<select value={v.pace} onChange={e=>patch({pace:Number(e.target.value) as Settings['pace']})}>
            <option value="0">Sin límite</option>{[45,60,90,120].map(n=><option key={n} value={n}>{n} s / pregunta</option>)}
          </select></label>
          <label>Por fallo<select value={v.penalty} onChange={e=>patch({penalty:e.target.value as Settings['penalty']})}>
            <option value="none">Sin restar</option><option value="quarter">−¼ punto</option><option value="third">−⅓ punto</option>
          </select></label>
        </div>}
        <div className="ft-summary" aria-live="polite">
          {valid?<><strong><Layers3 size={16}/>{countLabel(total)}{practical&&amount?' · Caso incluido':''}</strong>
            <span><Clock3 size={15}/>{v.deferred&&v.pace?'Tiempo total · '+[total*v.pace>=60&&Math.floor(total*v.pace/60)+' min',total*v.pace%60&&total*v.pace%60+' s'].filter(Boolean).join(' '):(estimated===1?'1 min aprox.':'Unos '+estimated+' min')+' · Sin límite'}</span>
            {amount<v.count&&!cases&&<small>{amount===1?'Se usa la única pregunta disponible.':amount?'Se usan las '+amount+' disponibles sin repetir ni añadir otros temas.':'Solo se incluye el supuesto.'}</small>}</>:
            <p>{single&&!one?'Elige un tema para empezar.':cases?'Selecciona un caso de la lista.':
              !Number.isInteger(v.count)||v.count<1||v.count>100?'Usa un número entero entre 1 y 100.':
              errors?'No hay pendientes con estos filtros. Prueba con dudas o preguntas en blanco.':'No hay preguntas disponibles con esta selección.'}</p>}
        </div>
        <button type="button" className="k3-primary ft-start" onClick={go} disabled={busy||!valid}>
          {busy?'Preparando…':challenge?'Continuar desafío':cases?'Empezar caso':'Empezar test'}<ArrowRight size={17}/>
        </button>
        {!cases&&<button type="button" className="k3-link" disabled={busy||(!valid&&!repeat)} onClick={()=>remember(repeat?null:v)}>
          {repeat?<Check size={16}/>:<Bookmark size={16}/>}{repeat?'Configuración guardada · Quitar':'Guardar configuración'}
        </button>}
      </section>
      {extra}
    </div>
  </>;
}
