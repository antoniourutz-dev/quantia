import { cleanup,render,screen,fireEvent,within } from '@testing-library/react';
import { describe,it,expect,afterEach } from 'vitest';
import AtlasSpatial from './AtlasSpatial';
import { validSpatialVisual } from './atlasSpatial';
import fixture from './fixtures/T12_SPATIAL_EV11.json';

afterEach(cleanup);
function show(){
 if(!validSpatialVisual(fixture))throw Error('Invalid real T12 scene');
 render(<AtlasSpatial visual={fixture}/>);
}
describe('EV-11 spatial scene',()=>{
 it('validates controlled artwork, anchors and coordinates',()=>{
  expect(validSpatialVisual(fixture)).toBe(true);
  expect(validSpatialVisual({...fixture,scene:'<svg onload=alert(1)>'})).toBe(false);
  expect(validSpatialVisual({...fixture,points:[{...fixture.points[0],x:101},fixture.points[1]]})).toBe(false);
  expect(validSpatialVisual({...fixture,points:[fixture.points[0],fixture.points[0]]})).toBe(false);
 });
 it('explores the real diagram and separates legal obligation from technical guidance',()=>{
  show();fireEvent.click(screen.getByRole('button',{name:'Punto 2: Teclado'}));
  expect(screen.getByRole('heading',{name:'Teclado'})).toBeVisible();
  expect(screen.getByText('Obligación normativa · Anexo 1.c')).toBeVisible();
  expect(screen.getByText('Orientación técnica (no mínimo legal)')).toBeVisible();
 });
 it('hides references during reconstruction until explicit reveal',()=>{
  show();fireEvent.click(screen.getByRole('button',{name:'Reconstruir dibujo'}));
  expect(screen.queryByText(fixture.points[0].rule)).toBeNull();
  fireEvent.change(screen.getByRole('textbox',{name:'Tu explicación'}),{target:{value:'Imagen estable'}});
  fireEvent.click(screen.getByRole('button',{name:'Ver referencia'}));
  expect(screen.getByText('Anexo 1.b',{exact:true})).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Lo reconstruí'}));
  expect(screen.getByText('Valorados: 1/7. No es una calificación oficial.')).toBeVisible();
 });
 it('requires a selection, provides feedback and does not expose answer before checking',()=>{
  show();fireEvent.click(screen.getByRole('button',{name:'Inspeccionar'}));
  expect(screen.queryByText(fixture.points[0].caseFeedback)).toBeNull();
  expect(screen.getByRole('button',{name:'Comprobar elemento'})).toBeDisabled();
  const list=screen.getByLabelText('Lista accesible de elementos');
  fireEvent.click(within(list).getByRole('button',{name:'1 Punto 1'}));
  fireEvent.click(screen.getByRole('button',{name:'Comprobar elemento'}));
  expect(screen.getByRole('status')).toHaveTextContent('Localización correcta');
  expect(screen.getByText(fixture.points[0].caseFeedback)).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Siguiente situación'}));
  expect(screen.getByText(fixture.points[1].casePrompt)).toBeVisible();
  expect(screen.getByText('Aciertos por situación: 1/1. Sin persistencia.')).toBeVisible();
 });
});
