import { lazy,Suspense,useState,useRef,useEffect,useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight,ChevronRight,LogOut,SlidersHorizontal,ShieldCheck } from 'lucide-react';
import { examCalendarDays } from '../../lib/dailyExamStrategy';
import type { DailyDuration } from '../../lib/dailyDuration';
import { asDuration,localKey } from '../preparation/plan';
import { usePreparation } from '../preparation/usePreparation';
import { Brand } from '../preparation/Brand';
import Workspace,{ home,type Action,type Position } from '../kuantia3/Workspace';
import { aptitudeRecord } from '../kuantia3/record';
import { families,type Family } from '../aptitudes/model';
import { AudioEngine,AudioLibraryPage } from '../audio/AudioEngine';
import type { ReaderLocation } from '../studyTopics/ReaderCore';
import { Shelf,TopicLinks,Bank,Marks,type Choose,type ResourceTab } from './Resources';
import { Memorize } from './Memorize';
import { dueCards,readRecall } from './recall';
import { asReaderTopics,readingApi,readerLocation,type OpenReader } from './reading';
import { curriculum,withActivity } from './catalogue';
import { closeSession,connect,makeAudio,loadBlock,onSignOut,verify,type Pack } from './access';
import { clearLocal,readProgress,persist,scope,type Progress } from './progress';
import { itinerary,examSample } from './route';
import { Outlook,Today } from './Path';
import { Session,exercise,type Block } from './Session';
import { Shortcuts,Training,type Request } from './Training';
import { changeMode,getSetup,initialSettings,setupKey,type Mode,type Settings } from './free';
import { Exam,Login,Reader,Skills } from './Tools';
import '../../index.css';
import '../aptitudes/studio.css';
import '../kuantia3/demo.css';
import '../preparation/platform.css';
import './lab.css';
import './responsive.css';
import './learning.css';

const FullReader=lazy(()=>import('./StudyReader'));

