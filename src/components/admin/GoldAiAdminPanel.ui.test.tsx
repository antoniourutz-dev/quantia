// @vitest-environment jsdom
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('../../lib/quantia/cloudHelpers',()=>({getFreshSessionForFunctionInvoke:async()=>({user:{id:'owner'},access_token:'test-token'})}));
vi.mock('../../lib/supabaseClient',()=>({getSafeSupabaseSession:async()=>({user:{id:'owner'}})}));
vi.mock('../../lib/supabaseConfig',()=>({supabaseUrl:'https://test.invalid',supabaseAnonKey:'test-key'}));
import GoldAiAdminPanel from './GoldAiAdminPanel';

const snapshot=(tested:boolean,enabled=false)=>({
 status:'ok',configured:true,model:'test-model',engineEnabled:enabled,budget:4000000,spent:0,grantCount:1,
 candidates:['1','2','3'].map(id=>({id,context:{statement:'Synthetic question '+id,options:{a:'A',b:'B',c:'C',d:'D'},
 correct:'a',selected:'b',explanation:'Synthetic audited answer.',lawReference:'Synthetic reference',
 sourceLabel:'Synthetic manual',excerpt:'Synthetic source.'},approved:enabled,transferId:'2',retentionId:'3',
 state:tested?'completed':'not_tested',lesson:tested?{explanation:'Synthetic generated explanation.',contrast:'',
 remember:'Synthetic cue',selfCheck:'Explain it',source:{quote:'Synthetic source.',lawReference:'Synthetic reference'}}:null,
 attempts:tested?1:0,charged:tested?1000:null}))
});
describe('GOLD AI owner approval panel',()=>{
 const fetchMock=vi.fn();
 const actions=()=>fetchMock.mock.calls.map(c=>JSON.parse(c[1].body));
 beforeEach(()=>{fetchMock.mockReset();vi.stubGlobal('fetch',fetchMock);});
 afterEach(()=>{cleanup();vi.unstubAllGlobals();});
 it('loads status without inference and requires an explicit sample click',async()=>{
   fetchMock.mockImplementation(async()=>({ok:true,json:async()=>snapshot(false)}));
   const user=userEvent.setup();render(<GoldAiAdminPanel actorId="owner"/>);
   await screen.findByText('Pregunta 1 · Sin probar');
   expect(actions()).toEqual([{action:'status'}]);
   expect(screen.getByRole('button',{name:'Aprobar fuentes y habilitar tutor'})).toBeDisabled();
   await user.click(screen.getByText('Pregunta 1 · Sin probar'));
   await user.click(screen.getAllByRole('button',{name:'Generar ejemplo real (consume API)'})[0]);
   await waitFor(()=>expect(actions()).toEqual([{action:'status'},{action:'validate',questionId:'1'}]));
 });
 it('requires review confirmation even after three completed examples',async()=>{
   fetchMock.mockImplementation(async (_url:string,options:RequestInit)=>({ok:true,json:async()=>snapshot(true,JSON.parse(String(options.body)).action==='activate')}));
   const user=userEvent.setup();render(<GoldAiAdminPanel actorId="owner"/>);
   const button=await screen.findByRole('button',{name:'Aprobar fuentes y habilitar tutor'});
   expect(button).toBeDisabled();
   await user.click(screen.getByRole('checkbox',{name:/He revisado las fuentes/}));
   expect(button).toBeEnabled();
   await user.click(button);
   await screen.findByRole('button',{name:'Detener motor GOLD AI'});
   expect(actions()).toEqual([{action:'status'},{action:'activate',confirmReviewed:true}]);
 });
});
