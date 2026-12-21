import {useState} from 'react';
import {Timer} from 'lucide-react';
import type {PracticeSessionSummary} from '../../types';
import type {AppLocale} from '../../lib/locale';
import {localKey,translate} from './plan';
import {examPace} from './analysis';

function duration(seconds:number){
  const hours=Math.floor(seconds/3600);
  const mm=String(Math.floor(seconds%3600/60)).padStart(2,'0');
  return (hours?hours+':':'')+mm+':'+String(seconds%60).padStart(2,'0');
}

export function ExamGuide({count,sessions,locale}:{count:number;sessions:PracticeSessionSummary[];locale:AppLocale}){
  const [percent,setPercent]=useState(10);
  const t=translate(locale);
  const pace=examPace(count,percent);
  const seen=new Set<string>();
  const logs=sessions.filter(s=>s.mode==='simulacro'&&s.total===count&&Number.isInteger(s.score)&&s.score>=0&&s.score<=s.total&&
    s.id&&Number.isFinite(Date.parse(s.finishedAt))&&Date.parse(s.finishedAt)<=Date.now())
    .sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt))
    .filter(s=>{if(seen.has(s.id))return false;seen.add(s.id);return true;}).slice(0,3);
  return <details className="kp-exam-guide">
    <summary><Timer size={16}/> {t('Ensaya tu ritmo','Prestatu erritmoa')} · {pace.average} {t('s por pregunta','s galderako')}</summary>
    <p>{t('Elige cuánto reservarás para revisar. El límite del simulacro se mantiene.','Aukeratu zenbat denbora gorde berrikusteko. Simulakroaren denbora-muga bera da.')}</p>
    <label>{t('Tiempo para revisar','Berrikusteko denbora')} · {percent}% ({duration(pace.reserve)})
      <input type="range" min="0" max="25" step="5" value={percent} onChange={ev=>setPercent(Number(ev.target.value))}/>
    </label>
    <p>{t('Mira cuánto debería quedar en el reloj al terminar cada tramo de la primera vuelta.','Begiratu zenbat denbora geratu beharko litzatekeen lehen itzuliko tarte bakoitzaren amaieran.')}</p>
    <ol>{pace.milestones.map(m=><li key={m.number}>
      <span>{t('Preg.','Gal.')} {m.number}</span><b>{duration(m.left)}</b>
    </li>)}</ol>
    <small>{t('El reloj del examen muestra todo el tiempo disponible. Estos puntos de control son orientativos.','Azterketako erlojuak denbora osoa erakusten du. Kontrol hauek orientagarriak dira.')}</small>
    {logs.length>0&&<div className="kp-previous">
      <strong>{t('Últimos simulacros de esta longitud','Luzera honetako azken simulakroak')}</strong>
      {logs.map(s=><div key={s.id}>
        <time dateTime={s.finishedAt}>{locale==='eu'?localKey(new Date(s.finishedAt)):new Date(s.finishedAt).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'})}</time>
        <span>{s.score} / {s.total} {t('aciertos','zuzen')}</span>
      </div>)}
      <small>{t('Aciertos sin penalización. El temario y la dificultad pueden variar.','Asmatutakoak, zigorrik gabe. Gaiak eta zailtasuna alda daitezke.')}</small>
    </div>}
  </details>;
}
