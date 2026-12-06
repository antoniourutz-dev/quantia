import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import AdminContentCenter,{contentTopicGroups} from './AdminContentCenter';
import type {StudyTopicSummary} from '../../features/studyTopics/types';
vi.mock('../../lib/locale',()=>({useAppLocale:()=> 'es'}));
vi.mock('../../features/studyTopics/studyTopicsApi',()=>({listStudyTopics:vi.fn(async()=>[]),getStudyVersionBody:vi.fn(async()=> '')}));
vi.mock('../../lib/practicalCases',()=>({getPracticalCases:vi.fn(async()=>[])}));
const props={curriculumOptions:[{id:'gv-adm-c1-2026',label:'Administrativo C1'}],curriculum:'gv-adm-c1-2026',onCurriculumChange:vi.fn(),canManageCatalogs:true,canManageQuestions:true,onClose:vi.fn(),onOpenAudio:vi.fn(),onOpenQuestions:vi.fn(),onOpenCatalogs:vi.fn()};
afterEach(cleanup);
describe('content center',()=>{
 it('exposes actual tools according to permissions',()=>{
  render(<AdminContentCenter {...props} canManageQuestions={false}/>);
  expect(screen.queryByRole('button',{name:/Banco de preguntas/})).toBeNull();
  expect(screen.queryByRole('button',{name:/Casos prácticos/})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Kuantia Audio/}));expect(props.onOpenAudio).toHaveBeenCalled();
 });
 it('does not expose catalogs to question-only administrators',()=>{
  render(<AdminContentCenter {...props} canManageCatalogs={false}/>);
  expect(screen.queryByRole('button',{name:/Kuantia Audio/})).toBeNull();
  expect(screen.getByRole('button',{name:/Banco de preguntas/})).toBeInTheDocument();
 });
 it('groups manuals and complementary material without mixing them',()=>{
  const v={id:'v',version:'1.0',versionDate:null,status:'published' as const,wordCount:100,normativeNote:null,sourcesNote:null};
  const topics:StudyTopicSummary[]=[{id:'t',code:'T04',topicNumber:4,title:'Organización política de Euskadi',status:'published',documents:[{id:'m',kind:'manual',title:'Manual de instituciones',sortOrder:1,current:v},{id:'r',kind:'repaso',title:'Repaso',sortOrder:2,current:v}]}];
  expect(contentTopicGroups(topics,props.curriculum,'manuals','tema 04','published')[0].docs.map(d=>d.id)).toEqual(['m']);
  expect(contentTopicGroups(topics,props.curriculum,'materials','instituciones','')[0].docs.map(d=>d.id)).toEqual(['r']);
  expect(contentTopicGroups(topics,props.curriculum,'manuals','','draft')).toHaveLength(0);
 });
});
