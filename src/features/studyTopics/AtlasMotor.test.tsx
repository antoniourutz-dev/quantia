import { render,screen,fireEvent,within,cleanup } from '@testing-library/react';
import { describe,it,expect,vi,afterEach } from 'vitest';
import StudyAtlas from './StudyAtlas';
import { parseStudyAtlas } from './atlas';
import { validMotorPresentation } from './atlasMotor';
import { buildRecallTasks } from './atlasRecall';
import fixture from './fixtures/T09_ESKEMA_MOTOR_v0.2.json';
import legacy from './fixtures/T01_ESKEMA_v0.6.json';
const expected={topicId:fixture.topic_id,topicCode:fixture.topic_code};
const atlas=parseStudyAtlas(fixture,expected)!;
afterEach(cleanup);
describe('ESKEMA Motor 2 T09 pilot',()=>{
 it('accepts real T09 with new metadata and legacy T01',()=>{
  expect(atlas).not.toBeNull();expect(atlas.sheets).toHaveLength(20);
  expect(new Set(atlas.sheets.flatMap(s=>s.rules.map(r=>r.anchor))).size).toBe(29);
  expect(parseStudyAtlas(legacy,{topicId:legacy.topic_id,topicCode:legacy.topic_code})).not.toBeNull();
 });
 it('rejects invalid totals, dates and mismatched clocks',()=>{
  expect(validMotorPresentation({visuals:[{type:'comparison',heading:'x',note:'x',unit:'weeks',segments:[{label:'x',tone:'first'}],rows:[{label:'x',values:[6],total:7}]}]})).toBe(false);
  expect(validMotorPresentation({normative:{notice:'x',recall_policy:'contextual',regimes:[{label:'x',detail:'x',effective_from:'2026-02-31'}]}})).toBe(false);
  expect(validMotorPresentation({visuals:[{type:'clocks',heading:'x',note:'x',columns:['Leve'],clocks:[{label:'x',start:'x',durations:['1 año','2 años'],condition:'x'}]}]})).toBe(false);
  const bad=structuredClone(fixture);Object.assign(bad.sheets[8],{motor:{visuals:[{type:'unknown'}]}});expect(parseStudyAtlas(bad,expected)).toBeNull();
 });
 it('shows proportional durations with textual equivalent and hides them in reconstruction',()=>{
  render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T09-ESK-009"/>);
  const chart=screen.getByRole('region',{name:'Semanas de nacimiento y adopción · comparación por redacción'});
  for(const n of [19,20,32,34])expect(within(chart).getByText(n+' semanas',{exact:true})).toBeVisible();
  expect(within(chart).getByText(/Obligatorias inmediatas: 6 semanas · Hasta 12 meses: 22 semanas · Hasta 8 años: 6 semanas/)).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Reconstruir'}));
  expect(screen.queryByRole('region',{name:'Semanas de nacimiento y adopción · comparación por redacción'})).toBeNull();
  expect(screen.getByLabelText('Contexto normativo')).toBeVisible();
 });
 it('preserves legal caveat during recall and dates a formerly dependent prompt',()=>{
  render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T09-ESK-009"/>);
  fireEvent.click(screen.getByRole('button',{name:'Practicar de memoria'}));
  expect(screen.getByLabelText('Contexto normativo')).toHaveTextContent('NV09-01');
  expect(screen.getByLabelText('Contexto normativo')).not.toHaveTextContent('20/34 semanas');
  expect(screen.queryByText('Respuesta de referencia')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'He respondido mentalmente'}));
  fireEvent.click(screen.getByRole('button',{name:'Lo recordé'}));
  expect(screen.getByText('Según redacción desde 26-11-2026 recogida en el manual, ¿cómo se distribuyen las semanas en monoparentalidad?')).toBeVisible();
 });
 it('prevents documentary-only reconstruction and recall',()=>{
  const sample=structuredClone(atlas);sample.sheets[8].motor!.normative!.recall_policy='study-only';
  render(<StudyAtlas atlas={sample} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T09-ESK-009"/>);
  expect(screen.getByRole('button',{name:'Reconstruir'})).toBeDisabled();
  expect(screen.getByRole('button',{name:'Practicar de memoria'})).toBeDisabled();
  expect(screen.getByText('Solo lectura documental.')).toBeVisible();
 });
 it('does not derive decontextualized recall items from dated or documentary material',()=>{
  const dated=atlas.sheets[8];
  expect(buildRecallTasks(dated)).toHaveLength(dated.recall.length);
  expect(buildRecallTasks(dated).every(t=>t.kind==='question')).toBe(true);
  const documentary=structuredClone(dated);documentary.motor!.normative!.recall_policy='study-only';
  expect(buildRecallTasks(documentary)).toEqual([]);
 });
 it('displays independent starting events rather than a single sequential clock',()=>{
  render(<StudyAtlas atlas={atlas} status="draft" manualCurrent onManual={vi.fn()} activeSheetId="T09-ESK-017"/>);
  const clocks=screen.getByRole('region',{name:'Tres relojes jurídicos independientes'});
  expect(within(clocks).getByText(/Comisión o cese si continuada/)).toBeVisible();
  expect(within(clocks).getByText(/Firmeza de la resolución/)).toBeVisible();
  expect(within(clocks).getByText(/Cumplimiento de la sanción/)).toBeVisible();
  expect(within(clocks).getByText('6 meses',{exact:true})).toBeVisible();
  expect(within(clocks).getAllByText('1 año',{exact:true})).toHaveLength(2);
 });
});
