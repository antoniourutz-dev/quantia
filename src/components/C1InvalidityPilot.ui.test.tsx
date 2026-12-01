import {describe,it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import C1InvalidityPilot from './C1InvalidityPilot';
import {invalidityFocuses} from '../lib/c1InvalidityPilot';
import {guidedInvalidity} from '../lib/c1InvalidityGuided';
afterEach(cleanup);
describe('C1 pilot 002',()=>{
 it('has a complete four-option route for every existing focus',()=>{
   expect(Object.keys(guidedInvalidity)).toHaveLength(5);
   for(const focus of invalidityFocuses){
     const data=guidedInvalidity[focus.questionId];
     expect(data.keys.length).toBeGreaterThan(0);
     expect(data.items.map(x=>x.stage)).toEqual(['Reconocer','Distinguir','Completar','Aplicar']);
     for(const q of data.items){expect(q.options).toHaveLength(4);expect(new Set(q.options).size).toBe(4);expect(q.options[q.correct]).toBeTruthy();expect(q.feedback).toBeTruthy();}
   }
 });
 it('teaches before asking and completes without writing',()=>{
   const focus=invalidityFocuses[2];const data=guidedInvalidity[focus.questionId];
   render(<C1InvalidityPilot focus={focus} disabled={false} entry="manual"/>);
   expect(screen.queryByRole('textbox')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:/Aprender paso a paso/}));
   expect(screen.getByText('Qué debes recordar')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Lo entiendo. Practicar'}));
   data.items.forEach((q,i)=>{
     expect(screen.getByText(q.prompt)).toBeTruthy();
     expect(screen.queryByText(q.feedback)).toBeNull();
     expect((screen.getByRole('button',{name:'Comprobar respuesta'}) as HTMLButtonElement).disabled).toBe(true);
     const radios=screen.getAllByRole('radio');expect(radios).toHaveLength(4);
     fireEvent.click(radios[i===0?(q.correct+1)%4:q.correct]);
     fireEvent.click(screen.getByRole('button',{name:'Comprobar respuesta'}));
     expect(screen.getByText(q.feedback)).toBeTruthy();
     if(i===0)expect(screen.getByText('Repasar las claves antes de continuar')).toBeTruthy();
     expect(radios[0].closest('fieldset')?.hasAttribute('disabled')).toBe(true);
     fireEvent.click(screen.getByRole('button',{name:i===3?'Ver resultado':'Siguiente pregunta'}));
   });
   expect(screen.getByText('3/4')).toBeTruthy();
   expect(screen.getByText(/No acredita dominio ni retención diferida/)).toBeTruthy();
 });
 it('starts direct practice without showing the lesson or the answer',()=>{
   const focus=invalidityFocuses[0];render(<C1InvalidityPilot focus={focus} disabled={false}/>);
   fireEvent.click(screen.getByRole('button',{name:/Ya lo he estudiado/}));
   expect(screen.queryByText('Qué debes recordar')).toBeNull();
   expect(screen.queryByText(guidedInvalidity[focus.questionId].items[0].feedback)).toBeNull();
   expect(screen.getAllByRole('radio')).toHaveLength(4);
   fireEvent.click(screen.getByRole('button',{name:'Salir del refuerzo'}));
   expect(screen.getByRole('button',{name:/Aprender paso a paso/})).toBeTruthy();
 });
 it('keeps free recall available only by explicit selection',()=>{
   const focus=invalidityFocuses[0];render(<C1InvalidityPilot focus={focus} disabled={false}/>);
   expect(screen.queryByRole('textbox')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Recuerdo libre (opcional, avanzado)'}));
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
 });
 it('does not open a disabled intervention',()=>{
   render(<C1InvalidityPilot focus={invalidityFocuses[0]} disabled/>);
   for(const name of [/Aprender paso a paso/,/Ya lo he estudiado/,/Recuerdo libre/])expect((screen.getByRole('button',{name}) as HTMLButtonElement).disabled).toBe(true);
 });
});
