import {beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,within,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Lesson, ReviewQuestion, Grade, TutorAction } from '../lib/goldAiTutorApi';
const call=vi.hoisted(()=>vi.fn());
vi.mock('../lib/goldAiTutorApi',()=>({callGoldAi:call,checkGoldAiAccess:async()=>true}));
import GoldAiTutorPanel,{GoldAiDuePanel} from './GoldAiTutorPanel';

const userId='learner';
const cycleId='7c90df01-1f30-4e27-a6a8-fc3ab23304ea';
const lesson:Lesson={status:'lesson',cycleId,stage:'learn',dueAt:null,lesson:{
  status:'ok',explanation:'Explicación complementaria.',contrast:'Regla A frente a regla B.',remember:'Recuerda la condición.',
  selfCheck:'¿Cuál es la condición?',source:{versionId:cycleId,label:'Manual v1.0',lawReference:'Referencia de prueba',quote:'Texto de prueba.'},
}};
const question:ReviewQuestion={status:'question',cycleId,phase:'transfer',text:'Nueva pregunta de prueba',
  options:[{id:'a',text:'Primera'},{id:'b',text:'Segunda'},{id:'c',text:'Tercera'},{id:'d',text:'Cuarta'}],previousExposure:false};
const grade:Grade={status:'graded',phase:'transfer',correct:true,correctOption:'b',dueAt:'2026-12-13T10:00:00Z',
  explanation:'Explicación auditada de la comprobación.',lawReference:'Referencia de prueba'};
describe('GOLD AI contextual tutor',()=>{
  beforeEach(()=>{call.mockReset();});
  it('does not request paid inference before a deliberate click',async()=>{
    call.mockResolvedValue({status:'available'});
    render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="9255"/>);
    await screen.findByRole('button',{name:'Explícamelo de otra manera'});
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['probe']);
  });
  it('hides an unavailable or unauthorized tutor',async()=>{
    call.mockResolvedValue({status:'unavailable'});
    render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="9255"/>);
    await waitFor(()=>expect(call).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('button',{name:'Explícamelo de otra manera'})).not.toBeInTheDocument();
  });
  it('shows a free availability check instead of silently hiding a permitted tutor',async()=>{
    call.mockResolvedValueOnce({status:'unavailable'}).mockResolvedValueOnce({status:'available'});
    const user=userEvent.setup();render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="9255" showStatus/>);
    await screen.findByText(/No se ha confirmado ayuda de IA/);
    await user.click(screen.getByRole('button',{name:/Comprobar disponibilidad/}));
    await screen.findByRole('button',{name:'Explícamelo de otra manera'});
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['probe','probe']);
  });
  it('keeps the legal source accessible without crowding the example',async()=>{
    call.mockResolvedValue({...lesson,stage:'practical'});
    const user=userEvent.setup();render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="1234"/>);
    await screen.findByRole('heading',{name:'Ejemplo práctico'});
    const source=screen.getByText('Fundamento normativo').closest('details')!;
    expect(source).not.toHaveAttribute('open');
    await user.click(screen.getByText('Fundamento normativo'));
    expect(source).toHaveAttribute('open');
    expect(within(source).getByText('Texto de prueba.')).toBeInTheDocument();
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['probe']);
  });
  it('teaches, checks without revealing the key, then schedules retention',async()=>{
    call.mockImplementation(async (_:string,a:TutorAction)=>{
      if(a.action==='probe')return {status:'available'};
      if(a.action==='teach')return lesson;
      if(a.action==='begin')return question;
      if(a.action==='answer')return grade;
      return {status:'none'};
    });
    const user=userEvent.setup();
    render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="9255"/>);
    await user.click(await screen.findByRole('button',{name:'Explícamelo de otra manera'}));
    expect(await screen.findByText('Explicación complementaria.')).toBeInTheDocument();
    expect(screen.getByText('Regla A frente a regla B.')).toBeInTheDocument();
    await user.click(screen.getByRole('button',{name:'Comprobar sin ayuda'}));
    const dialog=await screen.findByRole('dialog',{name:'Comprobación GOLD sin ayuda'});
    expect(within(dialog).getByText(question.text)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Respuesta correcta:/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button',{name:'Confirmar respuesta'})).toBeDisabled();
    await user.click(within(dialog).getByRole('radio',{name:/Segunda/}));
    await user.click(within(dialog).getByRole('button',{name:'Confirmar respuesta'}));
    expect(await within(dialog).findByText('Respuesta correcta: B')).toBeInTheDocument();
    expect(within(dialog).getByText(/13 de diciembre de 2026/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button',{name:'Continuar estudiando'}));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/Comprobación inicial registrada/)).toBeInTheDocument();
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['probe','teach','begin','answer']);
  });
  it('shows practical-only explanations without inventing a retention cycle',async()=>{
    call.mockResolvedValue({...lesson,stage:'practical'});
    render(<GoldAiTutorPanel userId={userId} sessionId={cycleId} questionId="1234"/>);
    await screen.findByText('Explicación complementaria.');
    expect(screen.getByText(/no registra una evaluación/)).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Comprobar sin ayuda'})).not.toBeInTheDocument();
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['probe']);
  });
  it('retrieves a due question without generating another explanation',async()=>{
    call.mockResolvedValue({...question,phase:'retention'});
    const user=userEvent.setup();
    render(<GoldAiDuePanel userId={userId}/>);
    expect(call).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button',{name:'Consultar comprobaciones pendientes'}));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(call.mock.calls.map(c=>c[1].action)).toEqual(['due']);
  });
});
