import React from 'react';
import {createRoot} from 'react-dom/client';
import GoldPilotCoach from '../../src/components/GoldPilotCoach';
import '../../src/index.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><header className="mx-auto max-w-5xl px-4 py-4 text-slate-800"><p className="text-xs font-semibold">KUANTIA · Fixture sintético · Sin sesión real</p><h1 className="mt-3 text-lg font-bold">Realizar test</h1></header><main className="mx-auto max-w-5xl px-4 pb-20"><GoldPilotCoach userId="synthetic-only" minutes={20} disabled={new URLSearchParams(location.search).has('disabled')} onMinutes={()=>{}} onStudy={()=>{}}/></main></React.StrictMode>);
