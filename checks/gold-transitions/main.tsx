import {useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import GoldPilotCoach from '../../src/components/GoldPilotCoach';
import StudyTopicsLibrary from '../../src/features/studyTopics/StudyTopicsLibrary';
import PostTestStats from '../../src/components/PostTestStats';
import TestInterface from '../../src/components/TestInterface';
import {GoldLearningContinuity,type GoldSurface} from '../../src/lib/goldLearningContinuity';
import {openStudyRoute} from '../../src/features/studyTopics/route';
import type {GoldLaunch,GoldReaderContext} from '../../src/lib/goldJourneyApi';
import {delay} from './study';
import {finish,questions} from './api';
import '../../src/index.css';
function Fixture(){
 const [view,setView]=useState(location.hash?'manual':'coach'),[launch,setLaunch]=useState<GoldLaunch|null>(null),[saving,setSaving]=useState(false);
 const continuity=useMemo(()=>new GoldLearningContinuity(),[]);
 const prepare=(surface:GoldSurface)=>continuity.prepare(surface,()=>Promise.all([delay(250),surface==='manual'?import('../../src/features/studyTopics/StudyTopicReader'):Promise.resolve()]));
 const study=(topicNumber:number,anchor:string)=>{openStudyRoute({topicNumber,kind:'manual',anchor,annotationId:null});setView('manual');};
 const home=()=>{history.replaceState({},'/',location.pathname+location.search);setView('coach');};
 const start=(next:GoldLaunch)=>{history.replaceState({},'/',location.pathname+location.search);setLaunch(next);setView('practice');};
 const coach=(surface:'coach'|'manual'|'results',manual?:GoldReaderContext)=><GoldPilotCoach userId="synthetic" minutes={20} disabled={surface==='results'&&saving} surface={surface} manual={manual} expectedJourneyId={launch?.journeyId} expectedSessionId={launch?.sessionId} continuity={continuity} prepareSurface={prepare} onStudy={study} onGoldStart={start} onReturn={home}/>;
 return <><header className="p-4"><h1 className="text-lg font-bold">GOLD · Fixture sintético de transiciones</h1><p className="text-xs">Sin sesión real · APIs con demora · Sin escrituras externas</p></header><main className="mx-auto max-w-3xl p-4" data-fixture-view={view}>
 {view==='coach'&&coach('coach')}
 {view==='manual'&&<StudyTopicsLibrary curriculum="gv_adm_c1_2026" userId="synthetic" goldContinuation={manual=>coach('manual',manual)}/>}
 {view==='practice'&&<TestInterface questions={questions as never} mode="custom" goldGuided localOnly onCancel={home} onFinish={async()=>{setSaving(true);setView('results');await delay(800);finish();setSaving(false);}}/>}
 {view==='results'&&<PostTestStats curriculum="gv_adm_c1_2026" mode="custom" questions={questions as never} payload={{score:3,answers:[]} as never} onRestart={()=>{throw Error('Wrong conventional path');}} onGoBack={home} onGoHome={home} goldContinuation={coach('results')}/>}
 </main></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
