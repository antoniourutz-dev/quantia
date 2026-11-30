import { useState } from 'react';
import type { AtlasBlock, StudyAtlasData } from './atlas';
import type { StudyStatus } from './types';

interface Props { atlas:StudyAtlasData; onManual:(anchor:string)=>void; manualCurrent:boolean; status:StudyStatus }
const panel='rounded-xl border border-[color:var(--sr-border)] bg-[color:var(--sr-surface)] p-3 sm:p-4';
function Block({block,id}:{block:AtlasBlock;id:string}){
 const mark=(n:string)=>({'data-b':id+'-'+n});
 if(block.type==='hierarchy')return <section className="my-5 not-prose" aria-label={block.root}>
 <div className="rounded-xl bg-indigo-700 px-4 py-3 text-center font-bold text-white" {...mark('root')}>{block.root}</div>
 <div className="mx-auto h-5 w-px bg-indigo-400" aria-hidden="true"/>
 <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{block.branches.map((branch,i)=><div key={i} className={panel}>
 <p className="font-bold text-[color:var(--sr-accent)]" {...mark('branch'+i)}>{branch.label}</p>
 <ul className="mt-2 space-y-2 pl-5 list-disc">{branch.items.map((item,j)=><li key={j} {...mark('branch'+i+'-'+j)}>{item}</li>)}</ul></div>)}</div></section>;
 if(block.type==='table')return <div className="my-5 max-w-full overflow-x-auto rounded-xl border border-[color:var(--sr-border)]" role="region" aria-label="Tabla comparativa" tabIndex={0}>
 <table className="eskema-table w-full border-collapse text-left text-sm"><thead className="bg-indigo-700 text-white"><tr>{block.columns.map((c,i)=><th key={i} scope="col" className="p-3" {...mark('head'+i)}>{c}</th>)}</tr></thead><tbody>{block.rows.map((row,i)=><tr key={i} className="border-t border-[color:var(--sr-border)]">{row.map((cell,j)=>j===0?<th key={j} scope="row" className="p-3 font-semibold" {...mark('cell'+i+'-'+j)}>{cell}</th>:<td key={j} className="p-3" {...mark('cell'+i+'-'+j)}>{cell}</td>)}</tr>)}</tbody></table></div>;
 return <section className={'my-5 '+panel}><p className="font-bold" {...mark('heading')}>{block.heading}</p><ol className="mt-3 space-y-2 pl-6 list-decimal">{block.items.map((item,i)=><li key={i} {...mark('item'+i)}>{item}</li>)}</ol></section>;
}
function Recall({sheet,mode,onMode}:{sheet:StudyAtlasData['sheets'][number];mode:boolean;onMode:(value:boolean)=>void}){
 const [revealed,setRevealed]=useState<number[]>([]);
 return <section className={'mt-4 '+panel}>
 <button type="button" className="rounded-lg border border-[color:var(--sr-border)] px-3 py-2 font-semibold" aria-expanded={mode} onClick={()=>{onMode(!mode);setRevealed([])}}>{mode?'Cerrar recuperación':'Practicar de memoria'}</button>
 {mode&&<div className="mt-3 space-y-3"><p>Responde sin consultar el esquema y comprueba tu respuesta.</p>{sheet.recall.map((r,i)=><div key={i} className="border-t border-[color:var(--sr-border)] pt-3"><p>{r.question}</p><button type="button" className="mt-2 rounded-lg border border-[color:var(--sr-border)] px-3 py-2 text-sm font-semibold" aria-expanded={revealed.includes(i)} aria-controls={sheet.id+'-answer-'+i} onClick={()=>setRevealed(prev=>prev.includes(i)?prev.filter(x=>x!==i):[...prev,i])}>{revealed.includes(i)?'Ocultar respuesta':'Mostrar respuesta'}</button><div id={sheet.id+'-answer-'+i} hidden={!revealed.includes(i)} className="mt-2">{revealed.includes(i)?r.answer:null}</div></div>)}</div>}
 </section>;
}
function Sheet({sheet,onManual,manualCurrent}:{sheet:StudyAtlasData['sheets'][number];onManual:(anchor:string)=>void;manualCurrent:boolean}){
 const [recallMode,setRecallMode]=useState(false);
 return <section className="border-t border-[color:var(--sr-border)] pt-6">
 <h2 id={sheet.id} data-b={sheet.id+'-title'}>{sheet.title}</h2>
 <p data-b={sheet.id+'-objective'}>{sheet.objective}</p>
 <div hidden={recallMode}>
 {sheet.blocks.map((block,i)=><Block key={i} block={block} id={sheet.id+'-b'+i}/>)}
 <div className="flex flex-wrap gap-2" aria-label="Fundamento normativo">{sheet.rules.map(rule=><button key={rule.anchor+'-'+rule.article} type="button" className="rounded-lg border border-[color:var(--sr-border)] px-3 py-2 text-sm font-semibold" disabled={!manualCurrent} onClick={()=>onManual(rule.anchor)}>Art. {rule.article} · Manual</button>)}</div>
 </div>
 <Recall sheet={sheet} mode={recallMode} onMode={setRecallMode}/>
 </section>;
}
export default function StudyAtlas({atlas,onManual,manualCurrent,status}:Props){
 return <div className="eskema-atlas min-w-0 space-y-8">
 <p className="text-sm text-[color:var(--sr-muted)]">Atlas {atlas.atlas_version} · {atlas.coverage==='partial'?'Cobertura parcial':'Cobertura completa'} · {status==='draft'?'Borrador para revisión':'Material de estudio'}</p>
 {!manualCurrent&&<p role="status" className="rounded-xl border border-amber-400 p-3">Este atlas se basa en otra versión del manual. Comprueba las referencias antes de estudiar.</p>}
 {atlas.sheets.map(sheet=><Sheet key={atlas.atlas_version+sheet.id} sheet={sheet} onManual={onManual} manualCurrent={manualCurrent}/>)}
 </div>;
}
