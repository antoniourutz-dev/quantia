import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import AdminStudents from './AdminStudents';
const api=vi.hoisted(()=>({list:vi.fn(),detail:vi.fn()}));
vi.mock('../../lib/locale',()=>({useAppLocale:()=> 'es'}));
vi.mock('../../hooks/useDialogA11y',()=>({useDialogA11y:()=>{}}));
vi.mock('./LearningRecord',()=>({default:()=>null}));
vi.mock('./StudentProgress',()=>({default:()=>null}));
vi.mock('./StudentOppositions',()=>({default:()=>null}));
vi.mock('./FeatureFlagsAdminCenter',()=>({default:({initialUserId}:{initialUserId?:string})=><div>Panel seguro GOLD {initialUserId}</div>}));
vi.mock('../../lib/quantia/adminApi',()=>({
 adminListUsers:api.list,adminGetUserDetail:api.detail,
 adminCreateRestrictedQuestionBankViewer:vi.fn(),adminCreateUser:vi.fn(),adminDeleteUser:vi.fn(),adminResetUserData:vi.fn(),adminSetUserActive:vi.fn(),adminSetUserPassword:vi.fn(),adminUpdateUserName:vi.fn()
}));
const learner={userId:'student-a',currentUsername:'Alumno A',email:'a@example.test',createdAt:null,lastSignInAt:null,activeCurriculum:null};
beforeEach(()=>{api.list.mockResolvedValue({items:[learner],total:1,page:1,perPage:50});api.detail.mockResolvedValue(learner);});
afterEach(()=>{cleanup();vi.resetAllMocks();});
describe('Administration pilot navigation',()=>{
 it('makes GOLD accessible directly from the owner dashboard',async()=>{
  render(<AdminStudents isOwner onClose={vi.fn()}/>);
  await screen.findByText('Alumno A');fireEvent.click(screen.getByRole('button',{name:/GOLD-LEARNING/}));
  expect(await screen.findByText(/Panel seguro GOLD/)).toBeInTheDocument();
 });
 it('explains delegated permissions without mounting owner controls',async()=>{
  render(<AdminStudents onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:/GOLD-LEARNING/}));
  expect(await screen.findByText('Acceso reservado al administrador propietario')).toBeInTheDocument();
  expect(screen.queryByText(/Panel seguro GOLD/)).toBeNull();
 });
 it('recovers from a network failure without presenting a false empty roster',async()=>{
  api.list.mockRejectedValueOnce(Error('Failed to fetch'));
  render(<AdminStudents isOwner onClose={vi.fn()}/>);
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido conectar');
  expect(screen.queryByText('Sin resultados.')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Reintentar carga'}));
  await screen.findByText('Alumno A');expect(screen.queryByRole('alert')).toBeNull();
 });
 it('opens the permission panel with the learner selected from their record',async()=>{
  render(<AdminStudents isOwner onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole('button',{name:/Alumno A/}));
  fireEvent.click(await screen.findByRole('button',{name:'Gestionar permiso GOLD-LEARNING'}));
  expect(await screen.findByText('Panel seguro GOLD student-a')).toBeInTheDocument();
 });
});