type View={kind:'home'}|{kind:'full';loc:ReaderLocation;returnTo?:number}|{kind:'reader';number:number}|{kind:'exam';count:50|100}|{kind:'skills';family?:Family}|{kind:'session';block:Block};
function Lab({pack,logout,reset}:{pack:Pack;logout:()=>void;reset:()=>void}){
  const uid=pack.bank.userId;
  const [data,set]=useState(()=>readProgress(uid));
  const [now,tick]=useState(Date.now);
  const [section,select]=useState<ResourceTab>('topics');
  const [focusTopic,focusOn]=useState<number>();
  const audio=useMemo(()=>makeAudio(uid,pack.topics,data.history),[uid,pack.topics,data.history]);
  const library=useMemo(()=>asReaderTopics(pack.topics),[pack.topics]);
  const reader=useMemo(()=>readingApi(uid,pack.topics,data.history),[uid,pack.topics,data.history]);
  const due=useMemo(()=>dueCards(pack.topics,readRecall(uid),now),[pack.topics,uid,now]);
  const [saved,book]=useState(()=>getSetup(uid));
  const [settingsTest,edit]=useState<Settings>(()=>saved??initialSettings());
  const remember=(settings:Settings|null)=>{
    try{
      if(settings)localStorage.setItem(setupKey(uid),JSON.stringify(settings));
      else localStorage.removeItem(setupKey(uid));
      book(settings);
    }catch{storageWarning(true);}
  };
  const pickMode=(mode:Mode)=>{
    edit(previous=>mode==='errors'&&position.tab!=='Entrenar'
      ?{...changeMode(previous,mode),source:'all',status:'errors',topics:[]}:changeMode(previous,mode));
    move({...home,tab:'Entrenar'});
    window.scrollTo(0,0);
  };
  const [view,change]=useState<View>({kind:'home'});
  const [position,move]=useState<Position>(home);
  const [request,open]=useState(0);
  const [busy,working]=useState(false);
  const [error,warn]=useState('');
  const [warning,storageWarning]=useState(false);
  const [settings,configure]=useState(false);
  const [date,editDate]=useState(false);
  const [erase,confirmErase]=useState(false);
  const counter=useRef(0);
  const personal=usePreparation(scope(uid));
  const today=new Date(now).getDay();
  const scheduled=personal.calendar[today];
  const [budget,adjust]=useState<{day:string;minutes:DailyDuration}|null>(null);
  const todayKey=localKey(new Date(now));
  const minutes=budget?.day===todayKey?budget.minutes:personal.customized?asDuration(scheduled.minutes):20;
  const days=examCalendarDays(data.date,new Date(now));
  const setMinutes=(m:DailyDuration)=>adjust({day:todayKey,minutes:m});
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),30000);
    return ()=>{clearInterval(timer);counter.current++;};
  },[]);
  useEffect(()=>{window.scrollTo(0,0);},[view,position.tab,position.topic]);
  const save=(part:Partial<Progress>)=>{
    const value={...data,...part};
    set(value);storageWarning(!persist(uid,value));tick(Date.now());
  };
  const ctx=useMemo(()=>withActivity(pack.bank,[
    ...(data.history?pack.bank.activity:[]),...data.trials.filter(a=>!a.blank),
  ]),[pack.bank,data.history,data.trials]);
  const attempts=useMemo(()=>[...(data.history?pack.attempts:[]),...data.attempts],[data.history,data.attempts,pack.attempts]);
  const reservedRest=personal.customized&&!scheduled.minutes;
  const route=useMemo(()=>itinerary({ctx,trials:data.trials,entries:personal.entries,days,minutes:reservedRest?0:minutes,now,calendar:personal.calendar}),
    [ctx,data.trials,personal.entries,days,minutes,now,personal.calendar,reservedRest]);
  const skills=useMemo(()=>aptitudeRecord(attempts),[attempts]);
  const ready=route.plan.map(m=>m.q);
  const index=route.bank;
  const showDate=()=>{editDate(true);configure(false);window.scrollTo(0,0);};
  const go=(v:View)=>{
    counter.current++;working(false);warn('');configure(false);editDate(false);change(v);tick(Date.now());
  };
  const back=()=>go({kind:'home'});
  const read=(n:number)=>go({kind:'reader',number:n});
  const launch=async(a:Extract<Action,{kind:'practice'}>,penalty?:Block['penalty'],free?:Request)=>{
    if(busy)return;
    const token=++counter.current;
    working(true);warn('');
    try{
      await verify(uid);
      const questions=await loadBlock(a.theory,a.practical?.questionIds);
      if(token!==counter.current)return;
      go({kind:'session',block:{name:a.title,items:questions.map(exercise),
        statement:a.practical?.case.statement,caseStart:a.theory.length,exam:penalty!==undefined,
        manual:!!free,deferred:free?.deferred,pace:free?.pace,penalty:free?.penalty??penalty}});
    }catch{
      if(token===counter.current){warn('No se pudo validar la sesión completa. Comprueba el acceso y vuelve a intentarlo.');window.scrollTo(0,0);}
    }finally{if(token===counter.current)working(false);}
  };
  const act=(a:Action)=>{
    if(a.kind==='study')read(a.topic);
    else if(a.kind==='aptitudes')go({kind:'skills',family:a.family});
    else if(a.kind==='exam')go({kind:'exam',count:a.count});
    else if(a.kind==='practice')void launch(a);
    else if(a.kind==='settings')showDate();
    else move({...home,tab:'Entrenar'});
  };
  const startFree=(r:Request)=>void launch({kind:'practice',title:r.title,theory:r.theory,practical:r.practical},undefined,r);
  const resources:Choose=(key,n)=>{
    select(key);focusOn(n);
    move({...home,tab:'Estudiar'});
    back();window.scrollTo(0,0);
  };
  const full:OpenReader=(number,kind,mark)=>{
    const topic=pack.topics.find(t=>t.number===number);
    if(topic)go({kind:'full',loc:readerLocation(topic,kind,mark),returnTo:view.kind==='reader'?view.number:undefined});
  };
  const current=view.kind==='full'?library.find(t=>t.code===view.loc.code):undefined;
  const practice=(number:number,count=5)=>{
    const all=index.filter(i=>i.topic===number);
    const prior=[...route.review,...route.transfer].filter(x=>x.number===number).map(x=>x.q);
    const ordered=new Map([...prior,...all.filter(i=>!i.last).map(i=>i.question),...all.map(i=>i.question)].map(q=>[q.id,q]));
    if(!ordered.size){warn('No hay preguntas publicadas para este tema.');window.scrollTo(0,0);return;}
    act({kind:'practice',title:'Tema '+number,theory:[...ordered.values()].slice(0,count)});
  };
  const focus=view.kind==='reader'?pack.topics.find(t=>t.number===view.number):undefined;
  const begin=()=>act({kind:'practice',title:route.title,theory:ready});
  const auto=!personal.customized||scheduled.target==='auto'&&scheduled.minutes>0&&scheduled.minutes<=60;
  const profile=skills.breakdown.find(x=>view.kind==='skills'&&x.family===view.family);
  const priority=skills.priority;
  const nextCase=ctx.cases.find(c=>c.questionIds.length*2<=minutes&&
    (!c.progress.lastAnsweredAt||now-c.progress.lastAnsweredAt>=600000)&&
    (c.progress.latestCompleteScore===null||c.progress.latestCompleteScore<1));
  const reads=pack.topics.reduce((n,t)=>n+t.resources.length,0);
  const prompt=route.priorities[0];
  const extras=!route.stopped&&(!personal.customized||scheduled.minutes>0)&&<section className="k3-panel lab-extra">
    <header><h2>Completa tu preparación</h2></header>
    {prompt&&<button className="k3-row" onClick={()=>read(prompt.number)}>
      <span className="k3-icon">{prompt.number}</span><span><strong>{prompt.title}</strong><small>{prompt.issues} con dificultad · Abrir material</small></span><ChevronRight size={16}/>
    </button>}
    {priority&&<button className="k3-row" onClick={()=>act({kind:'aptitudes',family:priority.family})}>
      <span className="k3-icon k3-blue">{priority.right}/{priority.total}</span><span><strong>{families[priority.family][0]}</strong>
        <small>Es tu aptitud con menor precisión entre las que has intentado al menos tres veces.</small></span><ChevronRight size={16}/>
    </button>}
    {nextCase&&!route.lastDay&&<button className="k3-row" disabled={busy} onClick={()=>act({kind:'practice',theory:[],practical:nextCase,title:nextCase.case.title})}>
      <span className="k3-icon k3-amber">{nextCase.case.case_number}</span><span><strong>{nextCase.case.title}</strong>
        <small>{nextCase.progress.completeAttempts?'Repite el caso para corregir fallos':'Caso pendiente'} · {nextCase.questionIds.length} preguntas</small></span><ChevronRight size={16}/>
    </button>}
    {!prompt&&!priority&&(!nextCase||route.lastDay)&&<p>Al terminar tus sesiones, aquí verás qué puedes reforzar.</p>}
  </section>;
  const info={route,days,read,setDate:showDate};
  const outlook=<Outlook {...info}/>;
  const studying=view.kind==='home'&&position.tab==='Estudiar';
  const study=section==='audio'?<AudioLibraryPage/>:section==='marks'?<Marks reader={reader} history={data.history} topics={pack.topics} full={full}/>:
    section==='bank'?<Bank items={index} topics={pack.topics} read={read} busy={busy}
      begin={theory=>act({kind:'practice',theory,title:'Banco de preguntas'})}/>:
    section==='memory'?<Memorize uid={uid} topics={pack.topics} initial={focusTopic??due[0]??prompt?.number??1}
      busy={busy} now={now} changed={()=>tick(Date.now())} read={read} practice={practice}/>:null;
  return <main className="k3-demo lab">
    <AudioEngine key={String(data.history)} api={audio} userId={scope(uid)} curriculum={curriculum}
      catalogEnabled showDock={view.kind!=='session'} mobileNav={false} pageActive={studying&&section==='audio'}
      suspended={busy||view.kind==='session'} onPractice={practice}>
    <div className="k3-brand">
      <div><Brand/><b>Laboratorio</b></div>
      <nav aria-label="Cuenta de prueba">
        {view.kind==='home'&&<button className="k3-link" aria-expanded={settings} onClick={()=>{configure(!settings);editDate(false);confirmErase(false);}}>
          <SlidersHorizontal size={17}/> Opciones</button>}
        <button className="k3-link" onClick={()=>{
          if(view.kind!=='session'||window.confirm('¿Cerrar sesión? Si hay un bloque sin entregar se perderá.'))logout();
        }}><LogOut size={16}/> Salir</button>
      </nav>
    </div>
    <div className="k3-caption">Administrativo C1 · Gobierno Vasco · Ensayos guardados solo en este navegador</div>
    {settings&&<section className="k3-panel lab-settings">
      <header><h2>Datos de la prueba</h2><button className="k3-link" onClick={()=>configure(false)}>Cerrar</button></header>
      <p>{pack.topics.length} temas · {reads} documentos publicados · {ctx.questions.length} preguntas de teoría · {ctx.cases.length} casos con {ctx.cases.reduce((n,c)=>n+c.questionIds.length,0)} preguntas.</p>
      <label><input type="checkbox" checked={data.history} onChange={e=>save({history:e.target.checked})}/> Usar mi historial de Kuantia como punto de partida</label>
      <p>Incluye resultados, escucha, lectura y marcas de esta oposición. Al desactivarlo solo verás los datos de esta prueba. Al recargar tendrás que identificarte de nuevo.</p>
      <div className="lab-between">
        <button className="k3-link" onClick={showDate}>Fecha del examen</button>
        <button className="k3-link" onClick={()=>confirmErase(!erase)}>{erase?'Cancelar':'Borrar datos de prueba'}</button>
      </div>
      {erase&&<><p>Se eliminarán los intentos, marcas, notas, repasos, posiciones de audio y preferencias de prueba de esta cuenta en este navegador.</p>
        <button className="k3-secondary" onClick={()=>{try{clearLocal(uid);localStorage.removeItem(setupKey(uid));reset();}catch{storageWarning(true);}}}>Confirmar borrado local</button></>}
    </section>}
    {date&&<form className="kp-date kp-panel" onSubmit={e=>{e.preventDefault();editDate(false);}}>
      <label>Fecha de examen <input autoFocus type="date" min={todayKey} value={data.date} onChange={e=>save({date:e.target.value})}/></label>
      <button type="button" className="kp-link" onClick={()=>save({date:''})}>Quitar fecha</button>
      <button className="kp-cta">Listo</button>
    </form>}
    {(warning||personal.warning)&&<div className="lab-error" role="alert">No se han podido guardar todos los cambios en este navegador.</div>}
    {(ctx.practicalUnavailable||pack.missingSkills)&&<div className="lab-error" role="status">{ctx.practicalUnavailable?'Algunos casos no están disponibles. ':''}{pack.missingSkills?'No se ha podido consultar el historial de aptitudes.':''}</div>}
    {error&&<div role="alert" className="lab-error">{error}</div>}
    {busy&&<div className="lab-loading" role="status">Comprobando acceso y preguntas…</div>}
    {view.kind==='home'&&<Workspace position={position} move={p=>{select('topics');move(p);}} context={ctx} attempts={attempts} days={days}
      minutes={minutes} setMinutes={setMinutes} canStudy canExam blocked={busy} onAction={act}
      agenda={{personal:{...personal,save:calendar=>{personal.save(calendar);adjust(null);}},sessions:data.sessions,
        request,onSeen:()=>open(0),onDate:showDate}}
      pilot={{
        resources:<Shelf active={studying?section:undefined} open={resources} due={due.length}/>,study,
        topicTools:n=>{
          const topic=pack.topics.find(t=>t.number===n);
          return topic&&<TopicLinks topic={topic} open={resources} full={full}/>;
        },
        hero:time=><Today route={route} time={time} busy={busy} begin={begin} free={()=>pickMode('custom')}/>,
        shortcuts:<Shortcuts open={pickMode} ctx={ctx} index={index}/>,openErrors:()=>pickMode('errors'),
        training:extra=><Training ctx={ctx} index={index} open={pickMode} busy={busy}
          saved={saved} remember={remember} value={settingsTest} set={edit} route={route}
          read={read} start={startFree} extra={extra}/>,
        today:extras,insights:outlook,
        topics:route.topics,planned:ready,review:route.review.filter(q=>['recall','slow','doubt','blank'].includes(q.kind)).map(m=>m.q),
        nextReview:route.pending.find(q=>q.kind!=='repair'&&q.kind!=='repeat')?.due??Infinity,
        adaptive:auto&&!route.stopped?{goal:!ready.length?'rest':route.plan.every(q=>q.kind==='repeat'||q.kind==='repair')?'repair':'mixed',
          minutes:!ready.length?0:route.lastDay?10:minutes,reason:route.title+'. '+(ready.length?ready.length+' preguntas elegidas según tu actividad.':'Sin tareas pendientes.')}:undefined,
      }}/>
    }
    {view.kind==='reader'&&focus&&<Reader topic={focus} back={back} busy={busy} resources={resources} full={full}
      practice={()=>practice(focus.number,Math.min(10,minutes))}/>}
    {view.kind==='full'&&(current?<Suspense fallback={<p role="status">Abriendo lector…</p>}>
      <FullReader api={reader} localOnly compact bank={ctx} warn={warn} practice={(title,theory)=>act({kind:'practice',title,theory})} curriculum={curriculum} userId={scope(uid)} topics={library}
        topic={current} kind={view.loc.kind} anchor={view.loc.anchor} annotationId={view.loc.annotationId}
        find={view.loc.find} onNavigate={loc=>{warn('');change({...view,loc});}} practicePending={busy} practiceError={error}
        onPracticeTopic={t=>practice(t.topicNumber,15)}
        onClose={()=>view.returnTo?read(view.returnTo):back()}/>
    </Suspense>:<button className="k3-link" onClick={back}>Documento no disponible · Volver</button>)}
    {view.kind==='exam'&&<Exam count={view.count} sessions={data.sessions} back={back} busy={busy} launch={penalty=>{
      try{
        const theory=examSample(ctx.questions,view.count,Date.now());
        void launch({kind:'practice',title:'Simulacro C1',theory},penalty);
      }catch{warn('No hay suficientes preguntas para este simulacro.');}
    }}/>}
    {view.kind==='skills'&&<Skills initial={view.family} level={profile&&profile.total>=5?profile.right/profile.total>=.85?3:profile.right/profile.total>=.6?2:1:1}
      back={back} launch={block=>go({kind:'session',block})}/>}
    {view.kind==='session'&&<Session block={view.block} personal={personal} week={()=>{back();move(home);open(1);}}
      again={()=>{back();move({...home,tab:'Entrenar'});}}
      leave={progress=>{back();move({...home,tab:progress?'Mi progreso':'Hoy'});}}
      memorize={n=>resources('memory',n)}
      read={n=>{select('topics');move({...home,tab:'Estudiar',topic:n});read(n);}}
      finish={(a,b,s)=>save({trials:[...data.trials,...a],attempts:[...data.attempts,...b],sessions:[s,...data.sessions]})}/>}
    {view.kind==='home'&&<div className="lab-foot"><ShieldCheck size={16}/> {data.history?'Historial consultado al entrar':'Solo resultados de prueba'}
      <button className="k3-link" onClick={()=>{configure(true);window.scrollTo(0,0);}}>Datos y privacidad <ArrowRight size={14}/></button></div>}
    </AudioEngine>
  </main>;
}

