import AtlasMotorVisuals, { NormativeNotice } from './AtlasMotorVisuals';
import { useMemo, useState } from 'react';
import { articleMatches, buildRecallTasks, missedRecall, recallQueue, type RecallFilter, type RecallRating } from './atlasRecall';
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
  onPracticeRule?: (rule: StudyAtlasData['sheets'][number]['rules'][number]) => void;
  practicePending?: boolean;
}
type Mode = 'study' | 'reconstruct' | 'questions';
type SheetData = StudyAtlasData['sheets'][number];
const typeLabel = { hierarchy: 'Mapa de relaciones', table: 'Matriz de contraste', ordered_list: 'Secuencia de memoria', decision_tree:'Ruta de decisión', concept_flow:'Arquitectura de la norma', insight:'Claves de examen', concept_map:'Mapa conceptual multinivel', timeline:'Cronograma jurídico', competency_map:'Diagrama de competencias' };
const signal = (value: string) => /^solo\b/i.test(value) ? 'exception' : /^sí(?:,|$)/i.test(value) ? 'yes' : /^no(?:,|$| por )/i.test(value) ? 'no' : 'neutral';

function MemoryText({value, id, masked}: {value:string; id:string; masked:boolean}) {
 const [stage,setStage]=useState<'hidden'|'attempt'|'reference'>('hidden');
 const [draft,setDraft]=useState('');
 if(!masked)return <span data-b={id}>{value}</span>;
 if(stage==='hidden')return <button type="button" className="esk-memory" aria-expanded={false} onClick={()=>setStage('attempt')}>Completar</button>;
 return <span className="esk-memory-editor">
  {stage==='attempt'?<><textarea aria-label="Reconstruye el contenido" rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Escribe de memoria…"/><button type="button" className="esk-control" onClick={()=>setStage('reference')}>{draft.trim()?'Comparar con referencia':'Consultar referencia'}</button></>:<><span className="esk-small">Referencia</span><span className="esk-memory-reference">{value}</span>{draft.trim()&&<span className="esk-memory-draft">Tu respuesta: {draft}</span>}</>}
  <button type="button" className="esk-control" onClick={()=>{setStage('hidden');setDraft('')}}>Volver a ocultar</button>
 </span>;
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
function Decision({block,masked,interactiveFirst=false}:{block:Extract<AtlasBlock,{type:'decision_tree'}>;masked:boolean;interactiveFirst?:boolean}) {
 const [path,setPath]=useState([block.start]);
 const [explore,setExplore]=useState(masked||interactiveFirst);
 const [reveal,setReveal]=useState(false);
 const current=block.nodes.find(n=>n.id===path[path.length-1])!;
 return <div className="esk-decision">
 <h3>{block.heading}</h3>
 <div className="esk-decision-tabs"><button type="button" className="esk-control" aria-pressed={!explore} disabled={masked} onClick={()=>setExplore(false)}>Mapa completo</button><button type="button" className="esk-control" aria-pressed={explore} onClick={()=>setExplore(true)}>{interactiveFirst?'Simular decisión':'Explorar decisión'}</button></div>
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

function Block({block,id,masked,index,interactiveFirst=false}:{block:AtlasBlock;id:string;masked:boolean;index:number;interactiveFirst?:boolean}) {
  const mark=(n:string)=>({'data-b':id+'-'+n});
  const memory=(value:string,suffix:string)=><MemoryText key={id+'-'+suffix} id={id+'-'+suffix} value={value} masked={masked}/>;
  return <section className="esk-block" id={id}>
    <div className="esk-kicker"><span>{String(index+1).padStart(2,'0')}</span> {typeLabel[block.type]}</div>
    {block.type==='concept_map' ? <ConceptMap block={block} masked={masked} id={id}/> : block.type==='timeline' ? <Timeline block={block} masked={masked} id={id}/> : block.type==='competency_map' ? <CompetencyMap block={block} masked={masked} id={id}/> : block.type==='decision_tree' ? <Decision block={block} masked={masked} interactiveFirst={interactiveFirst}/> : block.type==='concept_flow' ? <div className="esk-flow"><h3>{block.heading}</h3>{block.stages.map((stage,i)=><div key={i} className={'esk-stage esk-stage-'+stage.tone}><div className="esk-stage-label" {...mark('stage'+i)}>{stage.label}</div><div className="esk-stage-items">{stage.items.map((v,j)=><div key={j}>{memory(v,'stage'+i+'-'+j)}</div>)}</div></div>)}</div> : block.type==='insight' ? <div className="esk-insights"><h3>{block.heading}</h3>{block.items.map((item,i)=><div key={i} className={'esk-insight esk-insight-'+item.tone}><strong {...mark('insight'+i)}>{item.label}</strong><div>{memory(item.detail,'insight'+i+'-detail')}</div></div>)}</div> : block.type==='hierarchy' ? <div className="esk-map" aria-label={block.root}>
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

const recallFilters:Record<RecallFilter,string>={all:'Todo',question:'Preguntas',enumeration:'Enumeraciones',article:'Artículos',contrast:'Contrastes'};
type PracticeRule = NonNullable<Props['onPracticeRule']>;
function Recall({sheet,onPracticeRule,practicePending}:{sheet:SheetData;onPracticeRule?:PracticeRule;practicePending?:boolean}) {
 const tasks=useMemo(()=>buildRecallTasks(sheet),[sheet]);
 const [filter,setFilter]=useState<RecallFilter>('question');
 const [queue,setQueue]=useState(()=>recallQueue(tasks,'question'));
 const [cursor,setCursor]=useState(0);
 const [revealed,setRevealed]=useState(false);
 const [draft,setDraft]=useState<string[]>([]);
 const [ratings,setRatings]=useState<Record<string,RecallRating>>({});
 const [round,setRound]=useState(1);
 const [attempted,setAttempted]=useState(false);
 const task=tasks.find(t=>t.id===queue[cursor]);
 const finished=!task;
 const remembered=queue.filter(id=>ratings[id]==='remembered').length;
 const review=queue.filter(id=>ratings[id]==='review').length;
 const skipped=queue.filter(id=>ratings[id]==='revealed').length;
 const missed=missedRecall(queue,ratings);
 const available=Object.keys(recallFilters).filter(k=>recallQueue(tasks,k as RecallFilter).length>0) as RecallFilter[];
 function restart(next:string[],nextFilter=filter){
  setFilter(nextFilter);setQueue(next);setCursor(0);setRevealed(false);setDraft([]);setRatings({});setRound(r=>r+1);setAttempted(false);
 }
 function rate(value:RecallRating){
  if(!task||!revealed)return;
  setRatings(p=>({...p,[task.id]:value}));setCursor(c=>c+1);setDraft([]);setRevealed(false);setAttempted(false);
 }
 function setAnswer(index:number,value:string){setDraft(p=>{const next=[...p];next[index]=value;return next})}
 const hasText=draft.some(v=>Boolean(v?.trim()));
 const exactResult=task?.exactArticle&&hasText?articleMatches(draft[0]??'',task.exactArticle):null;
 return <section className="esk-block esk-questions">
  <div className="esk-kicker">Recuperación activa · Ronda {round}</div>
  <div className="esk-recall-summary"><strong>{Math.min(cursor,queue.length)} / {queue.length}</strong><span>Recordadas: {remembered} · Repasar: {review} · Solo consultadas: {skipped}</span></div>
  <div className="esk-recall-progress" role="progressbar" aria-label="Actividades valoradas" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(cursor,queue.length)}><div style={{width:(Math.min(cursor,queue.length)/Math.max(1,queue.length)*100)+'%'}}/></div>
  {available.length>2&&<div className="esk-recall-filters" aria-label="Tipo de entrenamiento">{available.map(k=><button type="button" className="esk-control" key={k} aria-pressed={filter===k} disabled={(!finished&&(cursor>0||revealed||hasText||attempted))||filter===k} onClick={()=>restart(recallQueue(tasks,k),k)}>{recallFilters[k]} ({recallQueue(tasks,k).length})</button>)}<p className="esk-small">Puedes elegir el tipo al comenzar o terminar la ronda.</p></div>}
  {finished?<div className="esk-recall-done" role="status"><h3>Ronda terminada</h3><p>{remembered} recordadas por autoevaluación, {review} para repasar y {skipped} solo consultadas. No constituye una nota oficial ni acredita dominio.</p>
   <div className="esk-rating">{missed.length>0&&<button type="button" onClick={()=>restart(missed)}>Repetir pendientes ({missed.length})</button>}<button type="button" onClick={()=>restart(recallQueue(tasks,filter))}>Repetir selección</button></div>
   {missed.length>0&&onPracticeRule&&<div className="esk-recall-bridge"><h4>Consolidar con preguntas del banco</h4><p>Elige una referencia de la lámina. KUANTIA seleccionará preguntas de ese apartado listas para consolidar según su sistema habitual. No se transfieren las autoevaluaciones como fallos de test.</p><div className="esk-rating">{sheet.rules.map(rule=><button type="button" key={rule.anchor+'-'+rule.article} disabled={practicePending} onClick={()=>onPracticeRule(rule)}>Art. {rule.article}</button>)}</div></div>}
  </div>:<div className="esk-question">
    <div className="esk-kicker">{recallFilters[task.kind]} · {cursor+1} de {queue.length}</div><h3>{task.prompt}</h3>
    <p className="esk-small">{task.kind==='enumeration'?'Reconstruye todos los elementos. El orden es una ayuda visual; valora el contenido y el orden solo si es jurídicamente relevante.':'Responde sin consultar la lámina antes de comprobar.'}</p>
    {task.kind==='enumeration'?<div className="esk-recall-slots">{task.reference.map((_,i)=><label key={i}><span>{String(i+1).padStart(2,'0')}</span><textarea rows={2} aria-label={'Elemento '+(i+1)} value={draft[i]??''} readOnly={revealed} onChange={e=>setAnswer(i,e.target.value)} placeholder="Recuerda el elemento…"/></label>)}</div>:<label className="esk-recall-input"><span>{task.exactArticle?'Artículo o apartado':'Tu respuesta (opcional si respondes oralmente)'}</span><textarea rows={task.exactArticle?1:3} value={draft[0]??''} readOnly={revealed} onChange={e=>setAnswer(0,e.target.value)} placeholder="Escribe de memoria…"/></label>}
    {!revealed?<div className="esk-rating"><button type="button" className="esk-control esk-primary" disabled={!hasText} onClick={()=>{setAttempted(true);setRevealed(true)}}>Comprobar respuesta</button><button type="button" onClick={()=>{setAttempted(true);setRevealed(true)}}>He respondido mentalmente</button><button type="button" onClick={()=>{setAttempted(false);setRevealed(true)}}>No lo recuerdo · consultar</button></div>:<>
    <div className="esk-answer"><strong>Respuesta de referencia</strong>{task.reference.length>1?<ol>{task.reference.map((item,i)=><li key={i}>{item}</li>)}</ol>:<p>{task.reference[0]}</p>}</div>
    {attempted&&exactResult!==null&&<p role="status">{exactResult?'Referencia coincidente.':'La referencia escrita no coincide. Comprueba el apartado exacto.'}</p>}
    {attempted?<><p className="esk-small">¿Recordaste todos los elementos esenciales sin ayuda?</p><div className="esk-rating"><button type="button" disabled={exactResult===false} onClick={()=>rate('remembered')}>Lo recordé</button><button type="button" onClick={()=>rate('review')}>Necesito repasar</button></div></>:<button type="button" className="esk-control" onClick={()=>rate('revealed')}>Continuar · solo consultada</button>}
    </>}
  </div>}
  <p className="esk-small mt-3">Autoevaluación de esta ronda, sin persistencia. Los test del banco mantienen su propio historial.</p>
 </section>;
}

function Sheet({sheet,onManual,manualCurrent,index,onPracticeRule,practicePending}:{sheet:SheetData;onManual:(anchor:string)=>void;manualCurrent:boolean;index:number;onPracticeRule?:PracticeRule;practicePending?:boolean}) {
  const [mode,setMode]=useState<Mode>('study');
  const [attempt,setAttempt]=useState(0);
  const interactiveFirst=sheet.id==='T30-ESK-001';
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
      {sheet.motor&&<AtlasMotorVisuals motor={sheet.motor} reconstruct={mode==='reconstruct'}/>}
      {mode==='reconstruct'&&<p className="esk-instruction">Reconstruye el contenido a partir de sus encabezados. Completa los huecos antes de consultar la referencia. Para una ronda con autoevaluación, usa Practicar de memoria.</p>}
      {[...sheet.blocks.map((block,i)=>({block,i}))].sort((a,b)=>mode==='study'?Number(b.block.type==='timeline'&&Boolean(b.block.simulation))-Number(a.block.type==='timeline'&&Boolean(a.block.simulation)):0).map(({block,i},displayIndex)=><Block key={mode+'-'+attempt+'-'+i} block={block} id={sheet.id+'-b'+i} index={displayIndex} masked={mode==='reconstruct'} interactiveFirst={interactiveFirst}/>)}
    </div>:<Recall sheet={sheet} onPracticeRule={sheet.motor?.normative?undefined:onPracticeRule} practicePending={practicePending}/>}
    <footer className="esk-sources">
      <div className="esk-kicker">Fundamento normativo · manual</div>
      <div>{sheet.rules.map(rule=><button key={rule.anchor+'-'+rule.article} type="button" className="esk-control" disabled={!manualCurrent} onClick={()=>onManual(rule.anchor)}>Art. {rule.article} · Manual</button>)}</div>
    </footer>
  </section>;
}

export default function StudyAtlas({atlas,onManual,manualCurrent,status,activeSheetId,onSelectSheet,inlineMaster=false,onPracticeRule,practicePending}:Props) {
  const [launch,setLaunch]=useState<{id:string;count:number}|null>(null);
  return <div className="eskema-atlas min-w-0">
    <p className="esk-atlas-meta">Atlas {atlas.atlas_version} · {atlas.coverage==='partial'?'Cobertura parcial':'Cobertura completa'} · {status==='draft'?'Borrador para revisión':'Material de estudio'}</p>
    {onSelectSheet&&atlas.sheets.some(s=>s.id==='T30-ESK-001'||s.blocks.some(b=>b.type==='timeline'&&b.simulation))&&<section className="esk-lab-launch" aria-label="Simuladores jurídicos"><div className="esk-kicker">Laboratorio jurídico</div><h2>Prueba la ley, no solo la leas</h2><p>Elige una actividad y modifica el supuesto para descubrir la consecuencia jurídica.</p><div className="esk-lab-links">{atlas.sheets.filter(s=>s.id==='T30-ESK-001'||s.blocks.some(b=>b.type==='timeline'&&b.simulation)).map(s=><button type="button" key={s.id} onClick={()=>{setLaunch(prev=>({id:s.id,count:(prev?.count??0)+1}));onSelectSheet(s.id)}}><strong>{s.id==='T30-ESK-001'?'Simular el silencio':s.blocks.some(b=>b.type==='timeline'&&b.simulation==='deadline_calendar')?'Abrir calendario de plazos':'Comparar duración y urgencia'}</strong><span>Entrar en la actividad →</span></button>)}</div></section>}
    {!manualCurrent&&<p role="status" className="esk-instruction">Este atlas se basa en otra versión del manual. Comprueba las referencias antes de estudiar.</p>}
    {atlas.master_map&&onSelectSheet&&!activeSheetId&&<MasterMap atlas={atlas} onSelect={onSelectSheet}/>}
    {(inlineMaster||!atlas.master_map||!onSelectSheet||activeSheetId)&&atlas.sheets.map((sheet,i)=>!activeSheetId||activeSheetId===sheet.id?<Sheet key={atlas.atlas_version+sheet.id+(launch?.id===sheet.id?'-'+launch.count:'')} sheet={sheet} index={i} onManual={onManual} manualCurrent={manualCurrent} onPracticeRule={manualCurrent?onPracticeRule:undefined} practicePending={practicePending}/>:null)}
  </div>;
}
