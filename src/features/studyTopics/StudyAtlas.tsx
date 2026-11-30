import AtlasMotorVisuals, { NormativeNotice } from './AtlasMotorVisuals';
import { useState } from 'react';
import type { AtlasBlock, StudyAtlasData } from './atlas';
import type { StudyStatus } from './types';
import { ConceptMap, Timeline, CompetencyMap, MasterMap } from './AtlasAdvanced';

interface Props {
  atlas: StudyAtlasData;
  onManual: (anchor: string) => void;
  manualCurrent: boolean;
  status: StudyStatus;
  activeSheetId?: string;
  onSelectSheet?: (id:string)=>void;
  inlineMaster?: boolean;
}
type Mode = 'study' | 'reconstruct' | 'questions';
type SheetData = StudyAtlasData['sheets'][number];
const typeLabel = { hierarchy: 'Mapa de relaciones', table: 'Matriz de contraste', ordered_list: 'Secuencia de memoria', decision_tree:'Ruta de decisión', concept_flow:'Arquitectura de la norma', insight:'Claves de examen', concept_map:'Mapa conceptual multinivel', timeline:'Cronograma jurídico', competency_map:'Diagrama de competencias' };
const signal = (value: string) => /^solo\b/i.test(value) ? 'exception' : /^sí(?:,|$)/i.test(value) ? 'yes' : /^no(?:,|$| por )/i.test(value) ? 'no' : 'neutral';

function MemoryText({value, id, masked}: {value:string; id:string; masked:boolean}) {
  const [open,setOpen]=useState(false);
  if (!masked) return <span data-b={id}>{value}</span>;
  return <button type="button" className={'esk-memory '+(open?'esk-memory-open':'')} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?value:'¿Recuerdas?'}</button>;
}

