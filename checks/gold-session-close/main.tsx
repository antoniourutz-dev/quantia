import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import GoldPilotCoach from '../../src/components/GoldPilotCoach';
import PostTestStats from '../../src/components/PostTestStats';
import type {FinishedTestPayload,Question} from '../../src/types';
import '../../src/index.css';
const state=new URLSearchParams(location.search).get('state')??'success';
const questions:Question[]=Array.from({length:3},(_,i)=>({id:String(i+1),number:i+1,text:'Pregunta sintética '+(i+1),options:[{id:'a',text:'Respuesta correcta'},{id:'b',text:'Respuesta incorrecta'}],correctAnswer:'a',explanation:'Explicación sintética',syllabus:'specific',category:'Tema '+(i===2?3:1),questionScope:'specific'}));
const payload:FinishedTestPayload={score:['reinforce','partial'].includes(state)?1:3,flaggedQuestionIds:['1'],answers:state==='empty'?[]:questions.slice(0,state==='partial'?1:3).map((q,i)=>({questionId:q.id,selectedOption:state==='reinforce'&&i>0?'b':'a',correctOption:'a',isCorrect:state!=='reinforce'||i===0,answeredAt:'2026-12-05T10:00:00Z',responseTimeMs:1000,timeToFirstSelectionMs:500,changedAnswer:false}))} as FinishedTestPayload;
function Fixture(){
 const [destination,setDestination]=useState('');
 return <><header className="mx-auto max-w-3xl px-4 py-4 text-slate-800"><p className="text-xs font-semibold">KUANTIA · Fixture sintético · Sin sesión real</p><h1 className="mt-3 text-lg font-bold">Tu aprendizaje</h1></header><main className="mx-auto max-w-3xl px-4"><PostTestStats payload={payload} questions={questions} mode="custom" curriculum="gv_adm_c1_2026" syncingSession={state==='syncing'} onGoHome={()=>setDestination('GOLD')} onGoBack={()=>setDestination('GOLD')} onRestart={()=>{throw Error('No debe repetir el test');}} onOpenStats={()=>setDestination('Estadísticas')} onOpenSettings={()=>setDestination('Ajustes')} goldContinuation={<GoldPilotCoach userId="synthetic-only" minutes={20} disabled={state==='syncing'} surface="results" expectedJourneyId="synthetic" expectedSessionId={state==='stale'?'other':'s1'} syncFailed={state==='sync-error'} emptySubmission={state==='empty'} onStudy={()=>setDestination('Manual')} onReturn={()=>setDestination('GOLD')}/>}/>{destination&&<p role="status">Destino simulado: {destination}</p>}</main></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
