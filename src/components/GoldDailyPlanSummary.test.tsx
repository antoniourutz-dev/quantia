import {afterEach,describe,it,expect} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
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


describe('Student progress',()=>{
 it('shows only today and a cautious coverage summary, without planner internals',()=>{
  const {container}=render(<GoldDailyPlanSummary plan={sample()}/>);
  expect(screen.getByText('3 preguntas')).toBeInTheDocument();expect(screen.getByText('2 de 34')).toBeInTheDocument();
  expect(container.querySelectorAll('dt')).toHaveLength(2);
  expect(container.textContent).not.toMatch(/GOLD-PLANNER|minutos|min |familias|repasos vencidos|Reparto|5 fases|dominado|100\s*%/i);
  expect(screen.getByText(/no significa haberlo consolidado/)).toBeInTheDocument();
 });
 it('reports initial section checks rather than claiming mastery of entire topics',()=>{
  const p=sample();p.learningRoute={stage:'learning',checkedSections:2,totalSections:10,position:3,topicNumber:1,anchor:'T01-E01-R003',versionId:'v1',pendingFamilies:2};
  render(<GoldDailyPlanSummary plan={p}/>);expect(screen.getByText('Apartados comprobados')).toBeInTheDocument();expect(screen.getByText('2 de 10')).toBeInTheDocument();expect(screen.getByText(/Comprobación inicial del material disponible/)).toBeInTheDocument();
 });
 it('keeps ongoing activity visible without presenting a replacement plan',()=>{
  render(<GoldDailyPlanSummary plan={sample()} active/>);expect(screen.getByText('Tu actividad sigue guardada.')).toBeInTheDocument();expect(screen.queryByRole('button')).toBeNull();
 });
 it('does not turn estimated time or a reached goal into elapsed time or mastery',()=>{
  const p=sample();p.estimatedCompletedMinutes=100;p.answeredToday=59;p.additionalMode=true;
  const {container}=render(<GoldDailyPlanSummary plan={p}/>);expect(screen.getByText('59 preguntas')).toBeInTheDocument();expect(container.textContent).not.toMatch(/100|80|min|objetivo|dominado/i);
 });
 it('does not invent coverage when no material was supplied',()=>{
  const p=sample();p.topics=[];p.answeredToday=0;render(<GoldDailyPlanSummary plan={p}/>);expect(screen.getByText('0 de 0')).toBeInTheDocument();expect(screen.getByText('0 preguntas')).toBeInTheDocument();
 });
});
