import {BarChart3,BookOpen,Compass,FileCheck2,Target} from 'lucide-react';
import type {AppLocale} from '../../lib/locale';
const steps=['Hoy','Estudiar','Entrenar','Examinarme','Mi progreso'] as const;
const eu=['Gaur','Ikasi','Trebatu','Azterketa','Aurrerapena'];
const icons=[Compass,BookOpen,Target,FileCheck2,BarChart3];
export type Section=typeof steps[number];
export function RouteNav({active,locale,go,canExam=true}:{active:Section;locale:AppLocale;go:(s:Section)=>void;canExam?:boolean}){
  return <nav className="kp-route" aria-label={locale==='eu'?'Prestaketa':'Preparación'} data-steps={canExam?5:4}>
    {steps.map((s,i)=>{
      if(s==='Examinarme'&&!canExam)return null;
      const Icon=icons[i];
      return <button type="button" key={s} data-tab={s} aria-current={s===active?'page':undefined} onClick={()=>go(s)}>
        <Icon size={17} aria-hidden="true"/>{locale==='eu'?eu[i]:s}
      </button>;
    })}
  </nav>;
}
