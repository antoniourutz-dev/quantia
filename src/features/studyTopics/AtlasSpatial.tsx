import { useState } from 'react';
import type { SpatialScene, SpatialVisual } from './atlasSpatial';

/** Trusted vector assets. Scene IDs select compiled artwork, not arbitrary markup. */
function OfficeArtwork(){
 return <svg viewBox="0 0 720 440" className="esk-spatial-art" aria-hidden="true" focusable="false">
  <rect x="0" y="0" width="720" height="440" rx="18" fill="#F2F6F9"/>
  <path d="M22 342 L426 302 L698 342 L698 420 L22 420Z" fill="#E0E7EE"/>
  <path d="M34 344 H686 M34 374 H686 M34 404 H686 M175 344 L130 420 M355 344 V420 M535 344 L580 420" stroke="#C9D5E0" strokeWidth="1.5"/>
  <rect x="532" y="36" width="144" height="164" rx="5" fill="#D1E6F3" stroke="#6B8397" strokeWidth="5"/>
  <path d="M604 39 V197 M535 118 H673" stroke="#A2B8C8" strokeWidth="3"/>
  {Array.from({length:11},(_,i)=><path key={i} d={`M535 ${45+i*11} H673`} stroke="#72899C" strokeWidth="5"/>)}
  <path d="M669 47 V177" stroke="#526C84" strokeWidth="2"/><circle cx="669" cy="180" r="4" fill="#526C84"/>
  <path d="M292 234 L555 234 L598 253 L337 253Z" fill="#E4C5A3" stroke="#9E8062" strokeWidth="2"/>
  <path d="M337 253 H598 V267 H337 L292 247 V234Z" fill="#B99571" stroke="#9E8062" strokeWidth="2"/>
  <path d="M313 255 V384 H326 V261 M565 269 V384 H578 V269 M344 269 V380 H358 V268" fill="#76889B" stroke="#4E6375" strokeWidth="2"/>
  <path d="M410 218 V171 H436 V217 L470 224 V231 H375 V224Z" fill="#76899B" stroke="#486278" strokeWidth="2"/>
  <rect x="378" y="96" width="130" height="93" rx="8" fill="#233F58" stroke="#152E43" strokeWidth="3"/>
  <rect x="386" y="104" width="114" height="75" rx="3" fill="#DCEAF3"/>
  <rect x="386" y="104" width="114" height="12" rx="2" fill="#54819F"/>
  <rect x="395" y="126" width="37" height="45" rx="3" fill="#ABC8DA"/>
  <path d="M442 131 H489 M442 140 H483 M442 150 H489 M442 159 H478" stroke="#769AB2" strokeWidth="3" strokeLinecap="round"/>
  <path d="M339 221 H404 L421 232 H323Z" fill="#72889A" stroke="#456177" strokeWidth="1.5"/>
  {Array.from({length:7},(_,i)=><path key={i} d={`M${341+i*9} 223 l-5 7`} stroke="#D3E1EA" strokeWidth="1.3"/>)}
  <ellipse cx="451" cy="229" rx="13" ry="7" fill="#70879A"/><path d="M451 223 v7" stroke="#D7E2EA" strokeWidth="1.3"/>
  <path d="M500 229 L516 197 L546 197 L546 229Z" fill="#C5D2DB" stroke="#6D8294" strokeWidth="2"/>
  <path d="M516 200 L536 200 L532 222 L508 222Z" fill="#FAFCFD" stroke="#A3B4C4"/><path d="M518 205 l14 0 M516 210 h15 M513 215 h16" stroke="#8299AD"/>
  <path d="M104 191 Q91 189 91 206 L105 306 Q107 317 121 317 H241" fill="none" stroke="#243F59" strokeWidth="12" strokeLinecap="round"/>
  <path d="M106 189 Q96 190 97 202 L110 280 Q111 289 126 288 L141 285 L130 191 Q128 182 117 183Z" fill="#53778C" stroke="#28485E" strokeWidth="2"/>
  <rect x="112" y="297" width="144" height="21" rx="9" fill="#53778C" stroke="#28485E" strokeWidth="2"/>
  <path d="M184 318 V371 M184 371 L130 385 M184 371 L238 385 M184 371 L184 393" stroke="#3B566B" strokeWidth="8" strokeLinecap="round"/>
  <circle cx="130" cy="389" r="7" fill="#294359"/><circle cx="238" cy="389" r="7" fill="#294359"/><circle cx="184" cy="397" r="7" fill="#294359"/>
  <path d="M157 257 L160 236 H220" fill="none" stroke="#3B566B" strokeWidth="7" strokeLinecap="round"/>
  <path d="M158 291 Q175 282 208 286 L264 299 Q279 301 283 319 L300 364 L281 371 L250 323 L186 318 Q161 317 153 300Z" fill="#435E79" stroke="#29465F" strokeWidth="2"/>
  <path d="M279 366 L300 359 L312 374 L332 381 Q340 390 328 392 H285 Q276 391 277 381Z" fill="#213D56"/>
  <path d="M274 395 L349 380 L366 392 L291 407Z" fill="#92A5B6" stroke="#526D83" strokeWidth="2"/>
  <path d="M291 407 V414 L366 399 V392" fill="#667F93"/>
  <path d="M165 172 L189 170 Q218 177 228 212 L231 270 L211 292 L155 289 Q148 244 150 203 Q151 180 165 172Z" fill="#71968B" stroke="#406F65" strokeWidth="2"/>
  <path d="M173 182 L196 182 L202 163 L175 155Z" fill="#DAB18C"/>
  <path d="M161 145 Q150 103 181 92 Q213 83 230 114 L231 138 L242 150 L231 154 Q230 170 215 174 Q188 176 174 158Z" fill="#E0B994" stroke="#A78262" strokeWidth="1.7"/>
  <path d="M159 147 Q146 124 157 105 Q178 77 207 92 Q231 97 234 120 L215 115 L203 103 L181 122 L177 145Z" fill="#34495B"/>
  <circle cx="223" cy="136" r="2" fill="#394B5C"/>
  <path d="M199 204 L234 237 L310 224" fill="none" stroke="#406F65" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M233 237 L310 224 L326 226" fill="none" stroke="#DAB18C" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M236 137 H382" stroke="#6C9DAA" strokeWidth="1.5" strokeDasharray="5 6" opacity=".8"/>
  <text x="308" y="127" fontSize="11" fill="#577486" textAnchor="middle">Línea visual orientativa</text>
 </svg>;
}
function Artwork({scene}:{scene:SpatialScene}){
 switch(scene){case 'office-workstation-v1':return <OfficeArtwork/>;}
}
type Mode='explore'|'rebuild'|'apply';
function inspectionOrder(count:number){const order=Array.from({length:count},(_,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}return order;}
export default function AtlasSpatial({visual,initialMode='explore'}:{visual:SpatialVisual;initialMode?:Mode}){
 const [mode,setMode]=useState<Mode>(initialMode);
 const [selected,setSelected]=useState(0);
 const [question,setQuestion]=useState(0);
 const [order,setOrder]=useState(()=>inspectionOrder(visual.points.length));
 const [chosen,setChosen]=useState<number|null>(null);
 const [checked,setChecked]=useState(false);
 const [draft,setDraft]=useState('');
 const [revealed,setRevealed]=useState(false);
 const [ratings,setRatings]=useState<Record<number,'remembered'|'review'>>({});
 const [answers,setAnswers]=useState<Record<number,boolean>>({});
 const targetIndex=order[question];
 const point=visual.points[selected],target=visual.points[targetIndex];
 function reset(next:Mode){setMode(next);setSelected(0);setQuestion(0);setOrder(inspectionOrder(visual.points.length));setChosen(null);setChecked(false);setDraft('');setRevealed(false);setRatings({});setAnswers({});}
 function select(i:number){
  if(mode==='apply'){if(!checked)setChosen(i);return;}
  setSelected(i);setDraft('');setRevealed(false);
 }
 function check(){if(chosen===null||checked)return;setChecked(true);setAnswers(old=>({...old,[question]:chosen===targetIndex}));}
 function next(){setQuestion(q=>(q+1)%visual.points.length);setChosen(null);setChecked(false);}
 const active=mode==='apply'?chosen:selected;
 const answerCount=Object.keys(answers).length;
 return <section className="esk-motor-visual esk-spatial" aria-label={visual.heading}>
  <header className="esk-spatial-head"><div className="esk-kicker">Laboratorio visual · EV-11</div><h3>{visual.heading}</h3><p className="esk-small">{visual.note}</p></header>
  <div className="esk-modes esk-spatial-modes" aria-label="Actividad del dibujo">
   <button type="button" aria-pressed={mode==='explore'} onClick={()=>reset('explore')}>Explorar</button>
   <button type="button" aria-pressed={mode==='rebuild'} onClick={()=>reset('rebuild')}>Reconstruir dibujo</button>
   <button type="button" aria-pressed={mode==='apply'} onClick={()=>reset('apply')}>Inspeccionar</button>
  </div>
  {mode==='apply'&&<div className="esk-spatial-question"><small>Situación {question+1} de {visual.points.length}</small><strong>{target.casePrompt}</strong><p>Selecciona el elemento en la ilustración y comprueba.</p></div>}
  {mode==='rebuild'&&<p className="esk-small">Selecciona un punto numerado. Explica la exigencia de memoria antes de revelar la referencia.</p>}
  <div className="esk-spatial-layout">
   <div className="esk-spatial-image">
    <Artwork scene={visual.scene}/>
    {visual.points.map((p,i)=><button type="button" key={p.id} className={'esk-hotspot'+(active===i?' is-active':'')+(checked&&mode==='apply'&&i===targetIndex?' is-correct':'')} style={{left:p.x+'%',top:p.y+'%'}} aria-label={mode==='explore'?'Punto '+(i+1)+': '+p.label:'Punto '+(i+1)} aria-pressed={active===i} disabled={mode==='apply'&&checked} onClick={()=>select(i)}>{i+1}</button>)}
   </div>
   <div className="esk-spatial-side">
    <div className="esk-spatial-points" aria-label="Lista accesible de elementos">
     {visual.points.map((p,i)=><button key={p.id} type="button" aria-label={'Seleccionar punto '+(i+1)+(mode==='explore'?': '+p.label:'')} aria-pressed={active===i} disabled={mode==='apply'&&checked} onClick={()=>select(i)}><span>{i+1}</span>{mode==='explore'?p.label:'Punto '+(i+1)}{mode==='rebuild'&&ratings[i]&&<small>{ratings[i]==='remembered'?'Recordado':'Repasar'}</small>}</button>)}
    </div>
    {mode==='explore'&&<div className="esk-spatial-detail"><span className="esk-spatial-source">Obligación normativa · {point.article}</span><h4>{point.label}</h4><p>{point.rule}</p>{point.guidance&&<div className="esk-spatial-guidance"><strong>Orientación técnica (no mínimo legal)</strong><p>{point.guidance}</p></div>}</div>}
    {mode==='rebuild'&&<div className="esk-spatial-detail"><h4>Punto {selected+1}</h4><p>{point.prompt}</p><label><span>Tu explicación</span><textarea rows={3} value={draft} readOnly={revealed} onChange={e=>setDraft(e.target.value)}/></label>
     {!revealed?<button type="button" className="esk-control" onClick={()=>setRevealed(true)}>Ver referencia</button>:<><span className="esk-spatial-source">{point.article}</span><p><strong>{point.label}</strong> — {point.rule}</p><p className="esk-small">Autoevaluación: ¿lo explicaste sin ayuda?</p><div className="esk-rating"><button type="button" disabled={!draft.trim()} onClick={()=>setRatings(old=>({...old,[selected]:'remembered'}))}>Lo reconstruí</button><button type="button" onClick={()=>setRatings(old=>({...old,[selected]:'review'}))}>Repasar</button></div></>}
     <p className="esk-small">Valorados: {Object.keys(ratings).length}/{visual.points.length}. No es una calificación oficial.</p></div>}
    {mode==='apply'&&<div className="esk-spatial-detail">{!checked?<><p>Elemento seleccionado: {chosen===null?'ninguno':chosen+1}</p><button className="esk-control esk-primary" type="button" disabled={chosen===null} onClick={check}>Comprobar elemento</button></>:<>
     <p role="status"><strong>{chosen===targetIndex?'Localización correcta':'Revisa la localización'}</strong></p><span className="esk-spatial-source">{target.article}</span><h4>{target.label}</h4><p>{target.caseFeedback}</p><button className="esk-control" type="button" onClick={next}>Siguiente situación</button></>}
     <p className="esk-small">Aciertos por situación: {Object.values(answers).filter(Boolean).length}/{answerCount}. Sin persistencia.</p></div>}
   </div>
  </div>
 </section>;
}
