import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import GoldTopicPicker,{filterGoldTopics} from './GoldTopicPicker';
const topics=[{topicNumber:30,title:'El acto administrativo. Nulidad y anulabilidad'},{topicNumber:3,title:'Derecho de la Unión Europea'},{topicNumber:1,title:'Constitución: derechos y libertades fundamentales'}];
afterEach(cleanup);
describe('GOLD compact topic picker',()=>{
 it('sorts the authorized catalogue, searches numbers and both short and full names without accents',()=>{
   expect(filterGoldTopics(topics,'').map(t=>t.topicNumber)).toEqual([1,3,30]);
   expect(filterGoldTopics(topics,'3').map(t=>t.topicNumber)).toEqual([3,30]);
   expect(filterGoldTopics(topics,'tema 30').map(t=>t.topicNumber)).toEqual([30]);
   expect(filterGoldTopics(topics,'CONSTITUCION').map(t=>t.topicNumber)).toEqual([1]);
   expect(filterGoldTopics(topics,'nulidad').map(t=>t.topicNumber)).toEqual([30]);
   expect(filterGoldTopics(topics,'34')).toEqual([]);
 });
 it('shows a compact current selection and allows keyboard selection of an exact topic',()=>{
   const select=vi.fn();render(<GoldTopicPicker topics={topics} selected={null} disabled={false} onSelect={select}/>);
   const trigger=screen.getByRole('button',{name:/¿Qué quieres estudiar\?/});
   expect(trigger).toHaveTextContent('Formación integral');
   expect(screen.queryByRole('searchbox')).toBeNull();
   fireEvent.click(trigger);
   const search=screen.getByRole('searchbox',{name:'Buscar tema'});
   expect(search).toHaveFocus();
   fireEvent.change(search,{target:{value:'3'}});
   expect(screen.getByRole('button',{name:/^Tema 30\s*Acto administrativo$/})).toBeVisible();
   fireEvent.keyDown(search,{key:'Enter'});expect(select).toHaveBeenCalledWith(3);
   expect(screen.queryByRole('searchbox')).toBeNull();expect(trigger).toHaveFocus();
 });
 it('keeps official titles available without rendering them as long labels; escape and integral do not invent a topic',()=>{
   const select=vi.fn();const {rerender}=render(<GoldTopicPicker topics={topics} selected={30} disabled={false} onSelect={select}/>);
   const trigger=screen.getByRole('button',{name:/¿Qué quieres estudiar\?/});expect(trigger).toHaveTextContent('Tema 30 · Acto administrativo');
   expect(trigger).toHaveAttribute('title',topics[0].title);
   fireEvent.click(trigger);
   fireEvent.change(screen.getByRole('searchbox'),{target:{value:'999'}});
   expect(screen.getByText('No se han encontrado temas.')).toBeVisible();
   fireEvent.keyDown(screen.getByRole('searchbox'),{key:'Enter'});expect(select).not.toHaveBeenCalled();
   fireEvent.keyDown(screen.getByRole('searchbox'),{key:'Escape'});expect(trigger).toHaveFocus();
   fireEvent.click(trigger);
   fireEvent.click(screen.getByRole('button',{name:'Formación integral · Todos los temas'}));
   expect(select).toHaveBeenCalledWith(null);
   rerender(<GoldTopicPicker topics={topics} selected={null} disabled onSelect={select}/>);
   expect(trigger).toBeDisabled();fireEvent.click(trigger);expect(screen.queryByRole('searchbox')).toBeNull();
 });
});
