import { useState } from 'react';
import { timeLabel, type Diagram, type Family } from './model';

const ink = '#243653';
const blue = '#00645e';
const accent = '#0f766e';
function Needle({degrees,length,color,width}:{degrees:number;length:number;color:string;width:number}){
  return <line transform={'rotate('+degrees+' 50 50)'} x1="50" y1="50" x2="50" y2={50-length} stroke={color} strokeWidth={width} strokeLinecap="round"/>;
}
function Dice({value,y}:{value:number;y:number}){
  const indices = [[],[3],[0,6],[0,3,6],[0,1,5,6],[0,1,3,5,6],[0,1,2,4,5,6]][value];
  return <g transform={'translate(0 '+y+')'}>{indices.map(i=><circle key={i} cx={[37,63,37,50,63,37,63][i]} cy={[10,10,22,22,22,34,34][i]} r="4.3" fill={ink}/>)}</g>;
}
export function Glyph({family,value}:{family:Family;value:string}){
  const [x,y,tone,size] = value.split('/').map(Number);
  if(family==='clock'||family==='gauge'){
    const clock=family==='clock';
    return <svg viewBox="0 0 100 100" role="img" aria-label={clock?'Reloj a las '+timeLabel(x):'Aguja en '+x+', pantalla '+y}>
      <circle cx="50" cy="50" r="47" fill="white" stroke={ink} strokeWidth="3"/>
      {Array.from({length:clock?12:21},(_,i)=>{
        const deg=clock?i*30:-135+i*13.5;
        const rad=deg*Math.PI/180;
        return <g key={i}>
          <line x1="50" x2="50" y1="5" y2={i% (clock?3:5)===0?13:10} stroke={ink} strokeWidth={clock?3:2} transform={'rotate('+deg+' 50 50)'}/>
          {(!clock && i%5===0) && <text x={50+30*Math.sin(rad)} y={54-30*Math.cos(rad)} fontSize="11" fontWeight="bold" textAnchor="middle" fill={ink}>{10*i}</text>}
        </g>;
      })}
      {clock?<><Needle degrees={x/2} length={24} color={ink} width={6}/><Needle degrees={x*6} length={36} color={blue} width={3.5}/></>:
        <><Needle degrees={-135+1.35*x} length={38} color="#c2410c" width={3.5}/><rect x="34" y="65" width="32" height="20" rx="4" fill={ink}/><text x="50" y="80" textAnchor="middle" fontWeight="bold" fontSize="16" fill="white">{y}</text></>}
      <circle cx="50" cy="50" r="4" fill={ink}/>
    </svg>;
  }
  if(family==='domino')return <svg viewBox="0 0 100 100" role="img" aria-label={x+' arriba y '+y+' abajo'}>
    <rect x="24" y="4" width="52" height="92" rx="8" fill="white" stroke={ink} strokeWidth="3"/><path d="M25 50h50" stroke={ink} strokeWidth="3"/>
    <Dice value={x} y={5}/><Dice value={y} y={51}/>
  </svg>;
  if(family==='figures'){
    const arm=['arriba','horizontal','abajo'];
    return <svg viewBox="0 0 100 100" role="img" aria-label={['Izquierda '+arm[x],'derecha '+arm[y],tone?'rellena':'hueca',size?'grande':'pequeña'].join(', ')}>
      <g transform={size?'':'translate(14 25) scale(.72)'} stroke={accent} strokeLinecap="round" strokeLinejoin="round" fill={tone?accent:'white'} strokeWidth="5">
        <path d={'M12 '+[12,40,68][x]+' L40 40 H60 L88 '+[12,40,68][y]+' M44 60L32 92M56 60L68 92'} fill="none" strokeWidth="7" stroke={ink}/>
        <circle cx="50" cy="18" r="11"/><rect x="38" y="35" rx="6" width="24" height="30"/>
      </g>
    </svg>;
  }
  return <span className={family==='symbols'?'qa-symbol':''}>{value}</span>;
}
export function DiagramView({diagram:d,family}:{diagram:Diagram;family:Family}){
  const [big,setBig]=useState(false);
  switch(d.kind){
    case 'series':return <div><div className="qa-sequence" style={{gridTemplateColumns:'repeat('+(big?3:d.values.length+1)+', minmax(0,1fr))'}}>
      {d.values.map((v,i)=><Glyph key={i} family={family} value={v}/>)}<div className="qa-hole">?</div></div><button type="button" className="qa-zoom" aria-pressed={big} onClick={()=>setBig(!big)}>{big?'Reducir serie':'Ampliar serie'}</button></div>;
    case 'clues':return <ul className="qa-clues">{d.lines.map(line=><li key={line}>{line}</li>)}</ul>;
    case 'symbols':return <div className="qa-symbols">
      <div><small>Palabras</small>{d.words.map(w=><b key={w}>{w}</b>)}</div>
      <div><small>Grupos sin ordenar</small>{d.forms.map(w=><b key={w}>{w}</b>)}</div></div>;
    case 'grid':return <table className="qa-grid"><caption>Los puntos indican otras cifras ocultas.</caption><tbody>
      {d.rows.map((row,i)=><tr key={i}>{row.map((v,j)=>i===0||j===0?<th scope={i?'row':'col'} key={j}>{v}</th>:<td className={v==='?'?'qa-target':''} key={j}>{v}</td>)}</tr>)}
    </tbody></table>;
    case 'chart':return <div className="qa-chart">{d.labels.map((label,i)=><div key={label}>
      <span>{label}</span><div><i style={{width:d.values[i]*100/Math.max(...d.values)+'%'}}/></div><b>{d.values[i]}</b>
    </div>)}</div>;
  }
}
