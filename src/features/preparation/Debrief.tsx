import {useState} from 'react';
import {ArrowRight,ChevronRight,Compass,Timer} from 'lucide-react';
import {PENALTY_RULES,formatNetScore,type PenaltyRuleId} from '../../lib/netScore';
import type {AppLocale} from '../../lib/locale';
import {causes,strategies,translate,type Signal} from './plan';
import {analyze,markedDecisions,scenario,type AnswerEvidence} from './analysis';
import type {PersonalPlan} from './usePreparation';

type Props={
  rows:AnswerEvidence[];
  locale:AppLocale;
  exam:boolean;
  penalty:PenaltyRuleId;
  inspect:(index:number)=>void;
  schedule?:()=>void;
};
export function Debrief({rows,locale,exam,penalty,inspect,schedule}:Props){
  const t=translate(locale);
  const {errors,blanks,doubts,changes,priority,median,main}=analyze(rows);
  const [repair,setRepair]=useState(0);
  const [resolve,setResolve]=useState(0);
  const decisions=exam?markedDecisions(rows,penalty):null;
  const initial=scenario(rows,penalty,0,0);
  const alternative=scenario(rows,penalty,repair,resolve);
  if(!rows.length)return null;
  const label=(r:AnswerEvidence)=>r.outcome==='blank'?t('En blanco','Erantzun gabe'):
    r.outcome==='right'?t('Acierto con duda','Zalantzarekin asmatua'):
    r.changedFromCorrect?t('Cambio a error','Zuzenetik okerrera'):t('Fallo','Akatsa');
  const feedback=main?main.problem.topic+' · '+main.count+' '+(main.count===1?t('fallo','akats'):t('fallos','akats'))+'. '+
    (main.count>1?t('Explica qué diferencia las opciones antes de volver a intentarlo.','Azaldu aukeren arteko aldea berriz saiatu aurretik.'):t('Busca el detalle que descarta tu respuesta.','Bilatu zure erantzuna baztertzen duen xehetasuna.')):
    blanks.length?t('Repite las preguntas en blanco sin mirar la solución. ¿Te faltaba tiempo o una regla?','Saiatu erantzun gabeko galderak ebazten, erantzuna begiratu gabe. Denbora ala arau bat falta zitzaizun?'):
    doubts.length?t('Acertaste con dudas. Justifica por qué las otras opciones no encajan.','Zalantzak izan arren asmatu duzu. Azaldu zergatik ez diren egokiak beste aukerak.'):
    t('Vuelve a este contenido en otra sesión con preguntas diferentes para comprobar qué recuerdas.','Itzuli eduki honetara beste saio batean, beste galdera batzuekin, zer gogoratzen duzun egiaztatzeko.');
  return <section className="kp-panel kp-result" aria-label={t('Plan de corrección','Zuzenketa plana')}>
    <header className="kp-head">
      <h2><Compass size={18}/>{priority.length?t('Qué revisar primero','Zer berrikusi lehenik'):t('Próxima comprobación','Hurrengo egiaztapena')}</h2>
      {median!==null&&<span><Timer size={15}/>{t('Tiempo mediano','Denbora medianoa')} · {median<1?'< 1':Math.round(median)} s</span>}
    </header>
    <p>{feedback}</p>
    {!!priority.length&&<div className="kp-picks">{priority.map(r=><button type="button" key={r.number} onClick={()=>inspect(r.number-1)}>
      <b>{r.number}</b><span>{label(r)}</span><ChevronRight size={14}/>
    </button>)}</div>}
    {changes.length>0&&<p>{t('Respuestas correctas que cambiaste y acabaste fallando','Aldatu ondoren oker utzitako erantzun zuzenak')} · {changes.length}. {t('Antes de cambiar, identifica una razón concreta en el enunciado.','Aldatu aurretik, bilatu arrazoi zehatz bat enuntziatuan.')}</p>}
    {decisions&&<div className="kp-decisions">
      <strong>{t('Tus respuestas con duda','Zalantzarekin erantzundakoak')}</strong>
      <p>{t('Aciertos','Zuzenak')} · {decisions.right} &nbsp; {t('Fallos','Akatsak')} · {decisions.wrong}</p>
      <div>
        <span>{t('Nota obtenida','Lortutako nota')}<b>{formatNetScore(decisions.original.scoreBase10)}</b></span>
        <span>{t('Si las dejas en blanco','Hutsik utziz gero')}<b>{formatNetScore(decisions.skipped.scoreBase10)}</b></span>
      </div>
      <small>{t('Comparamos este intento sobre 10 con la misma penalización. En el próximo, apunta qué opción pudiste descartar antes de decidir.','Saio hau 10etik alderatu dugu, zigor berarekin. Hurrengoan, identifikatu zein aukera bazter dezakezun erabaki aurretik.')}</small>
    </div>}
    {exam&&(errors.length>0||blanks.length>0)&&<details className="kp-projection">
      <summary>{t('¿Cómo cambiaría tu nota?','Nola aldatuko litzateke nota?')}</summary>
      <p>{t('Simulación sobre estas mismas preguntas. Tu resultado se conserva.','Galdera hauekin egindako simulazioa. Emaitza ez da aldatuko.')} {t('Penalización por fallo','Akats bakoitzeko zigorra')} · {PENALTY_RULES[penalty].shortLabel}</p>
      {errors.length>0&&<label>{t('Fallos que conviertes en aciertos','Asmatutako akatsak')} · {repair} / {errors.length}
        <input type="range" min={0} max={errors.length} value={repair} onChange={ev=>setRepair(Number(ev.target.value))}/></label>}
      {blanks.length>0&&<label>{t('Preguntas en blanco que aciertas','Hutsik utzitako galderetatik asmatutakoak')} · {resolve} / {blanks.length}
        <input type="range" min={0} max={blanks.length} value={resolve} onChange={ev=>setResolve(Number(ev.target.value))}/></label>}
      <output aria-live="polite">{formatNetScore(initial.scoreBase10)} <ArrowRight size={18}/> {formatNetScore(alternative.scoreBase10)} / 10</output>
    </details>}
    {schedule&&<button type="button" className="kp-link" onClick={schedule}>{t('Ajustar mi semana','Astea egokitu')} <ArrowRight size={15}/></button>}
  </section>;
}

export function MistakeReason({personal,locale,session,number,demo}:{personal:PersonalPlan;locale:AppLocale;session:string;number:number;demo?:boolean}){
  const t=translate(locale);
  const reasons=causes(t);
  const current=personal.entries.find(e=>e.session===session&&e.question===number)?.reason;
  return <fieldset className="kp-reason">
    <legend>{t('¿Qué te frenó?','Zerk eragotzi dizu asmatzea?')}</legend>
    <div>{(Object.keys(reasons) as Signal[]).map(r=><button key={r} type="button" aria-pressed={current===r}
      onClick={()=>personal.label(session,number,current===r?null:r)}>{reasons[r]}</button>)}</div>
    {current&&<p role="status">{strategies(t)[current]}</p>}
    <small>{personal.warning?t('No se pudo guardar en este dispositivo.','Ezin izan da gailu honetan gorde.'):demo?t('Se usa en la semana de ejemplo hasta que reinicies.','Adibideko astean erabiliko da berriz hasi arte.'):t('Opcional. Durante 7 días orientará tu plan en este dispositivo. Pulsa de nuevo para quitarlo.','Aukerakoa. 7 egunez erabiliko da plana egokitzeko gailu honetan. Sakatu berriz kentzeko.')}</small>
  </fieldset>;
}
