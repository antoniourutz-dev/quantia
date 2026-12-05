import {afterEach,describe,it,expect} from 'vitest';
import {cleanup,render,screen,within} from '@testing-library/react';
import type {GoldDailyPlan} from '../lib/goldDailyPlanner';
import GoldDailyPlanSummary from './GoldDailyPlanSummary';

const sample=():GoldDailyPlan=>({
 dayKey:'2026-12-05',timeZone:'Europe/Madrid',budgetMinutes:20,estimatedCompletedMinutes:4,remainingMinutes:16,
 plannedMinutes:14,unallocatedMinutes:2,answeredToday:3,state:'ready',
 lanes:[
  {kind:'review',label:'Repasar',allocatedMinutes:6,completedMinutes:2,plannedMinutes:4,questionCount:4,reason:'Recuperar los conocimientos cuya revisión ha llegado.'},
  {kind:'repair',label:'Corregir',allocatedMinutes:6,completedMinutes:2,plannedMinutes:4,questionCount:2,reason:'Reforzar dificultades sin ocupar toda la sesión.'},
  {kind:'advance',label:'Avanzar',allocatedMinutes:8,completedMinutes:0,plannedMinutes:6,questionCount:3,reason:'Reservar tiempo para los temas menos trabajados.'},
 ],
 blocks:[
  {id:'review-1',kind:'review',mode:'practice',estimatedMinutes:4,reservedMinutes:4,questionIds:['1','2','3','4'],topicNumbers:[2,5],reason:'Repasos pendientes.'},
  {id:'repair-1',kind:'repair',mode:'study',estimatedMinutes:4,reservedMinutes:6,questionIds:['5','6'],topicNumbers:[1],reason:'Lectura guiada y comprobación.'},
  {id:'advance-1',kind:'advance',mode:'practice',estimatedMinutes:6,reservedMinutes:6,questionIds:['7','8','9'],topicNumbers:[3,4,34],reason:'Avance por otros temas.'},
 ],
 topics:Array.from({length:34},(_,i)=>({topicNumber:i+1,availableFamilies:i===10?0:8,seenFamilies:i===0?2:i===33?3:0,answeredToday:i===0?3:0,lastPracticedAt:i===0||i===33?Date.parse('2026-12-05T10:00:00Z'):null,plannedQuestions:i<6||i===33?1:0})),
 nextBlockId:'review-1',deferredFamilies:1,dueRemaining:2,nextReviewAt:Date.parse('2026-12-06T10:00:00Z'),advanceReservedMinutes:6,repairCapMinutes:8,signature:'sample',
});
afterEach(cleanup);

