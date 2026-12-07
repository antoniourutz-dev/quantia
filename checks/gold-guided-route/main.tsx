import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import GoldPilotCoach from '../../src/components/GoldPilotCoach';
import '../../src/index.css';
function Fixture(){const [target,setTarget]=useState('');return <><header className="mx-auto max-w-3xl px-4 py-4"><p className="text-xs">KUANTIA · Fixture sintético · Sin sesión real</p><h1 className="mt-3 text-lg font-bold">Tu aprendizaje</h1></header><main className="mx-auto max-w-3xl px-4 pb-20"><GoldPilotCoach userId="synthetic" minutes={20} disabled={false} onMinutes={()=>{}} onGoldStart={launch=>setTarget('Práctica · '+launch.questions.map(q=>q.id).join(','))} onStudy={(topic,anchor)=>setTarget('Manual · Tema '+topic+' · '+anchor)}/>{target&&<p role="status">Destino simulado: {target}</p>}</main></>;}
createRoot(document.getElementById('root')!).render(<Fixture/>);
