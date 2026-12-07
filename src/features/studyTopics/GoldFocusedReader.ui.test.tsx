// @vitest-environment jsdom
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import GoldFocusedReader from './GoldFocusedReader';
const m=vi.hoisted(()=>({body:vi.fn()}));
vi.mock('./studyTopicsApi',()=>({getStudyVersionBody:m.body}));
const target={topicNumber:1,versionId:'manual-v1',anchor:'T01-E01-R005'};
const heading=(label:string,anchor:string)=>'### '+label+' <a id="'+anchor+'"></a>';
beforeEach(()=>m.body.mockReset());
afterEach(cleanup);
describe('Dedicated GOLD reading',()=>{
 it('shows only the assigned content, keeps references readable, and verifies the rendered target before continuing',async()=>{
  m.body.mockResolvedValue([heading('1.4 Anterior','T01-E01-R004'),'Contenido anterior',heading('1.5 Objetivo',target.anchor),'Contenido asignado','Consulta [otro apartado](#T01-E01-R004).',heading('1.6 Posterior','T01-E01-R006'),'Contenido posterior'].join('\n\n'));
  const check=vi.fn();
  render(<GoldFocusedReader target={target} onReturn={vi.fn()} renderContinuation={context=><button onClick={()=>check(context.hasRenderedTarget?.())}>Comprobar aprendizaje</button>}/>);
  await screen.findByText('Contenido asignado');
  expect(screen.queryByText('Contenido anterior')).toBeNull();expect(screen.queryByText('Contenido posterior')).toBeNull();
  expect(screen.queryByRole('link',{name:'otro apartado'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Comprobar aprendizaje'}));expect(check).toHaveBeenCalledWith(true);
  expect(m.body).toHaveBeenCalledWith('manual-v1');
 });
 it('fails closed without offering a reading confirmation if the exact target is absent',async()=>{
  m.body.mockResolvedValue('### Otro apartado\nContenido no asignado');
  render(<GoldFocusedReader target={target} onReturn={vi.fn()} renderContinuation={()=> <button>Comprobar aprendizaje</button>}/>);
  await screen.findByRole('alert');
  expect(screen.queryByText('Contenido no asignado')).toBeNull();
  expect(screen.queryByRole('button',{name:'Comprobar aprendizaje'})).toBeNull();
 });
});
