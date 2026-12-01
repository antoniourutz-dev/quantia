import { describe,it,expect,vi,afterEach } from 'vitest';
import { render,screen,fireEvent,within,cleanup } from '@testing-library/react';
import { parseStudyAtlas } from './atlas';
import StudyAtlas from './StudyAtlas';
import { DeadlineCalendar } from './AtlasSimulations';
import t30 from '../../../content/ope-eskema/T30_ESKEMA_v0.1.json';
import t32 from '../../../content/ope-eskema/T32_ESKEMA_v0.1.json';

afterEach(cleanup);
const load=(a:typeof t30|typeof t32)=>{const parsed=parseStudyAtlas(a,{topicId:a.topic_id,topicCode:a.topic_code});if(!parsed)throw Error('Invalid atlas');return parsed};
describe('KU-ESQ-004 simulator visibility',()=>{
 it('starts the silence sheet in the actual decision route, without needing another click',()=>{
  render(<StudyAtlas atlas={load(t30)} status="published" manualCurrent onManual={vi.fn()} activeSheetId="T30-ESK-001"/>);
  expect(screen.getByRole('button',{name:'Simular decisión'}).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Sí; no concurre excepción al deber de resolver'}));
  fireEvent.click(screen.getByRole('button',{name:'De oficio'}));
  fireEvent.click(screen.getByRole('button',{name:'Sancionador o intervención de efectos desfavorables o de gravamen'}));
  expect(screen.getByText('Caducidad y archivo',{selector:'strong'})).toBeTruthy();
 });
 it('places the calendar before other explanatory blocks',()=>{
  const {container}=render(<StudyAtlas atlas={load(t32)} status="published" manualCurrent onManual={vi.fn()} activeSheetId="T32-ESK-001"/>);
  expect(container.querySelector('.esk-sheet-content>.esk-block')?.querySelector('[aria-label="Calendario jurídico didáctico"]')).toBeTruthy();
 });
 it('allows selecting the holiday directly from a month grid and recalculates the date',()=>{
  render(<DeadlineCalendar/>);
  const calendar=screen.getByRole('region',{name:'Calendario jurídico didáctico'});
  const date=within(calendar).getByRole('button',{name:'08/02/2027'});
  fireEvent.click(date);
  expect(within(calendar).getByRole('button',{name:'08/02/2027 · Festivo añadido'}).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(within(calendar).getByRole('button',{name:'Comprobar cómputo'}));
  expect(within(calendar).getByRole('button',{name:/16\/02\/2027 · Vencimiento/})).toBeTruthy();
  fireEvent.click(within(calendar).getByRole('button',{name:'Mes siguiente'}));
  expect(within(calendar).getByText('marzo de 2027')).toBeTruthy();
 });
 it('offers direct entry points without modifying the legal payload',()=>{
  const navigate=vi.fn();
  render(<StudyAtlas atlas={load(t32)} status="published" manualCurrent onManual={vi.fn()} inlineMaster onSelectSheet={navigate}/>);
  const lab=screen.getByRole('region',{name:'Simuladores jurídicos'});
  fireEvent.click(within(lab).getByRole('button',{name:/Abrir calendario de plazos/}));
  expect(navigate).toHaveBeenCalledWith('T32-ESK-001');
 });
});
