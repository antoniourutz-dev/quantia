import AtlasSpatial from './AtlasSpatial';
import type { AtlasMotorPresentation, NormativeContext, ComparisonVisual, ClocksVisual } from './atlasMotor';

const tones={first:'#23466B',second:'#28785A',third:'#A16B19',fourth:'#758292'};
export function NormativeNotice({context,showRegimes}:{context:NormativeContext;showRegimes:boolean}){
 return <aside className="esk-normative-notice" aria-label="Contexto normativo">
  <strong>Contexto normativo</strong><p>{context.notice}</p>
  {showRegimes&&context.regimes.map((r,i)=><div className="esk-regime" key={i}><strong>{r.label}</strong>
   {(r.effective_from||r.effective_until)&&<small>{r.effective_from&&'Desde '+r.effective_from}{r.effective_from&&r.effective_until?' · ':''}{r.effective_until&&'Hasta '+r.effective_until}</small>}
   <p>{r.detail}</p></div>)}
  {context.recall_policy==='study-only'&&<p><strong>Solo lectura documental.</strong> No se ofrecen actividades de recuperación como reglas actuales.</p>}
 </aside>;
}
export function Comparison({visual}:{visual:ComparisonVisual}){
 const max=Math.max(...visual.rows.map(r=>r.total));
 return <section className="esk-motor-visual" aria-label={visual.heading}>
  <h3>{visual.heading}</h3><p className="esk-small">{visual.note}</p>
  <div className="esk-comparison-legend">{visual.segments.map((s,i)=><span key={i}><i aria-hidden="true" style={{background:tones[s.tone]}}/>{s.label}</span>)}</div>
  {visual.rows.map((r,i)=><div className="esk-comparison-row" key={i}>
    <div className="esk-comparison-label"><strong>{r.label}</strong><strong>{r.total} {visual.unit}</strong></div>
    <div className="esk-comparison-track" aria-hidden="true">{r.values.map((n,j)=><div className="esk-comparison-segment" key={j} style={{width:(n/max*100)+'%',background:tones[visual.segments[j].tone]}}>{n>0?n:null}</div>)}</div>
    <p className="esk-comparison-values">{r.values.map((n,j)=>visual.segments[j].label+': '+n+' '+visual.unit).join(' · ')}</p>
  </div>)}
 </section>;
}
export function LegalClocks({visual}:{visual:ClocksVisual}){
 return <section className="esk-motor-visual" aria-label={visual.heading}>
  <h3>{visual.heading}</h3><p className="esk-small">{visual.note}</p>
  {visual.clocks.map((c,i)=><div className="esk-clock" key={i}>
   <div className="esk-clock-header"><span className="esk-clock-number">{String(i+1).padStart(2,'0')}</span><div><h4>{c.label}</h4><p><strong>Inicio:</strong> {c.start}</p></div></div>
   <dl className="esk-clock-values">{c.durations.map((v,j)=><div key={j}><dt>{visual.columns[j]}</dt><dd>{v}</dd></div>)}</dl>
   <p className="esk-small">{c.condition}</p>
  </div>)}
 </section>;
}
export default function AtlasMotorVisuals({motor,reconstruct=false}:{motor:AtlasMotorPresentation;reconstruct?:boolean}){
 return <>{motor.visuals?.map((v,i)=>v.type==='spatial'?<AtlasSpatial key={i+'-'+reconstruct} visual={v} initialMode={reconstruct?'rebuild':'explore'}/>:reconstruct?null:v.type==='comparison'?<Comparison key={i} visual={v}/>:<LegalClocks key={i} visual={v}/>)}</>;
}
