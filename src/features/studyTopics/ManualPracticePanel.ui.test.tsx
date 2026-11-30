import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import ManualPracticePanel from './ManualPracticePanel';
import type {Question} from '../../types';
import type {StudyTopicSummary} from './types';
const questions:Question[]=[{id:'1',number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific',studyLawReference:'11'},{id:'2',number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific',studyLawReference:'14'}];
vi.mock('../../lib/c1TopicPractice',()=>({loadC1TopicQuestions:()=>Promise.resolve(questions)}));
vi.mock('../../lib/c1TrainingProgressApi',()=>({loadC1ConceptActivity:()=>Promise.resolve([])}));
const topic:StudyTopicSummary={id:'t1',code:'T01',topicNumber:1,title:'Constitución',status:'published',documents:[]};
const toc=[{id:'T01-E01-R002',level:3,text:'Nacionalidad'},{id:'T01-E01-R003',level:3,text:'Igualdad'},{id:'h-1',level:2,text:'Otro apartado'}];
const props={topic,versionId:'v1',version:'1.5',toc,activeHeading:'T01-E01-R002',userId:'u1',pending:false,manualRead:0.39,onPractice:vi.fn()};
describe('Compact manual practice',()=>{
 it('keeps details closed and launches the active linked section directly',async()=>{
   const onPractice=vi.fn();
   render(<ManualPracticePanel {...props} onPractice={onPractice}/>);
   const button=await screen.findByRole('button',{name:/Practicar Nacionalidad/});
   expect(screen.queryByTestId('manual-practice-popover')).not.toBeInTheDocument();
   fireEvent.click(button);
   expect(onPractice).toHaveBeenCalledWith(expect.objectContaining({anchor:'T01-E01-R002',limit:10}));
 });
 it('opens options as an overlay and closes with Escape',async()=>{
   render(<ManualPracticePanel {...props}/>);
   await screen.findByRole('button',{name:/Practicar Nacionalidad/});
   const toggle=screen.getByRole('button',{name:'Opciones de práctica del manual'});
   fireEvent.click(toggle);
   expect(screen.getByTestId('manual-practice-popover')).toHaveClass('absolute');
   expect(screen.getByText('Manual leído: 39%')).toBeInTheDocument();
   fireEvent.keyDown(toggle,{key:'Escape'});
   expect(screen.queryByTestId('manual-practice-popover')).not.toBeInTheDocument();
   expect(toggle).toHaveFocus();
 });
 it('does not silently practice an unrelated section',async()=>{
   const onPractice=vi.fn();
   render(<ManualPracticePanel {...props} activeHeading="h-1" onPractice={onPractice}/>);
   await screen.findByText('Elige un apartado');
   expect(screen.queryByRole('button',{name:/Practicar Nacionalidad/})).not.toBeInTheDocument();
   fireEvent.click(screen.getByRole('button',{name:'Opciones de práctica del manual'}));
   fireEvent.change(screen.getByRole('combobox',{name:'Apartado del manual'}),{target:{value:'T01-E01-R003'}});
   await waitFor(()=>expect(screen.getByRole('button',{name:/Practicar Igualdad/})).toBeEnabled());
   fireEvent.click(screen.getByRole('button',{name:/Practicar Igualdad/}));
   expect(onPractice).toHaveBeenCalledWith(expect.objectContaining({anchor:'T01-E01-R003'}));
 });
});
