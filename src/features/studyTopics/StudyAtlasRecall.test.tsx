import { describe,it,expect,vi } from 'vitest';
import { render,screen,fireEvent,within,cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { parseStudyAtlas } from './atlas';
import { articleMatches,buildRecallTasks,missedRecall,recallQueue } from './atlasRecall';
import StudyAtlas from './StudyAtlas';
import original from './fixtures/T01_ESKEMA_v0.6.json';
import candidate from './fixtures/T01_ESKEMA_v0.7.json';

const parsed=parseStudyAtlas(candidate,{topicId:candidate.topic_id,topicCode:candidate.topic_code});
const sheet=(id:string)=>{if(!parsed)throw Error('Invalid candidate');return parsed.sheets.find(s=>s.id===id)!};
afterEach(cleanup);
describe('KU-ESQ-003 derived practice',()=>{
 it('retains the original questions for both versions',()=>{
  for(const a of [original,candidate]){
   const atlas=parseStudyAtlas(a,{topicId:a.topic_id,topicCode:a.topic_code})!;
   for(const s of atlas.sheets)expect(buildRecallTasks(s).filter(t=>t.kind==='question').map(t=>[t.prompt,t.reference[0]])).toEqual(s.recall.map(r=>[r.question,r.answer]));
  }
 });
 it('uses the exact five principles in the existing flow',()=>{
  const tasks=buildRecallTasks(sheet('T01-ESK-003'));
  expect(tasks.find(t=>t.kind==='enumeration'&&t.reference.length===5)?.reference).toEqual(['Eficacia','Jerarquía','Descentralización','Desconcentración','Coordinación']);
  expect(tasks.some(t=>t.kind==='contrast'&&t.prompt==='Descentralización')).toBe(true);
  expect(new Set(tasks.map(t=>t.id)).size).toBe(tasks.length);
 });
 it('derives article associations in both directions from the catalog',()=>{
  const tasks=buildRecallTasks(sheet('T01-ESK-010'));
  expect(tasks.some(t=>t.exactArticle==='47'&&t.prompt.includes('Vivienda'))).toBe(true);
  expect(tasks.some(t=>t.prompt.startsWith('Artículo 47:')&&t.reference[0].includes('Vivienda'))).toBe(true);
  expect(recallQueue(tasks,'article')).toHaveLength(46);
 });
 it('excludes ambiguous article and matter mappings',()=>{
  const s={...sheet('T01-ESK-010'),blocks:[{type:'table' as const,columns:['Art.','Derecho o materia'],rows:[['14','Igualdad'],['15','Igualdad'],['16–17','Libertades'],['18','Intimidad'],['18','Domicilio'],['19','Circulación']]}]};
  expect(buildRecallTasks(s).filter(t=>t.kind==='article').map(t=>t.reference[0])).toEqual(['19','Circulación']);
 });
 it('keeps reference-only consultations in the review queue',()=>{
  expect(missedRecall(['a','b','c','d'],{a:'remembered',b:'review',c:'revealed'})).toEqual(['b','c']);
  expect(articleMatches('Art. 53.2','53.2')).toBe(true);
  expect(articleMatches('53','53.2')).toBe(false);
 });
});
describe('KU-ESQ-003 study interface',()=>{
 function show(id:string,bridge=vi.fn(),manualCurrent=true){
  if(!parsed)throw Error('Invalid candidate');
  render(<StudyAtlas atlas={parsed} status="published" manualCurrent={manualCurrent} onManual={vi.fn()} onPracticeRule={bridge} activeSheetId={id}/>);
  return bridge;
 }
 it('does not reveal a visual gap until requested',()=>{
  show('T01-ESK-003');fireEvent.click(screen.getByRole('button',{name:'Reconstruir'}));
  const buttons=screen.getAllByRole('button',{name:'Completar'});
  fireEvent.click(buttons[0]);
  const editor=screen.getByRole('textbox',{name:'Reconstruye el contenido'});
  fireEvent.change(editor,{target:{value:'Mi respuesta'}});
  expect(screen.queryByText('Tu respuesta: Mi respuesta')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Comparar con referencia'}));
  expect(screen.getByText('Tu respuesta: Mi respuesta')).toBeTruthy();
 });
 it('reconstructs a group of elements before the reference is visible',()=>{
  show('T01-ESK-003');fireEvent.click(screen.getByRole('button',{name:'Practicar de memoria'}));
  fireEvent.click(screen.getByRole('button',{name:/Enumeraciones \(/}));
  expect(screen.getAllByRole('textbox',{name:/Elemento /})).toHaveLength(5);
  expect(screen.queryByText('Eficacia',{exact:true})).toBeNull();
  fireEvent.change(screen.getByRole('textbox',{name:'Elemento 1'}),{target:{value:'Eficacia'}});
  fireEvent.click(screen.getByRole('button',{name:'Comprobar respuesta'}));
  expect(screen.getByRole('textbox',{name:'Elemento 1'})).toHaveValue('Eficacia');
  const reference=screen.getByText('Respuesta de referencia').parentElement!;
  expect(within(reference).getByText('Eficacia',{exact:true})).toBeVisible();
 });
 it('does not count a direct consultation as remembered and reuses the practice bridge',()=>{
  const bridge=show('T01-ESK-003');
  fireEvent.click(screen.getByRole('button',{name:'Practicar de memoria'}));
  for(let i=0;i<sheet('T01-ESK-003').recall.length;i++){
   fireEvent.click(screen.getByRole('button',{name:'No lo recuerdo · consultar'}));
   expect(screen.queryByRole('button',{name:'Lo recordé'})).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Continuar · solo consultada'}));
  }
  expect(screen.getByRole('button',{name:'Repetir pendientes (5)'})).toBeTruthy();
  const panel=screen.getByText('Consolidar con preguntas del banco').parentElement!;
  fireEvent.click(within(panel).getByRole('button',{name:'Art. 103.1'}));
  expect(bridge).toHaveBeenCalledWith({anchor:'T01-E03-R023',article:'103.1'});
 });
});
