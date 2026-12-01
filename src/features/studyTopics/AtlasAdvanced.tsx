import { useState } from 'react';
import { DeadlineCalendar, ProcedureTimeline } from './AtlasSimulations';
import type { AtlasBlock, ConceptNode, MasterNode, StudyAtlasData } from './atlas';

function ExpandConcept({node,depth,masked,base}:{node:ConceptNode;depth:number;masked:boolean;base:string}) {
 const [expanded,setExpanded]=useState(depth<2);
 const [revealed,setRevealed]=useState(false);
 const hide=masked&&depth>0&&!revealed;
 return <div className="esk-concept-node">
 <div className={'esk-concept-card esk-depth-'+Math.min(depth,3)}>
 <div className="esk-concept-title">
 {node.article&&<span className="esk-article">{node.article}</span>}
 {hide?<button type="button" className="esk-memory" onClick={()=>setRevealed(true)}>Recordar concepto</button>:<strong data-b={base+'-'+node.id}>{node.label}</strong>}
 {node.children&&<button type="button" className="esk-expand" aria-label={(expanded?'Contraer ':'Ampliar ')+(hide?'rama':node.label)} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'−':'+'}</button>}
 </div>
 {!hide&&node.detail&&<p data-b={base+'-'+node.id+'-d'}>{node.detail}</p>}
 </div>
 {expanded&&node.children&&<div className="esk-concept-children">{node.children.map(child=><ExpandConcept key={child.id} node={child} depth={depth+1} masked={masked} base={base}/>)}</div>}
 </div>;
}
export function ConceptMap({block,masked,id}:{block:Extract<AtlasBlock,{type:'concept_map'}>;masked:boolean;id:string}) {
 return <div className="esk-advanced"><h3>{block.heading}</h3><p className="esk-small">Abre las ramas para pasar de la estructura al detalle.</p><ExpandConcept node={block.root} depth={0} masked={masked} base={id}/></div>;
}
function Reveal({value,masked,id}:{value:string;masked:boolean;id:string}) {
 const [shown,setShown]=useState(false);
 return masked?<button className="esk-memory" type="button" aria-expanded={shown} onClick={()=>setShown(v=>!v)}>{shown?value:'Recordar'}</button>:<span data-b={id}>{value}</span>;
}
export function Timeline({block,masked,id}:{block:Extract<AtlasBlock,{type:'timeline'}>;masked:boolean;id:string}) {
 return <div className="esk-advanced"><h3>{block.heading}</h3><p className="esk-small">{block.note}</p>
 {!masked&&block.simulation==='deadline_calendar'&&<DeadlineCalendar/>}{!masked&&block.simulation==='procedure_comparison'&&<ProcedureTimeline/>}
 <ol className="esk-time-track">{block.events.map((event,i)=><li key={i} className={'esk-time-event esk-time-'+event.tone}><div className="esk-time-pin" aria-hidden="true">{i+1}</div><div className="esk-time-card"><div className="esk-time-when"><Reveal value={event.when} masked={masked} id={id+'-when'+i}/></div><strong data-b={id+'-label'+i}>{event.label}</strong><p><Reveal value={event.detail} masked={masked} id={id+'-detail'+i}/></p></div></li>)}</ol></div>;
}
export function CompetencyMap({block,masked,id}:{block:Extract<AtlasBlock,{type:'competency_map'}>;masked:boolean;id:string}) {
 const [selected,setSelected]=useState<string|null>(null);
 const actors=new Map(block.actors.map(a=>[a.id,a]));
 const relations=block.relations.filter(r=>!selected||r.from===selected||r.to===selected);
 return <div className="esk-advanced"><h3>{block.heading}</h3><p className="esk-small">{block.note}</p>
 <div className="esk-actor-filter" aria-label="Filtrar sujetos"><button type="button" aria-pressed={selected===null} onClick={()=>setSelected(null)}>Todos</button>{block.actors.map(a=><button type="button" key={a.id} aria-pressed={selected===a.id} onClick={()=>setSelected(a.id)}>{a.label}</button>)}</div>
 <div className="esk-relations">{relations.map(r=>{const i=block.relations.indexOf(r);return <div key={i} className="esk-relation"><div className="esk-actor"><small>{actors.get(r.from)!.article}</small><strong>{actors.get(r.from)!.label}</strong></div><div className="esk-relation-arrow"><Reveal value={r.label} masked={masked} id={id+'-rel'+i}/><span aria-hidden="true">→</span></div><div className="esk-actor esk-target"><small>{actors.get(r.to)!.article}</small><strong>{actors.get(r.to)!.label}</strong></div><p className="esk-relation-detail"><Reveal value={r.detail} masked={masked} id={id+'-desc'+i}/></p></div>})}</div>
 </div>;
}
function MasterBranch({node,sheets,onSelect,depth}:{node:MasterNode;sheets:StudyAtlasData['sheets'];onSelect:(id:string)=>void;depth:number}) {
 const [expanded,setExpanded]=useState(depth===0);
 return <div className={'esk-master-node esk-master-depth-'+depth}>
 <div className="esk-master-card"><div className="esk-master-label"><strong>{node.label}</strong>{node.children&&<button type="button" className="esk-expand" aria-expanded={expanded} aria-label={(expanded?'Contraer ':'Ampliar ')+node.label} onClick={()=>setExpanded(v=>!v)}>{expanded?'−':'+'}</button>}</div><p>{node.summary}</p>
 {node.sheet_ids.length>0?<div className="esk-master-links">{node.sheet_ids.map(id=><button key={id} type="button" onClick={()=>onSelect(id)}>{sheets.find(s=>s.id===id)?.title} <span aria-hidden="true">↗</span></button>)}</div>:!node.children?<small className="esk-pending">Sin lámina específica todavía</small>:null}
 </div>
 {expanded&&node.children&&<div className="esk-master-children">{node.children.map(child=><MasterBranch key={child.id} node={child} sheets={sheets} onSelect={onSelect} depth={depth+1}/>)}</div>}
 </div>;
}
export function MasterMap({atlas,onSelect}:{atlas:StudyAtlasData;onSelect:(id:string)=>void}) {
 if(!atlas.master_map)return null;
 return <section className="esk-master"><div className="esk-kicker">Lámina maestra · visión de conjunto</div><h2>{atlas.master_map.heading}</h2><p className="esk-small">Despliega cada bloque del programa y abre las láminas disponibles. Las ramas sin desarrollo se indican expresamente.</p><div className="esk-master-grid">{atlas.master_map.branches.map(n=><MasterBranch key={n.id} node={n} sheets={atlas.sheets} onSelect={onSelect} depth={0}/>)}</div></section>;
}