describe('GOLD daily plan summary',()=>{
 it('shows the allocation, estimated progress and executable next block without a timer',()=>{
  render(<GoldDailyPlanSummary plan={sample()}/>);
  expect(screen.getByRole('heading',{name:'Plan de hoy'})).toBeInTheDocument();
  const lanes=screen.getByRole('list',{name:'Reparto del tiempo'});
  expect(within(lanes).getAllByRole('listitem')).toHaveLength(3);
  for(const name of ['Repasar','Corregir','Avanzar'])expect(within(lanes).getByRole('heading',{name})).toBeInTheDocument();
  expect(screen.getByText('Objetivo: 20 min estimados')).toBeInTheDocument();
  expect(screen.getByText(/4 min de trabajo estimado hoy · 3 respuestas sincronizadas/)).toBeInTheDocument();
  expect(screen.queryByText(/^Siguiente:/)).toBeNull();
  expect(screen.getByText(/1. Repasar · 4 min estimados · Temas 2, 5/)).toBeInTheDocument();
  expect(screen.getByText(/no miden el tiempo real de estudio/)).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).toBeNull();
 });
 it('keeps all 34 topics collapsed and distinguishes evidence, pending work and unavailable material',()=>{
  const {container}=render(<GoldDailyPlanSummary plan={sample()}/>);
  const disclosure=container.querySelector('details');
  expect(disclosure).not.toHaveAttribute('open');
  disclosure?.setAttribute('open','');
  const topics=screen.getByRole('list',{name:'Estado de los 34 temas'});
  expect(within(topics).getAllByRole('listitem')).toHaveLength(34);
  for(let n=1;n<=34;n++)expect(within(topics).getByText('Tema '+n,{exact:true})).toBeInTheDocument();
  expect(within(topics).getByText('2 de 8 familias con evidencia')).toBeInTheDocument();
  const lastTopic=within(topics).getByText('Tema 34',{exact:true}).closest('li')!;
  expect(within(lastTopic).getByText('3 de 8 familias con evidencia')).toBeInTheDocument();
  expect(within(lastTopic).getByText('1 preguntas previstas')).toBeInTheDocument();
  expect(within(topics).getAllByText('Pendiente de evaluar')).toHaveLength(31);
  expect(within(topics).getByText('Sin material disponible')).toBeInTheDocument();
  expect(screen.getByText(/Tener evidencia de un tema no acredita su dominio/)).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/dominado|tema[s]? completado|100\s*%/i);
 });
 it('preserves the current journey and avoids presenting a new block as the active task',()=>{
  render(<GoldDailyPlanSummary plan={sample()} active/>);
  expect(screen.getByText('Continúa tu bloque guardado; reajustaremos el siguiente al sincronizar.')).toBeInTheDocument();
  expect(screen.queryByText(/^Siguiente:/)).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
 });
 it('labels budget completion as an estimated workload goal, not completed learning',()=>{
  const plan=sample();plan.state='complete';plan.estimatedCompletedMinutes=20;plan.remainingMinutes=0;plan.blocks=[];plan.nextBlockId=null;
  render(<GoldDailyPlanSummary plan={plan}/>);
  expect(screen.getByText(/Objetivo orientativo de hoy cubierto/)).toBeInTheDocument();
  expect(screen.queryByText(/^Siguiente:/)).toBeNull();
  expect(screen.getByText(/no acredita su dominio/)).toBeInTheDocument();
 });
 it('shows missing material without inventing activities or topic progress',()=>{
  const plan=sample();plan.state='empty';plan.blocks=[];plan.nextBlockId=null;plan.topics=[];plan.answeredToday=0;plan.estimatedCompletedMinutes=0;plan.remainingMinutes=20;
  const {container}=render(<GoldDailyPlanSummary plan={plan}/>);
  expect(screen.getByText('Todavía no hay material disponible para planificar.')).toBeInTheDocument();
  container.querySelector('details')?.setAttribute('open','');
  const topics=screen.getByRole('list',{name:'Estado de los 34 temas'});
  expect(within(topics).getAllByText('Sin material disponible')).toHaveLength(34);
  expect(screen.queryByRole('list',{name:'Bloques previstos'})).toBeNull();
 });
 it('shows the next review in the plan timezone when no block is available',()=>{
  const plan=sample();plan.state='waiting';plan.blocks=[];plan.nextBlockId=null;plan.nextReviewAt=Date.parse('2026-12-05T23:30:00Z');
  render(<GoldDailyPlanSummary plan={plan}/>);
  expect(screen.getByText('Próxima revisión calculada: 6 de diciembre.')).toBeInTheDocument();
  expect(screen.queryByText(/^Siguiente:/)).toBeNull();
 });
});

describe('Extra study summary',()=>{
 it('shows the original goal, completed extra work and the next proposed block separately',()=>{
  const plan=sample();plan.estimatedCompletedMinutes=72;plan.answeredToday=40;plan.remainingMinutes=0;plan.additionalMode=true;
  render(<GoldDailyPlanSummary plan={plan}/>);
  expect(screen.getByText('Objetivo: 20 min estimados')).toBeInTheDocument();
  expect(screen.getByText(/72 min de trabajo estimado hoy · 40 respuestas sincronizadas/)).toBeInTheDocument();
  expect(screen.getByText(/52 min estimados adicionales realizados/)).toBeInTheDocument();
  expect(screen.queryByText(/^Siguiente bloque adicional:/)).toBeNull();
  expect(screen.getByText(/1. Repasar · 4 min estimados · Temas 2, 5/)).toBeInTheDocument();
 });
});
