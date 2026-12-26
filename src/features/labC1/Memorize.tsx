import { short } from './catalogue';
import { lazy,Suspense,useEffect,useState } from 'react';
import { ArrowRight,Brain,Check,Layers,RotateCcw } from 'lucide-react';
import { useMemoryGate } from '../memory/useMemoryGate';
import MarkdownBody from '../studyTopics/MarkdownBody';
import { parseRepasoCards,type RepasoCard } from '../studyTopics/RepasoCards';
import { AudioTopicButton } from '../audio/AudioEngine';
import type { Topic } from './catalogue';
import { scope } from './progress';
import { documentBody,memoryAccess } from './access';
import { dueCards,readRecall,recallKey,scheduleCard } from './recall';

const MemoryPage=lazy(()=>import('../memory/MemoryPage'));

function Legislative({uid,retry}:{uid:string;retry:()=>void}){
  const access=useMemoryGate(uid,true,memoryAccess);
  if(access==='checking')return <p role="status">Comprobando el acceso a Memoria legislativa…</p>;
  if(access!=='allowed')return <section className="k3-panel">
    <h2>Memoria legislativa</h2>
    <p>La academia, la calculadora, el diccionario, el atlas de leyes, el entrenamiento y los plazos requieren acceso individual. No hemos podido confirmarlo para esta cuenta.</p>
    <button className="k3-link" onClick={retry}>Volver a comprobar acceso</button>
  </section>;
  return <Suspense fallback={<p role="status">Abriendo el módulo…</p>}><MemoryPage userId={scope(uid)}/></Suspense>;
}

type Props={uid:string;topics:Topic[];initial:number;read:(n:number)=>void;practice:(n:number)=>void;busy:boolean;now:number;changed:()=>void};
export function Memorize(props:Props){
  const {uid,initial,topics,now}=props;
  const [legislative,switchMode]=useState(false);
  const [check,retry]=useState(0);
  const [number,choose]=useState(initial);
  const topic=topics.find(t=>t.number===number)??topics[0];
  const due=dueCards(topics,readRecall(uid),now);
  return <div className="k3-stack">
    <div className="learn-banner">
      <h1>Memorización</h1>
      <div className="ft-chips" role="group" aria-label="Tipo de memorización">
        <button aria-pressed={!legislative} onClick={()=>switchMode(false)}><Layers size={16}/> Tarjetas</button>
        <button aria-pressed={legislative} onClick={()=>switchMode(true)}><Brain size={16}/> Memoria legislativa</button>
      </div>
    </div>
    {legislative?<Legislative key={check} uid={uid} retry={()=>retry(x=>x+1)}/>:<div className="learn-layout">
      <section className="k3-panel learn-aside">
        <h2>Repaso activo</h2>
        <label>Tema de las tarjetas
          <select value={topic.number} onChange={e=>choose(Number(e.target.value))}>
            {topics.map(t=><option key={t.id} value={t.number}>Tema {t.number} · {short(t)}</option>)}
          </select>
        </label>
        <p>{short(topic)}</p>
        <div className="k3-actions"><button className="k3-link" onClick={()=>props.read(topic.number)}>Leer tema</button>
          <AudioTopicButton topicId={topic.id}/></div>
        {!!due.length&&<div className="learn-queue"><strong>Para hoy · {due.length}</strong><div className="ft-chips">
          {[...new Set(due)].map(n=><button key={n} aria-pressed={topic.number===n} onClick={()=>choose(n)}>Tema {n} · {due.filter(i=>i===n).length}</button>)}
        </div></div>}
      </section>
      <Deck key={topic.id} {...props} topic={topic}/>
    </div>}
  </div>;
}

