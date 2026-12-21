import {afterEach,expect,it,vi} from 'vitest';
import {act,renderHook} from '@testing-library/react';
import {usePreparation} from './usePreparation';
import {defaults} from './plan';

afterEach(()=>{vi.restoreAllMocks();localStorage.clear();});
it('mantiene separados dos alumnos y dos oposiciones, incluso al volver atrás',()=>{
  const {result,rerender}=renderHook((scope:string|null)=>usePreparation(scope),{initialProps:'a.c1' as string|null});
  const calendar=defaults();
  calendar[0].minutes=150;
  act(()=>result.current.save(calendar));
  act(()=>result.current.label('s',3,'reading'));
  for(const scope of ['b.c1','a.otra',null]){
    rerender(scope);
    expect(result.current.entries).toEqual([]);
    expect(result.current.customized).toBe(false);
  }
  act(()=>result.current.label('demo',1,'time'));
  expect(localStorage.length).toBe(1);
  rerender('a.c1');
  expect(result.current.calendar[0].minutes).toBe(150);
  expect(result.current.entries[0].reason).toBe('reading');
  act(()=>result.current.label('s',3,'time'));
  expect(result.current.entries).toHaveLength(1);
  act(()=>result.current.forget());
  expect(result.current.entries).toEqual([]);
  expect(result.current.customized).toBe(true);
});
it('elimina marcas antiguas al recuperar el horario y no persiste con el almacenamiento bloqueado',()=>{
  const key='kuantia.plan.v1.a.c1';
  localStorage.setItem(key,JSON.stringify({entries:[{day:'2001-01-01',session:'old',question:1,reason:'time'}]}));
  const {result}=renderHook(()=>usePreparation('a.c1'));
  expect(JSON.parse(localStorage.getItem(key)!).entries).toEqual([]);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('Storage unavailable');});
  act(()=>result.current.save(defaults()));
  expect(result.current.warning).toBe(true);
  expect(result.current.customized).toBe(true);
});
