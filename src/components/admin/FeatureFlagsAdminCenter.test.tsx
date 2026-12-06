import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import FeatureFlagsAdminCenter from './FeatureFlagsAdminCenter';
import type {AdminUserListItem} from '../../types';
import type {FeatureAdminSnapshot} from '../../lib/featureFlagsAdminApi';
const api=vi.hoisted(()=>({load:vi.fn(),state:vi.fn(),grant:vi.fn()}));
vi.mock('../../lib/locale',()=>({useAppLocale:()=> 'es'}));
vi.mock('../../lib/featureFlagsAdminApi',()=>({FEATURE_AUDIT_PAGE_SIZE:25,loadFeatureAdmin:api.load,setFeatureState:api.state,setFeatureGrant:api.grant}));
const users=[{userId:'student-a',email:'a@example.test',currentUsername:'Alumno A'},{userId:'student-b',email:'b@example.test',currentUsername:'Alumno B'}] as AdminUserListItem[];
let globalEnabled=false,granted:Set<string>;
function snapshot(target:string|null,page=0,key='gold_learning'):FeatureAdminSnapshot{
 const feature={feature_key:key,label:key==='memory_learning'?'MEMORIA':'GOLD-LEARNING',description:'Piloto',opposition_id:key==='memory_learning'?null:'c1',enabled:globalEnabled};
 return {actorId:'owner',targetUserId:target,flags:[feature],feature,granted:!!target&&granted.has(target),grantCount:granted.size,audit:[{audit_id:1,feature_key:'gold_learning',actor_user_id:null,subject_user_id:null,action:'feature_created',previous_enabled:null,new_enabled:false,occurred_at:'2026-12-03T00:00:00Z'}],auditCount:30,page};
}
beforeEach(()=>{
 globalEnabled=false;granted=new Set();
 api.load.mockImplementation(async (_key:string|null,target:string|null,page=0)=>snapshot(target,page,_key??'gold_learning'));
 api.state.mockImplementation(async (_a:string,_f:string,v:boolean)=>{globalEnabled=v;});
 api.grant.mockImplementation(async (_a:string,_f:string,id:string,v:boolean)=>{if(v)granted.add(id);else granted.delete(id);});
});
afterEach(()=>{cleanup();vi.resetAllMocks();});
const button=(name:string)=>screen.findByRole('button',{name});
const choose=async(id:string)=>fireEvent.change(await screen.findByRole('combobox',{name:'Usuario destinatario'}),{target:{value:id}});
describe('FF-03 administrative controls',()=>{
 it('permits multiple independent MEMORIA grants without changing GOLD restrictions',async()=>{
   render(<FeatureFlagsAdminCenter users={users} initialFeatureKey="memory_learning"/>);
   expect(await button('Activar globalmente')).toBeEnabled();
   await choose('student-a');fireEvent.click(await button('Conceder autorización'));fireEvent.click(await button('Confirmar cambio'));await button('Revocar autorización');
   await choose('student-b');expect(await button('Conceder autorización')).toBeEnabled();
   fireEvent.click(await button('Conceder autorización'));fireEvent.click(await button('Confirmar cambio'));await button('Revocar autorización');
   expect(api.grant).toHaveBeenCalledWith('owner','memory_learning','student-a',true);
   expect(api.grant).toHaveBeenCalledWith('owner','memory_learning','student-b',true);
   fireEvent.click(await button('Activar globalmente'));fireEvent.click(await button('Confirmar cambio'));await button('Desactivar globalmente');
   expect(api.state).toHaveBeenCalledWith('owner','memory_learning',true);
   fireEvent.click(await button('Revocar autorización'));fireEvent.click(await button('Confirmar cambio'));await button('Conceder autorización');
   expect(api.grant).toHaveBeenLastCalledWith('owner','memory_learning','student-b',false);
   expect(granted.has('student-a')).toBe(true);
 });
 it('starts on the selected student when opened from their record',async()=>{
   render(<FeatureFlagsAdminCenter users={users} initialUserId="student-a"/>);
   await button('Conceder autorización');
   expect(api.load).toHaveBeenLastCalledWith(null,'student-a',0);
 });
 it('requires exactly one grant before global activation and prevents a second grant',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);
   expect(await button('Activar globalmente')).toBeDisabled();
   await choose('student-a');fireEvent.click(await button('Conceder autorización'));fireEvent.click(await button('Confirmar cambio'));
   await button('Revocar autorización');
   expect(await button('Activar globalmente')).toBeEnabled();
   await choose('student-b');expect(await button('Conceder autorización')).toBeDisabled();
   expect(api.grant).toHaveBeenCalledTimes(1);
 });
 it('loads live state and audit without writing anything',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);
   await screen.findByText('Deshabilitada');expect(screen.getByText('Funcionalidad registrada')).toBeInTheDocument();
   expect(api.grant).not.toHaveBeenCalled();expect(api.state).not.toHaveBeenCalled();
 });
 it('requires explicit confirmation and refreshes the exact selected user',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);await choose('student-a');
   fireEvent.click(await button('Conceder autorización'));expect(api.grant).not.toHaveBeenCalled();
   fireEvent.click(await button('Confirmar cambio'));await button('Revocar autorización');
   expect(api.grant).toHaveBeenCalledWith('owner','gold_learning','student-a',true);
   fireEvent.click(await button('Revocar autorización'));fireEvent.click(await button('Confirmar cambio'));
   await button('Conceder autorización');expect(api.grant).toHaveBeenLastCalledWith('owner','gold_learning','student-a',false);
 });
 it('supports explicit self-enrollment and cancelling global change',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);await choose('self');
   fireEvent.click(await button('Conceder autorización'));fireEvent.click(await button('Confirmar cambio'));await button('Revocar autorización');
   expect(api.grant).toHaveBeenCalledWith('owner','gold_learning','owner',true);
   fireEvent.click(await button('Activar globalmente'));fireEvent.click(await button('Cancelar cambio'));expect(api.state).not.toHaveBeenCalled();
   fireEvent.click(await button('Activar globalmente'));fireEvent.click(await button('Confirmar cambio'));await button('Desactivar globalmente');
   expect(api.state).toHaveBeenCalledWith('owner','gold_learning',true);
 });
 it('discards a pending action when the user changes',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);await choose('student-a');fireEvent.click(await button('Conceder autorización'));
   await choose('student-b');await button('Conceder autorización');expect(screen.queryByRole('button',{name:'Confirmar cambio'})).toBeNull();
   expect(api.grant).not.toHaveBeenCalled();
 });
 it('invalidates a selected user removed by search or pagination',async()=>{
   const v=render(<FeatureFlagsAdminCenter users={users}/>);await choose('student-a');fireEvent.click(await button('Conceder autorización'));
   v.rerender(<FeatureFlagsAdminCenter users={[users[1]]}/>);await screen.findByText('Deshabilitada');
   expect(screen.queryByRole('button',{name:'Confirmar cambio'})).toBeNull();expect(screen.queryByRole('button',{name:'Conceder autorización'})).toBeNull();
   expect(api.grant).not.toHaveBeenCalled();
 });
 it('does not expose mutation controls after denied read',async()=>{
   api.load.mockRejectedValue(Error('denied'));render(<FeatureFlagsAdminCenter users={users}/>);
   await screen.findByRole('alert');expect(screen.queryByRole('button',{name:'Activar globalmente'})).toBeNull();
 });
 it('reads next audit page and does not mutate permissions',async()=>{
   render(<FeatureFlagsAdminCenter users={users}/>);fireEvent.click(await button('Siguiente'));
   await waitFor(()=>expect(api.load).toHaveBeenLastCalledWith(null,null,1));
   expect(api.state).not.toHaveBeenCalled();
 });
});