function DecisionMap({block}:{block:Extract<AtlasBlock,{type:'decision_tree'}>}) {
 const map=new Map(block.nodes.map(n=>[n.id,n]));
 const renderNode=(id:string,edge?:string):React.ReactNode=>{
   const n=map.get(id)!;
   return <div className="esk-tree-branch" key={id}>
    {edge&&<div className="esk-tree-edge">{edge}</div>}
    <div className={'esk-tree-node '+(n.choices?'esk-tree-question':'esk-tree-outcome')}><strong>{n.label}</strong>{!n.choices&&n.detail&&<p>{n.detail}</p>}</div>
    {n.choices&&<div className="esk-tree-children" style={{'--esk-cols':Math.min(n.choices.length,3)} as React.CSSProperties}>{n.choices.map(c=>renderNode(c.to,c.label))}</div>}
   </div>;
 };
 return <div className="esk-tree" aria-label={block.heading}>{renderNode(block.start)}</div>;
}
function Decision({block,masked}:{block:Extract<AtlasBlock,{type:'decision_tree'}>;masked:boolean}) {
 const [path,setPath]=useState([block.start]);
 const [explore,setExplore]=useState(masked);
 const [reveal,setReveal]=useState(false);
 const current=block.nodes.find(n=>n.id===path[path.length-1])!;
 return <div className="esk-decision">
 <h3>{block.heading}</h3>
 <div className="esk-decision-tabs"><button type="button" className="esk-control" aria-pressed={!explore} disabled={masked} onClick={()=>setExplore(false)}>Mapa completo</button><button type="button" className="esk-control" aria-pressed={explore} onClick={()=>setExplore(true)}>Explorar decisión</button></div>
 {!explore?<DecisionMap block={block}/>:<><p className="esk-small">Selecciona el supuesto y sigue la ruta jurídica. Puedes volver a cualquier decisión anterior.</p>
 <div className="esk-route">{path.map((id,i)=>{const n=block.nodes.find(x=>x.id===id)!;return <div key={id} className={'esk-route-node '+(i===path.length-1?'esk-current':'')}>
 <button type="button" disabled={i===path.length-1} onClick={()=>{setPath(p=>p.slice(0,i+1));setReveal(false)}}>{masked&&!reveal&&!n.choices?'Resultado pendiente':n.label}</button>
 {i<path.length-1&&<span className="esk-edge-label">{n.choices?.find(c=>c.to===path[i+1])?.label} ↓</span>}</div>})}</div>
 {current.choices?<div className="esk-choices">{current.choices.map((c,i)=><button key={i} type="button" onClick={()=>{setPath(p=>[...p,c.to]);setReveal(false)}}>{c.label}<span aria-hidden="true">→</span></button>)}</div>:<div className="esk-result"><div className="esk-kicker">Resultado jurídico</div>{masked&&!reveal?<button type="button" className="esk-control" onClick={()=>setReveal(true)}>Comprobar resultado</button>:<><strong>{current.label}</strong><p>{current.detail}</p></>}</div>}
 {path.length>1&&<button type="button" className="esk-control mt-3" onClick={()=>{setPath([block.start]);setReveal(false)}}>Reiniciar ruta</button>}</>}
 </div>;
}
function Matrix({block,id,masked}:{block:Extract<AtlasBlock,{type:'table'}>;id:string;masked:boolean}) {
  const [selected,setSelected]=useState<number|null>(null);
  const columns=block.columns.map((_,i)=>i).filter(i=>selected===null||i===0||i===selected);
  const mark=(n:string)=>({'data-b':id+'-'+n});
  return <>
    {block.columns.length>3&&<label className="esk-matrix-focus"><span>Enfocar comparación</span><select value={selected??''} onChange={e=>setSelected(e.target.value===''?null:Number(e.target.value))}><option value="">Todas las columnas</option>{block.columns.slice(1).map((c,i)=><option key={i+1} value={i+1}>{c}</option>)}</select></label>}
    <div className="esk-matrix-wrap" role="region" aria-label="Tabla comparativa" tabIndex={0}>
      <table className="eskema-table"><thead><tr>{columns.map(i=><th key={i} scope="col" {...mark('head'+i)}>{block.columns[i]}</th>)}</tr></thead>
      <tbody>{block.rows.map((row,i)=><tr key={i}>{columns.map(j=>j===0?<th key={j} scope="row" {...mark('cell'+i+'-'+j)}>{row[j]}</th>:<td key={j}>{masked?<MemoryText id={id+'-cell'+i+'-'+j} value={row[j]} masked/>:<span data-b={id+'-cell'+i+'-'+j} className={'esk-signal esk-'+signal(row[j])}>{row[j]}</span>}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!masked&&block.rows.some(r=>columns.some(j=>j>0&&signal(r[j])!=='neutral'))&&<div className="esk-legend"><span className="esk-yes">Sí / aplicable</span><span className="esk-no">No / no aplicable</span><span className="esk-exception">Solo en el supuesto indicado</span></div>}
  </>;
}

function Block({block,id,masked,index}:{block:AtlasBlock;id:string;masked:boolean;index:number}) {
  const mark=(n:string)=>({'data-b':id+'-'+n});
  const memory=(value:string,suffix:string)=><MemoryText key={id+'-'+suffix} id={id+'-'+suffix} value={value} masked={masked}/>;
  return <section className="esk-block">
    <div className="esk-kicker"><span>{String(index+1).padStart(2,'0')}</span> {typeLabel[block.type]}</div>
    {block.type==='concept_map' ? <ConceptMap block={block} masked={masked} id={id}/> : block.type==='timeline' ? <Timeline block={block} masked={masked} id={id}/> : block.type==='competency_map' ? <CompetencyMap block={block} masked={masked} id={id}/> : block.type==='decision_tree' ? <Decision block={block} masked={masked}/> : block.type==='concept_flow' ? <div className="esk-flow"><h3>{block.heading}</h3>{block.stages.map((stage,i)=><div key={i} className={'esk-stage esk-stage-'+stage.tone}><div className="esk-stage-label" {...mark('stage'+i)}>{stage.label}</div><div className="esk-stage-items">{stage.items.map((v,j)=><div key={j}>{memory(v,'stage'+i+'-'+j)}</div>)}</div></div>)}</div> : block.type==='insight' ? <div className="esk-insights"><h3>{block.heading}</h3>{block.items.map((item,i)=><div key={i} className={'esk-insight esk-insight-'+item.tone}><strong {...mark('insight'+i)}>{item.label}</strong><div>{memory(item.detail,'insight'+i+'-detail')}</div></div>)}</div> : block.type==='hierarchy' ? <div className="esk-map" aria-label={block.root}>
      <div className="esk-root" {...mark('root')}>{block.root}</div>
      <div className="esk-branches" style={{'--esk-cols':Math.min(3,block.branches.length)} as React.CSSProperties}>
        {block.branches.map((branch,i)=><section key={i} className="esk-branch">
          <h3 {...mark('branch'+i)}>{branch.label}</h3>
          <ul>{branch.items.map((item,j)=><li key={j}>{memory(item,'branch'+i+'-'+j)}</li>)}</ul>
        </section>)}
      </div>
    </div> : block.type==='table' ? <Matrix block={block} id={id} masked={masked}/>  : <div className="esk-enum"><h3 {...mark('heading')}>{block.heading}</h3><ol>{block.items.map((item,i)=><li key={i}><span className="esk-num" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><div>{memory(item,'item'+i)}</div></li>)}</ol></div>}
  </section>;
}

function Recall({sheet}:{sheet:SheetData}) {
  const [queue,setQueue]=useState(()=>sheet.recall.map((_,i)=>i));
  const [cursor,setCursor]=useState(0);
  const [revealed,setRevealed]=useState(false);
  const [draft,setDraft]=useState('');
  const [rated,setRated]=useState<Record<number,boolean>>({});
  const [round,setRound]=useState(1);
  const index=queue[cursor];
  const finished=cursor>=queue.length;
  const correct=Object.values(rated).filter(Boolean).length;
  const missed=Object.entries(rated).filter(([,v])=>!v).map(([k])=>Number(k));
  function restart(onlyMissed:boolean){
    setQueue(onlyMissed?missed:sheet.recall.map((_,i)=>i));setCursor(0);setRevealed(false);setDraft('');setRated({});setRound(r=>r+1);
  }
  return <section className="esk-block esk-questions">
    <div className="esk-kicker">Recuperación activa · Ronda {round}</div>
    <div className="esk-recall-summary"><strong>{Math.min(cursor,queue.length)} / {queue.length}</strong><span>Recordadas: {correct} · Repasar: {missed.length}</span></div>
    <div className="esk-recall-progress" role="progressbar" aria-label="Preguntas valoradas" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(cursor,queue.length)}><div style={{width:(Math.min(cursor,queue.length)/Math.max(1,queue.length)*100)+'%'}}/></div>
    {finished?<div className="esk-recall-done" role="status"><h3>Ronda terminada</h3><p>Has valorado {queue.length} preguntas: {correct} recordadas y {missed.length} para repasar. Es una autoevaluación de esta ronda, no una nota oficial ni un diagnóstico de dominio.</p>
    <div className="esk-rating">{missed.length>0&&<button type="button" onClick={()=>restart(true)}>Repetir las falladas ({missed.length})</button>}<button type="button" onClick={()=>restart(false)}>Repetir todas</button></div></div>:<div className="esk-question">
      <div className="esk-kicker">Pregunta {cursor+1} de {queue.length}</div>
      <h3>{sheet.recall[index].question}</h3>
      <p className="esk-small">Recupera la respuesta sin consultar la lámina. Puedes escribirla o decirla en voz alta.</p>
      <label className="esk-recall-input"><span>Tu respuesta (opcional)</span><textarea rows={3} value={draft} readOnly={revealed} onChange={e=>setDraft(e.target.value)} placeholder="Escribe de memoria…"/></label>
      {!revealed?<button type="button" className="esk-control esk-primary" onClick={()=>setRevealed(true)}>Comprobar respuesta</button>:<><div className="esk-answer"><strong>Respuesta de referencia</strong><p>{sheet.recall[index].answer}</p></div><p className="esk-small">¿Recordaste todos los elementos esenciales sin ayuda?</p><div className="esk-rating">{[{label:'Lo recordé',ok:true},{label:'Necesito repasar',ok:false}].map(({label,ok})=><button type="button" key={label} onClick={()=>{setRated(p=>({...p,[index]:ok}));setCursor(c=>c+1);setDraft('');setRevealed(false)}}>{label}</button>)}</div></>}
    </div>}
    <p className="esk-small mt-3">Sin persistencia: al salir de este modo se reinicia la ronda.</p>
  </section>;
}

function Sheet({sheet,onManual,manualCurrent,index}:{sheet:SheetData;onManual:(anchor:string)=>void;manualCurrent:boolean;index:number}) {
  const [mode,setMode]=useState<Mode>('study');
  const [attempt,setAttempt]=useState(0);
  return <section className="esk-sheet">
    <header className="esk-sheet-header">
      <div className="esk-kicker">Lámina {String(index+1).padStart(2,'0')} · Prioridad {sheet.priority}</div>
      <h2 id={sheet.id} data-b={sheet.id+'-title'}>{sheet.title}</h2>
      <p data-b={sheet.id+'-objective'}>{sheet.objective}</p>
      {sheet.motor?.normative&&<NormativeNotice context={sheet.motor.normative} showRegimes={mode==='study'}/>}
      <div className="esk-modes" aria-label="Modo de estudio">
        <button type="button" aria-pressed={mode==='study'} onClick={()=>setMode('study')}>Estudiar</button>
        <button type="button" aria-pressed={mode==='reconstruct'} disabled={sheet.motor?.normative?.recall_policy==='study-only'} onClick={()=>{setMode('reconstruct');setAttempt(a=>a+1)}}>Reconstruir</button>
        <button type="button" aria-pressed={mode==='questions'} disabled={sheet.motor?.normative?.recall_policy==='study-only'} onClick={()=>setMode('questions')}>Practicar de memoria</button>
      </div>
    </header>
    {mode!=='questions'?<div className="esk-sheet-content">
      {mode==='study'&&sheet.motor&&<AtlasMotorVisuals motor={sheet.motor}/>}
      {mode==='reconstruct'&&<p className="esk-instruction">Reconstruye el contenido a partir de sus encabezados. Pulsa cada respuesta para comprobarla.</p>}
      {sheet.blocks.map((block,i)=><Block key={mode+'-'+attempt+'-'+i} block={block} id={sheet.id+'-b'+i} index={i} masked={mode==='reconstruct'}/>)}
    </div>:<Recall sheet={sheet}/>}
    <footer className="esk-sources">
      <div className="esk-kicker">Fundamento normativo · manual</div>
      <div>{sheet.rules.map(rule=><button key={rule.anchor+'-'+rule.article} type="button" className="esk-control" disabled={!manualCurrent} onClick={()=>onManual(rule.anchor)}>Art. {rule.article} · Manual</button>)}</div>
    </footer>
  </section>;
}

export default function StudyAtlas({atlas,onManual,manualCurrent,status,activeSheetId,onSelectSheet,inlineMaster=false}:Props) {
  return <div className="eskema-atlas min-w-0">
    <p className="esk-atlas-meta">Atlas {atlas.atlas_version} · {atlas.coverage==='partial'?'Cobertura parcial':'Cobertura completa'} · {status==='draft'?'Borrador para revisión':'Material de estudio'}</p>
    {!manualCurrent&&<p role="status" className="esk-instruction">Este atlas se basa en otra versión del manual. Comprueba las referencias antes de estudiar.</p>}
    {atlas.master_map&&onSelectSheet&&!activeSheetId&&<MasterMap atlas={atlas} onSelect={onSelectSheet}/>}
    {(inlineMaster||!atlas.master_map||!onSelectSheet||activeSheetId)&&atlas.sheets.map((sheet,i)=>!activeSheetId||activeSheetId===sheet.id?<Sheet key={atlas.atlas_version+sheet.id} sheet={sheet} index={i} onManual={onManual} manualCurrent={manualCurrent}/>:null)}
  </div>;
}
