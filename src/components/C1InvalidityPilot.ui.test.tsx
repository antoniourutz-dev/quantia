import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach} from 'vitest';
import C1InvalidityPilot from './C1InvalidityPilot';
import {invalidityFocuses} from '../lib/c1InvalidityPilot';
afterEach(cleanup);
describe('C1 invalidity pilot interaction',()=>{
 it('keeps the correction hidden until recall and the case feedback hidden until submission',()=>{
   const focus=invalidityFocuses[0];
   render(<C1InvalidityPilot focus={focus} disabled={false}/>);
   expect(screen.queryByText(focus.criteria[0])).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Probar refuerzo (~3 min)'}));
   expect(screen.queryByText(focus.criteria[0])).toBeNull();
   fireEvent.change(screen.getByRole('textbox'),{target:{value:'Una respuesta propia'}});
   fireEvent.click(screen.getByRole('button',{name:'Comprobar mi respuesta'}));
   expect(screen.getByText(focus.criteria[0])).toBeTruthy();
   fireEvent.click(screen.getByLabelText('Parcial'));
   fireEvent.click(screen.getByRole('button',{name:'Aplicar a otro caso'}));
   expect(screen.queryByText(focus.application.feedback)).toBeNull();
   fireEvent.click(screen.getByLabelText(focus.application.options[focus.application.correct]));
   fireEvent.click(screen.getByRole('button',{name:'Comprobar caso'}));
   expect(screen.getByText(focus.application.feedback)).toBeTruthy();
   expect(screen.getByText(/No acredita dominio ni retención diferida/)).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Cerrar refuerzo'}));
   expect(screen.queryByText(focus.criteria[0])).toBeNull();
 });
 it('labels voluntary practice without asserting a previous error',()=>{
   render(<C1InvalidityPilot focus={invalidityFocuses[0]} disabled={false} entry="manual"/>);
   expect(screen.getByText(/Práctica de prueba elegida por ti/)).toBeTruthy();
   expect(screen.queryByText(/Una pregunta relacionada quedó fallada/)).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Probar refuerzo (~3 min)'}));
   expect(screen.getByRole('textbox')).toBeTruthy();
 });
 it('does not open a disabled intervention',()=>{
   render(<C1InvalidityPilot focus={invalidityFocuses[0]} disabled/>);
   expect((screen.getByRole('button',{name:'Probar refuerzo (~3 min)'}) as HTMLButtonElement).disabled).toBe(true);
 });
});
