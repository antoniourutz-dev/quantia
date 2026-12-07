import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import GoldKnowledgeMapPanel from './GoldKnowledgeMapPanel';
import type {GoldKnowledgeMap,GoldMapCounts} from '../lib/goldKnowledgeMap';
const empty:GoldMapCounts={total:0,unseen:0,difficulty:0,initial:0,needsConfirmation:0,variedSpaced:0,reviewDue:0,deferred:0,reviewDeferred:0,availableDifficulty:0,linkedQuestions:0,answeredQuestions:0};
const wrong={...empty,total:1,difficulty:1,availableDifficulty:1,reviewDue:1,linkedQuestions:1,answeredQuestions:1};
const spaced={...empty,total:1,variedSpaced:1,reviewDue:1,linkedQuestions:2,answeredQuestions:2};
const map:GoldKnowledgeMap={overall:{...wrong,total:2,variedSpaced:1,reviewDue:2,linkedQuestions:3,answeredQuestions:3},topics:[
 {topicNumber:1,title:'Constitución',counts:wrong},{topicNumber:2,title:'Organización',counts:spaced},{topicNumber:3,title:'Otro',counts:empty}],
 detail:{topicNumber:1,unmappedQuestions:0,sections:[{epigraph:'E01',title:'Derechos',counts:wrong,rules:[{anchor:'T01-E01-R001',title:'Igualdad',counts:wrong}]}]}};
afterEach(cleanup);
describe('GL-TEMA-05 knowledge map UI',()=>{
 it('keeps the map collapsed initially and filters topics without changing the selected scope',async()=>{
   const select=vi.fn();render(<GoldKnowledgeMapPanel map={map} selection={{topicNumber:null}} disabled={false} onSelect={select}/>);
   expect(screen.queryByRole('region',{name:'Mapa de conocimientos GOLD'})).toBeNull();
   fireEvent.click(screen.getByText('Mapa de conocimientos',{selector:'summary'}));
   const panel=await screen.findByRole('region',{name:'Mapa de conocimientos GOLD'});
   expect(within(panel).getByText('2 repasos pendientes')).toBeInTheDocument();
   fireEvent.change(within(panel).getByRole('combobox',{name:'Filtrar mapa de conocimientos'}),{target:{value:'difficulty'}});
   expect(within(panel).queryByRole('button',{name:'Estudiar tema 2'})).toBeNull();
   fireEvent.click(within(panel).getByRole('button',{name:'Estudiar tema 1'}));
   expect(select).toHaveBeenCalledWith({topicNumber:1});expect(select).toHaveBeenCalledTimes(1);
 });
 it('navigates to a verified rule and does not permit selection while locked',async()=>{
   const select=vi.fn();const {rerender}=render(<GoldKnowledgeMapPanel map={map} selection={{topicNumber:1}} disabled={false} onSelect={select}/>);
   fireEvent.click(screen.getByText('Mapa de conocimientos',{selector:'summary'}));
   await screen.findByRole('heading',{name:'Tema 1 · Apartados y conocimientos'});
   fireEvent.click(screen.getByText('Derechos · 1 familia',{selector:'summary'}));
   const rule=screen.getByRole('button',{name:'Estudiar conocimiento: Igualdad'});
   fireEvent.click(rule);expect(select).toHaveBeenCalledWith({topicNumber:1,epigraph:'E01',anchor:'T01-E01-R001'});
   rerender(<GoldKnowledgeMapPanel map={map} selection={{topicNumber:1}} disabled onSelect={select}/>);
   expect(rule).toBeDisabled();fireEvent.click(rule);expect(select).toHaveBeenCalledTimes(1);
 });
});
