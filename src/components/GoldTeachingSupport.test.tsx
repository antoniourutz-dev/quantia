import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import GoldTeachingSupport from './GoldTeachingSupport';
const m=vi.hoisted(()=>({load:vi.fn()}));
vi.mock('../lib/goldTeachingApi',()=>({loadGoldTeachingSupport:m.load}));
const p={userId:'u',journeyId:'j',phase:'reading' as const,round:2,disabled:false,compact:true};
beforeEach(()=>m.load.mockResolvedValue({diagnosis:{label:'Precisar un plazo'},strategy:'Recupera la regla de memoria.',basis:'recorded_error',focus:false,explanation:'Explicación original',reference:'Referencia'}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
describe('GOLD teaching aid UI',()=>{
 it('does not read extra data or occupy an expanded panel by default',()=>{
  render(<GoldTeachingSupport {...p}/>);expect(screen.getByRole('button',{name:'Refuerzo alternativo'})).toHaveAttribute('aria-expanded','false');expect(m.load).not.toHaveBeenCalled();expect(screen.queryByText('Explicación original')).toBeNull();
 });
 it('loads the authorized optional aid, labels complementary evidence and collapses again',async()=>{
  render(<GoldTeachingSupport {...p}/>);const button=screen.getByRole('button',{name:'Refuerzo alternativo'});fireEvent.click(button);
  await screen.findByText('Precisar un plazo');expect(m.load).toHaveBeenCalledWith('u','j','reading');expect(screen.getByText(/De otro conocimiento del apartado/)).toBeInTheDocument();expect(screen.getByText(/causa del error todavía no está demostrada/)).toBeInTheDocument();expect(screen.getByText('Consultar explicación existente')).toBeInTheDocument();
  fireEvent.click(button);expect(screen.queryByText('Precisar un plazo')).toBeNull();
 });
 it('does not allow opening before the journey is validated',()=>{
  render(<GoldTeachingSupport {...p} disabled/>);fireEvent.click(screen.getByRole('button',{name:'Refuerzo alternativo'}));expect(m.load).not.toHaveBeenCalled();
 });
 it('keeps the aid optional when loading fails',async()=>{
  m.load.mockRejectedValue(Error('offline'));render(<GoldTeachingSupport {...p}/>);fireEvent.click(screen.getByRole('button',{name:'Refuerzo alternativo'}));await screen.findByRole('alert');expect(screen.getByRole('button',{name:'Reintentar apoyo'})).toBeInTheDocument();
 });
});
