import { useState } from 'react';
import StudyAtlas from './StudyAtlas';
import { parseStudyAtlas } from './atlas';
import spatial from './fixtures/T12_SPATIAL_EV11.json';
import baseline from './fixtures/T12_ESKEMA_EV11_BASE.json';
import './studyReader.css';

export default function SpatialLabPreview(){
 const [active,setActive]=useState('T12-ESK-009');
 const sample=JSON.parse(JSON.stringify(baseline));
 const sheet=sample.sheets.find((s:{id:string})=>s.id==='T12-ESK-009');
 sheet.motor={visuals:[spatial]};
 sheet.rules.push({anchor:'T12-E01-R011',article:'Anexo 2.c'});
 sample.atlas_version='0.2';
 const atlas=parseStudyAtlas(sample,{topicId:sample.topic_id,topicCode:sample.topic_code});
 return <main className="min-h-screen bg-slate-100 text-slate-800">
  <header className="border-b border-slate-200 bg-white"><div className="mx-auto max-w-6xl px-4 py-4 flex flex-wrap items-center justify-between gap-3"><strong className="text-xl tracking-tight text-slate-800">KUANTIA <span className="text-sm font-normal text-slate-500">/ Laboratorio</span></strong><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">EV-11 · Prototipo independiente</span></div></header>
  <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6"><p className="text-xs font-bold tracking-widest text-slate-500">OPE ESKEMA · TEMA 12</p><h1 className="my-2 text-3xl font-bold tracking-tight">Aprende inspeccionando el puesto</h1><p className="mb-5 max-w-3xl text-sm text-slate-600">Escena interactiva incorporada al lector StudyAtlas. Explora los elementos, reconstruye las exigencias de memoria y localiza incumplimientos ficticios. El prototipo no guarda datos ni sustituye la evaluación de riesgos.</p>
  {!atlas?<p role="alert">No se pudo validar el atlas de prueba.</p>:<StudyAtlas atlas={atlas} status="draft" manualCurrent={false} onManual={()=>undefined} activeSheetId={active} onSelectSheet={setActive}/>}
  <footer className="my-6 border-t border-slate-200 pt-4 text-sm text-slate-600">Fuente: <a className="underline" href="https://www.boe.es/buscar/act.php?id=BOE-A-1997-8671">RD 488/1997</a> y manual T12 v1.4. Vista de laboratorio con datos editoriales estáticos, no sesión de producción.</footer></div>
 </main>;
}
