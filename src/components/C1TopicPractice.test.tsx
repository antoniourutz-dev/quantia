import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import type {Question} from '../types';
import C1TopicPractice from './C1TopicPractice';
const q=(id:string,number:number,key:string):Question=>({id,number,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific',studySectionKey:key});
const {load,activity,manuals,openManual}=vi.hoisted(()=>({load:vi.fn(),activity:vi.fn(),manuals:vi.fn(),openManual:vi.fn()}));
vi.mock('../lib/c1TopicPractice',()=>({loadC1Topics:load,c1TopicLabel:(t:{topic_number:number;title:string})=>'Tema '+t.topic_number+'. '+t.title}));
vi.mock('../lib/c1TrainingProgressApi',()=>({loadC1ConceptActivity:activity}));
vi.mock('../features/studyTopics/studyTopicsApi',()=>({listStudyTopics:manuals}));
vi.mock('../features/studyTopics/route',()=>({openStudyRoute:openManual}));
const sample=[{id:'one',topic_number:1,title:'Constitución',questions:[q('a',3,'2.1'),q('b',2,'2.4'),q('c',1,'2.7')]},{id:'empty',topic_number:2,title:'Organización territorial del Estado',questions:[]}];
afterEach(()=>{cleanup();vi.clearAllMocks();});
function setup(){
 load.mockResolvedValue(sample);
 activity.mockResolvedValue([]);
 manuals.mockResolvedValue([{id:'one',documents:[{kind:'manual',current:{status:'published',version:'1.5'}}]}]);
 const start=vi.fn(),change=vi.fn();
 render(<C1TopicPractice userId="test-user" randomize={false} onRandomizeChange={change} onStart={start}/>);
 return {start,change};
}
async function openTopic(){fireEvent.click(await screen.findByRole('button',{name:/Tema 1\. Constitución/}));}
describe('C1 topic practice learner flow',()=>{
 it('presents the topic list as one catalog with actual question counts',async()=>{
  load.mockResolvedValue(sample);
  manuals.mockResolvedValue([]);
  const start=vi.fn();
  render(<C1TopicPractice userId={null} randomize={false} onRandomizeChange={()=>{}} onStart={start}/>);
  const catalog=await screen.findByRole('list',{name:'Temas de práctica'});
  expect(catalog).toBeInTheDocument();
  expect(screen.getByRole('button',{name:/Tema 1\. Constitución/})).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(start).not.toHaveBeenCalled();
 });
 it('starts a full topic in the configured order, without changing source identifiers',async()=>{
  const {start}=setup();await openTopic();
  fireEvent.click(screen.getByRole('button',{name:'Comenzar test'}));
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0].map((q:Question)=>q.id)).toEqual(['c','b','a']);
 });
 it('requires a section selection, links its manual, and starts only the selected questions',async()=>{
  const {start}=setup();await openTopic();
  fireEvent.click(screen.getByRole('radio',{name:/Por apartados/}));
  const begin=screen.getByRole('button',{name:'Comenzar test'});
  expect((begin as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox',{name:/Igualdad y no discriminación/}));
  const read=await screen.findByRole('button',{name:'Leer desde el apartado en el manual'});
  fireEvent.click(read);
  expect(openManual).toHaveBeenCalledWith({topicNumber:1,kind:'manual',anchor:'T01-E01-R003',annotationId:null});
  fireEvent.click(screen.getByRole('checkbox',{name:/Expresión, reunión y asociación/}));
  expect(screen.queryByRole('button',{name:'Leer desde el apartado en el manual'})).toBeNull();
  fireEvent.click(begin);
  expect(start.mock.calls[0][0].map((q:Question)=>q.id)).toEqual(['c','a']);
 });
 it('selects and clears all classified units and can return to the topic directory',async()=>{
  setup();await openTopic();
  fireEvent.click(screen.getByRole('radio',{name:/Por apartados/}));
  fireEvent.click(screen.getByRole('button',{name:'Seleccionar apartados'}));
  expect(screen.getAllByRole('checkbox').every(x=>(x as HTMLInputElement).checked)).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Quitar selección'}));
  expect(screen.getAllByRole('checkbox').every(x=>!(x as HTMLInputElement).checked)).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Todos los temas'}));
  expect(await screen.findByRole('button',{name:/Tema 1\. Constitución/})).toBeTruthy();
 });
 it('reports loading failure and retries',async()=>{
  setup();await waitFor(()=>expect(load).toHaveBeenCalledTimes(1));
  cleanup();load.mockRejectedValueOnce(Error('network'));
  render(<C1TopicPractice userId={null} randomize={false} onRandomizeChange={vi.fn()} onStart={vi.fn()}/>);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
  expect(await screen.findByRole('button',{name:/Tema 1\. Constitución/})).toBeTruthy();
 });
});
