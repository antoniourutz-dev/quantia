import { render,screen,fireEvent,within } from '@testing-library/react';
import { describe,it,expect,vi } from 'vitest';
import StudyAtlas from './StudyAtlas';
import { parseStudyAtlas } from './atlas';
import fixture from './fixtures/T01_ESKEMA_v0.6.json';
const expected={topicId:fixture.topic_id,topicCode:fixture.topic_code};
const atlas=parseStudyAtlas(fixture,expected)!;
describe('GOLD T01',()=>{
 it('validates the actual payload and all 27 canonical anchors',()=>{
  expect(atlas).not.toBeNull();
  const actual=new Set(atlas.sheets.flatMap(s=>s.rules.map(r=>r.anchor)));
  const anchors=Array.from({length:27},(_,i)=>{const n=i+1;return 'T01-E'+(n<=16?'01':n<=21?'02':'03')+'-R'+String(n).padStart(3,'0')});
  expect([...actual].sort()).toEqual(anchors.sort());
 });
 it('rejects dangling master links',()=>{const bad=structuredClone(fixture);bad.master_map.branches[0].sheet_ids=['T01-ESK-999'];expect(parseStudyAtlas(bad,expected)).toBeNull()});
 it('opens a sheet from the master map',()=>{const onSelectSheet=vi.fn();render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} onSelectSheet={onSelectSheet}/>);fireEvent.click(screen.getByRole('button',{name:/Garantías constitucionales: localiza/}));expect(onSelectSheet).toHaveBeenCalledWith('T01-ESK-001')});
 it('hides the solution, captures recall and repeats only missed prompts',()=>{
  render(<StudyAtlas atlas={atlas} activeSheetId="T01-ESK-004" status="draft" manualCurrent onManual={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Practicar de memoria'}));
  expect(screen.queryByText('Respuesta de referencia')).toBeNull();
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'72 horas'}});
  fireEvent.click(screen.getByRole('button',{name:'Comprobar respuesta'}));
  expect(screen.getByText('Respuesta de referencia')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Necesito repasar'}));
  for(let i=0;i<2;i++){fireEvent.click(screen.getByRole('button',{name:'He respondido mentalmente'}));fireEvent.click(screen.getByRole('button',{name:'Comprobar respuesta'}));fireEvent.click(screen.getByRole('button',{name:'Lo recordé'}))}
  expect(screen.getByText('Ronda terminada')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Repetir pendientes (1)'}));
  expect(screen.getByText(fixture.sheets[3].recall[0].question)).toBeVisible();
  expect(screen.queryByText('Respuesta de referencia')).toBeNull();
 });
 it('filters constitutional functions by actor',()=>{
  render(<StudyAtlas atlas={atlas} activeSheetId="T01-ESK-006" status="draft" manualCurrent onManual={vi.fn()}/>);
  const filter=screen.getByLabelText('Filtrar sujetos');
  fireEvent.click(within(filter).getByRole('button',{name:'Tribunales',exact:true}));
  expect(screen.getByText('Control jurisdiccional',{exact:true})).toBeVisible();
  expect(screen.queryByText('Supervisa',{exact:true})).toBeNull();
 });
});
