import {describe,it,expect} from 'vitest';
import {restoreMemory,memoryRef,type MemoryRow,type PublishedBinding} from './memoryProjection';
const row=(patch:Partial<MemoryRow>={}):MemoryRow=>({user_id:'u1',attempt_id:'a1',catalog_id:'c1',curriculum:'gv_adm_c1_2026',topic:'GV-ADM-C1-2026-T12',manual_version_id:'m1',atlas_version_id:'v1',atlas_version:'0.1',anchor:'T12-E01-R010',concept_id:'chair',activity_id:'recall-chair',activity_version:'1',kind:'recall',assessment:'objective',pool:'practice',source_kind:'atlas',exposed_at:'2026-12-01T10:00:00+00:00',previously_exposed:false,assisted:false,completed_at:'2026-12-01T10:01:00+00:00',result:'pass',selected_option:'b',...patch});
const bind=(r:MemoryRow):PublishedBinding=>({ref:memoryRef(r),catalogId:r.catalog_id,atlasVersionId:r.atlas_version_id});
const now='2026-12-02T12:00:00.000Z';
const delayed=row({attempt_id:'a2',catalog_id:'c2',activity_id:'delayed-chair',kind:'delayed',pool:'reserved',exposed_at:'2026-12-02T10:00:00Z',completed_at:null,result:null,selected_option:null});
describe('LE03 memory restoration',()=>{
 it('restores identical plan on a new session and retains abandoned exposure',()=>{
  const rows=[row(),delayed],catalog=rows.map(bind);
  const a=restoreMemory('u1',catalog,rows,now);
  expect(a.states[0].dueDay).toBe('2026-12-02');
  expect(a.plan[0].activity).toBeNull();
  expect(a.events).toHaveLength(1);
  expect(restoreMemory('u1',catalog,JSON.parse(JSON.stringify(rows)),now)).toEqual(a);
 });
 it('rejects mixed user or duplicate attempt data',()=>{
  expect(()=>restoreMemory('u1',[bind(row())],[row({user_id:'u2'})],now)).toThrow('Foreign');
  expect(()=>restoreMemory('u1',[bind(row())],[row(),row()],now)).toThrow('Duplicate');
 });
 it('archives old source versions without affecting the current plan',()=>{
  const fresh=row({catalog_id:'new',atlas_version_id:'v2',atlas_version:'0.2',manual_version_id:'m2'});
  const r=restoreMemory('u1',[bind(fresh)],[row()],now);
  expect(r.archived).toHaveLength(1);expect(r.events).toHaveLength(0);expect(r.plan[0].reason).toBe('unassessed');
 });
 it('keeps self assessments and objective responses separate',()=>{
  const self=row({attempt_id:'a3',catalog_id:'c3',activity_id:'self-chair',assessment:'self',source_kind:'laboratory'});
  const r=restoreMemory('u1',[bind(self)],[self],now);
  expect(r.states[0].selfAttempts).toBe(1);expect(r.states[0].dueDay).toBeNull();
 });
 it('does not credit a variant opened yesterday and completed today as independent delayed recall',()=>{
  const d=row({...delayed,exposed_at:'2026-12-01T11:00:00Z',completed_at:'2026-12-02T10:01:00Z',result:'pass',selected_option:'a'});
  const r=restoreMemory('u1',[bind(row()),bind(d)],[row(),d],now);
  expect(r.states[0].delayedIndependentPasses).toBe(0);
  expect(r.states[0].dueDay).toBe('2026-12-02');
 });
});