function Deck({uid,topic,changed,busy,practice}:Props&{topic:Topic}){
  const version=topic.resources.find(d=>d.kind==='repaso');
  const [retry,again]=useState(0);
  const [cards,load]=useState<RepasoCard[]|null>(null);
  const [failed,fail]=useState(false);
  const [warning,warn]=useState(false);
  const [round,start]=useState<RepasoCard[]>([]);
  const [misses,miss]=useState<RepasoCard[]>([]);
  const [index,advance]=useState(0);
  const [visible,reveal]=useState(false);
  useEffect(()=>{
    let live=true;
    if(!version){load([]);return;}
    fail(false);
    void documentBody(version).then(body=>{
      if(!live)return;
      const all=parseRepasoCards(body);
      const scores=readRecall(uid);
      const due=(c:RepasoCard)=>scores[version.id+':'+c.id]?.next??0;
      const now=Date.now();
      const scheduled=all.filter(c=>due(c)<=now).sort((a,b)=>(due(a)||Infinity)-(due(b)||Infinity));
      load(all);start(scheduled);
    }).catch(()=>{if(live)fail(true);});
    return ()=>{live=false;};
  },[uid,version,retry]);
  const card=round[index];
  const reset=(list:RepasoCard[])=>{start(list);miss([]);advance(0);reveal(false);};
  const answer=(recalled:boolean)=>{
    if(!card||!visible||!version)return;
    const key=version.id+':'+card.id;
    const scores=readRecall(uid);
    scores[key]=scheduleCard(scores[key],recalled,Date.now());
    try{localStorage.setItem(recallKey(uid),JSON.stringify(scores));changed();}
    catch{warn(true);}
    if(!recalled)miss([...misses,card]);
    advance(index+1);reveal(false);
  };
  if(failed)return <p role="alert">No se pudo abrir el repaso. <button className="k3-link" onClick={()=>again(n=>n+1)}>Reintentar</button></p>;
  if(!cards)return <p role="status">Preparando tarjetas…</p>;
  return <section className="k3-panel learn-deck" aria-label="Tarjetas de repaso">
    <header><h2>Tema {topic.number} · {cards.length} tarjetas</h2>
      {!!card&&<small>{index+1} de {round.length}</small>}</header>
    <progress max={round.length||1} value={round.length?index:1} aria-label="Avance de la ronda"/>
    <div className="learn-face" aria-live="polite">
      {card?<><small>Intenta explicar esta regla de memoria</small><h2>{card.front}</h2>
        {visible?<><div className="learn-answer"><MarkdownBody focused body={card.back}/></div>
          <div className="k3-actions"><button className="k3-secondary" onClick={()=>answer(false)}><RotateCcw size={16}/> Volver a ver</button>
          <button className="k3-primary" onClick={()=>answer(true)}><Check size={17}/> Lo recordé</button></div></>:
          <button className="k3-primary" onClick={()=>reveal(true)}>Ver respuesta <ArrowRight size={16}/></button>}</>:
        <><h2>{!cards.length?'Todavía no hay tarjetas para este tema':round.length?'Has recordado '+(round.length-misses.length)+' de '+round.length:'Estás al día en este tema'}</h2>
          {!!cards.length&&<p>{misses.length?'Vuelve a las reglas que te costaron antes de comprobarlas en un test.':'Las que recuerdes volverán a los 1, 3, 7 y 14 días.'}</p>}
          <div className="k3-actions">
            {!!misses.length&&<button className="k3-primary" onClick={()=>reset(misses)}>Repetir pendientes · {misses.length}</button>}
            {!!cards.length&&<button className="k3-secondary" onClick={()=>reset(cards)}>Repetir todas</button>}
          </div></>}
    </div>
    {warning&&<p role="alert">No se pudo guardar el repaso en este navegador.</p>}
    <div className="learn-transfer">
      <div><strong>Comprueba lo aprendido</strong><p>Solo los resultados del test actualizan tu dominio.</p></div>
      <button className="k3-secondary" disabled={busy} onClick={()=>practice(topic.number)}>Test breve <ArrowRight size={16}/></button>
    </div>
  </section>;
}
