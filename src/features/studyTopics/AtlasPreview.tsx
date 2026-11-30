import { useState } from 'react';
import StudyAtlas from './StudyAtlas';
import { parseStudyAtlas } from './atlas';
import original from './fixtures/T01_ESKEMA_v0.6.json';
import candidate from './fixtures/T01_ESKEMA_v0.7.json';
import './studyReader.css';


const references:Record<string,{title:string;text:string}>={
 'T01-E01-R001':{title:'Art. 10 · Fundamento e interpretación',text:'Dignidad, derechos inviolables, libre desarrollo, respeto a ley y derechos ajenos. Interpretación conforme a DUDH y tratados ratificados.'},
 'T01-E01-R002':{title:'Arts. 11–13 · Titularidad',text:'Nacionalidad según ley, protección de españoles de origen, mayoría a 18 años y libertades de extranjeros conforme a tratados y ley.'},
 'T01-E01-R003':{title:'Art. 14 · Igualdad',text:'Igualdad ante la ley y prohibición de discriminación por las causas constitucionales. Tutela reforzada del art. 53.2.'},
 'T01-E01-R005':{title:'Arts. 20–22 · Libertades públicas',text:'Expresión, información veraz, reunión pacífica sin armas y asociación. Comunicación previa de manifestaciones, inscripción asociativa a efectos de publicidad y resolución judicial motivada para disolución o suspensión.'},
 'T01-E01-R006':{title:'Arts. 23–26 · Participación y garantías',text:'Participación y acceso en igualdad, tutela judicial sin indefensión, legalidad sancionadora y prohibición de privación de libertad por sanción de Administración civil.'},
 'T01-E01-R007':{title:'Arts. 27–29 · Educación, sindicación, huelga y petición',text:'Enseñanza básica obligatoria y gratuita; libertad sindical, huelga de trabajadores con garantías de servicios esenciales y petición escrita.'},
 'T01-E01-R008':{title:'Arts. 30–38 · Sección segunda',text:'Defensa, contribución, matrimonio, propiedad, fundación, trabajo, colegios, negociación colectiva y libertad de empresa; garantía del 53.1.'},
 'T01-E01-R009':{title:'Arts. 39–52 · Principios rectores',text:'Mandatos sociales y económicos sometidos al régimen del 53.3, incluido el art. 49 reformado en 2024.'},
 'T01-E01-R016':{title:'Arts. 116, 168–169 · Contexto constitucional',text:'Estados excepcionales: alarma 15 días iniciales, excepción 30 más 30 y sitio según Congreso. Reforma agravada: dos tercios de ambas Cámaras, disolución, nuevas Cámaras y referéndum obligatorio.'},
 'T01-E01-R004':{title:'Art. 17 · Libertad personal',text:'Detención preventiva: estrictamente necesaria para las averiguaciones, máximo ordinario de 72 horas y libertad o disposición judicial. Información inmediata, no obligación de declarar, asistencia letrada y habeas corpus.'},
 'T01-E02-R017':{title:'Arts. 3.1 y 9.1 · Lengua y ordenamiento',text:'Deber de conocer el castellano para todos los españoles; ciudadanos y poderes públicos sujetos a la Constitución y al ordenamiento.'},
 'T01-E02-R018':{title:'Arts. 27.4 y 30 · Enseñanza y defensa',text:'Enseñanza básica obligatoria y gratuita. Derecho y deber de defender a España; obligaciones militares, servicio civil y deberes en emergencias en los términos constitucionales.'},
 'T01-E02-R019':{title:'Arts. 31.1 y 31.3 · Contribución',text:'Todos contribuyen según capacidad económica mediante sistema justo, igualdad, progresividad y no confiscatoriedad. Prestaciones públicas con arreglo a la ley.'},
 'T01-E02-R020':{title:'Arts. 35.1, 39.3 y 45 · Otros deberes',text:'Deber de trabajar de los españoles, asistencia de padres a hijos y conservación del medio ambiente.'},
 'T01-E02-R021':{title:'Art. 118 · Resoluciones judiciales',text:'Cumplir sentencias y demás resoluciones firmes y colaborar cuando los tribunales lo requieran en el proceso y ejecución.'},
 'T01-E03-R024':{title:'Art. 103.2–3 · Órganos y función pública',text:'Órganos de Administración del Estado creados, regidos y coordinados conforme a ley; estatuto, mérito y capacidad, sindicación, incompatibilidades e imparcialidad.'},
 'T01-E03-R025':{title:'Art. 105 · Garantías administrativas',text:'Audiencia ciudadana en elaboración de disposiciones; acceso a archivos y registros con excepciones constitucionales; procedimiento de actos y audiencia del interesado cuando proceda.'},
 'T01-E03-R026':{title:'Arts. 106–107 · Control y consulta',text:'Tribunales: control de potestad reglamentaria, legalidad y fines. Indemnización en términos de ley salvo fuerza mayor. Consejo de Estado: supremo órgano consultivo del Gobierno.'},
 'T01-E01-R010':{title:'Art. 53.1 · Garantía general',text:'Los derechos y libertades del capítulo II vinculan a todos los poderes públicos. Solo por ley que respete su contenido esencial puede regularse su ejercicio; tutela conforme al art. 161.1.a.'},
 'T01-E01-R011':{title:'Art. 53.2 · Tutela reforzada',text:'Art. 14 y sección primera: tutela judicial preferente y sumaria y, en su caso, amparo. La objeción de conciencia del 30.2 añade exclusivamente amparo.'},
 'T01-E01-R012':{title:'Art. 53.3 · Principios rectores',text:'Informan la legislación positiva, la práctica judicial y la actuación de los poderes públicos. Alegación ante la jurisdicción ordinaria según las leyes de desarrollo.'},
 'T01-E01-R013':{title:'Art. 54 · Defensor del Pueblo',text:'Alto comisionado de las Cortes Generales para defender los derechos del Título I; puede supervisar a la Administración y dar cuenta a las Cortes.'},
 'T01-E01-R015':{title:'Arts. 81.1 y 161–162 · Ley orgánica y control',text:'La reserva de ley orgánica por desarrollo de derechos fundamentales se refiere a los derechos de la sección primera. El TC conoce del recurso de inconstitucionalidad y del recurso de amparo en sus respectivos ámbitos; la legitimación se regula en el art. 162.'},
 'T01-E01-R014':{title:'Art. 55 · Suspensión',text:'Suspensión general en excepción o sitio; art. 17.3 exceptuado en excepción. Suspensión individual: 17.2, 18.2 y 18.3, en las condiciones del art. 55.2.'},
 'T01-E03-R022':{title:'Art. 9.3 · Garantías',text:'Legalidad, jerarquía normativa, publicidad, irretroactividad de disposiciones sancionadoras no favorables o restrictivas de derechos individuales, seguridad jurídica, responsabilidad e interdicción de la arbitrariedad.'},
 'T01-E03-R023':{title:'Art. 103.1 · Administración',text:'Servicio objetivo a los intereses generales; eficacia, jerarquía, descentralización, desconcentración y coordinación; sometimiento pleno a la ley y al Derecho.'},
 'T01-E03-R027':{title:'Art. 31.2 · Gasto público',text:'Asignación equitativa de recursos públicos; programación y ejecución conforme a eficiencia y economía.'}
};
export default function AtlasPreview(){
 const [revision,setRevision]=useState<'original'|'candidate'>('candidate');
 const data=revision==='candidate'?candidate:original;
 const atlas=parseStudyAtlas(data,{topicId:data.topic_id,topicCode:data.topic_code});
 const [reference,setReference]=useState<string|null>(null);
 const [theme,setTheme]=useState('light');
 const [sheetId,setSheetId]=useState(()=>data.sheets.find(s=>'#'+s.id===window.location.hash)?.id??'');
 const selectSheet=(id:string)=>{setSheetId(id);setReference(null);window.history.replaceState(null,'',id?'#'+id:window.location.pathname+window.location.search);window.scrollTo({top:0,behavior:'instant'});};
 const item=reference?references[reference]:null;
 const navigate=(anchor:string)=>{setReference(anchor);window.scrollTo({top:0,behavior:'instant'});};
 return <div className="study-reader min-h-screen" data-theme={theme} data-font="sans" style={{'--sr-font-size':'16px'} as React.CSSProperties}>
 <header className="border-b border-[color:var(--sr-border)] bg-[color:var(--sr-bg)]">
 <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
 <div><div className="text-xl font-black tracking-tight text-[color:var(--sr-accent)]">kuantia</div><div className="text-xs font-medium text-[color:var(--sr-muted)]">OPE ESKEMA · entorno de demostración aislado</div></div>
 <label className="flex items-center gap-2 text-sm">Lectura <select className="rounded-lg border border-[color:var(--sr-border)] bg-[color:var(--sr-bg)] p-2" value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Clara</option><option value="sepia">Sepia</option><option value="dark">Oscura</option></select></label>
 </div></header>
 <main className="mx-auto max-w-6xl px-4 pb-12 pt-7 sm:px-6">
 <p className="text-sm text-[color:var(--sr-muted)]">Administrativo C1 · Gobierno Vasco</p>
 <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Tema 01 · Constitución Española</h1>
 <p className="mt-3 rounded-lg border border-[color:var(--sr-border)] p-3 text-sm">{revision==='candidate'?'Candidato GOLD v0.7 · cuatro láminas mejoradas · 48 preguntas de recuperación':'Contenido original v0.6 · 44 preguntas de recuperación · mostrado con el motor actualizado'}. Once láminas, cobertura parcial, manual v1.5. Demostración no publicada.</p>
 <label className="esk-matrix-focus"><span>Comparar versiones de contenido</span><select value={revision} onChange={e=>{setRevision(e.target.value==='original'?'original':'candidate');setReference(null)}}><option value="original">Original v0.6</option><option value="candidate">Candidato v0.7</option></select></label>
 <nav aria-label="Materiales de demostración" className="my-5 flex gap-2 border-b border-[color:var(--sr-border)] pb-3">
 <button type="button" onClick={()=>selectSheet('')} className={'rounded-lg px-4 py-2 font-bold '+(!reference&&!sheetId?'bg-indigo-700 text-white':'border border-[color:var(--sr-border)]')}>Mapa general</button>
 {reference&&<button type="button" className="rounded-lg bg-indigo-700 px-4 py-2 font-bold text-white">Referencia del manual</button>}
 </nav>
 {reference?<section className="study-prose"><h2>{item?.title??reference}</h2><p>{item?.text??'Referencia no incluida en este piloto.'}</p><p className="text-sm">Síntesis de apoyo · manual T01 v1.5 · <a href={data.source.legal_url} target="_blank" rel="noreferrer">Constitución en BOE</a></p><button className="mt-4 rounded-lg border border-[color:var(--sr-border)] p-3" onClick={()=>setReference(null)}>Volver a esquemas</button></section>:atlas?<>{sheetId&&<nav aria-label="Índice de láminas" className="esk-gold-nav"><button className="esk-control" type="button" disabled={atlas.sheets[0].id===sheetId} onClick={()=>selectSheet(atlas.sheets[atlas.sheets.findIndex(s=>s.id===sheetId)-1].id)}>← Anterior</button><label className="esk-sheet-select"><span>Seleccionar lámina</span><select value={sheetId} onChange={e=>selectSheet(e.target.value)}>{atlas.sheets.map((s,i)=><option key={s.id} value={s.id}>{String(i+1).padStart(2,'0')} · {s.title}</option>)}</select></label><button className="esk-control" type="button" disabled={atlas.sheets[atlas.sheets.length-1].id===sheetId} onClick={()=>selectSheet(atlas.sheets[atlas.sheets.findIndex(s=>s.id===sheetId)+1].id)}>Siguiente →</button></nav>}<article className="study-prose"><StudyAtlas key={revision} atlas={atlas} activeSheetId={sheetId||undefined} onSelectSheet={selectSheet} status="draft" manualCurrent onManual={navigate}/></article></>:<p role="alert">No se ha podido validar el atlas.</p>}
 </main></div>;
}