function App(){
  const [pack,enter]=useState<Pack|null>(null);
  const [version,renew]=useState(0);
  const [error,alert]=useState('');
  const [busy,wait]=useState(false);
  useEffect(()=>{
    const sub=onSignOut(()=>enter(null));
    return ()=>sub.unsubscribe();
  },[]);
  const logout=()=>{enter(null);wait(true);void closeSession().catch(()=>undefined).finally(()=>wait(false));};
  useEffect(()=>{
    if(!pack)return;
    let active=true;
    const check=()=>{if(document.visibilityState==='visible')void verify(pack.bank.userId).catch(()=>{
      if(active){alert('Vuelve a entrar para comprobar tus permisos.');logout();}
    });};
    const interval=setInterval(check,300000);
    document.addEventListener('visibilitychange',check);
    return ()=>{active=false;clearInterval(interval);document.removeEventListener('visibilitychange',check);};
  },[pack]);
  if(!pack)return <Login busy={busy} error={error} enter={async(u,p)=>{
    if(busy)return;
    wait(true);alert('');
    try{enter(await connect(u,p));}
    catch(e){
      await closeSession().catch(()=>undefined);
      alert(e instanceof Error&&/^(Necesitas|No se |Comprueba|Espera|La vista)/.test(e.message)?e.message:'No se pudo abrir el laboratorio. Revisa la conexión y vuelve a intentarlo.');
    }finally{wait(false);}
  }}/>;
  return <Lab key={pack.bank.userId+':'+version} pack={pack} logout={logout} reset={()=>renew(v=>v+1)}/>;
}
createRoot(document.getElementById('root')!).render(<App/>);
