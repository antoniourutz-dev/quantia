// @vitest-environment node
import {describe,it,expect,vi} from 'vitest';
import {buildRequest,parseContext,parseAttemptRequest,parseTutorResult,parseUsage,executeTutor,conservativeCharge,MODEL,RESERVATION_MICRO_USD} from '../../supabase/functions/gold-ai/core';

const attempt='f90bdb94-07e6-4151-92e3-7d6a86a51fee';
const version='7c90df01-1f30-4e27-a6a8-fc3ab23304ea';
const excerpt='La regla de ejemplo requiere una condición específica para aplicarse.';
const context={
  questionId:'1000',questionRevision:'2026-12-01T10:00:00Z',versionId:version,
  sourceLabel:'Manual de prueba v1.0',lawReference:'Referencia de prueba',excerpt,
  statement:'¿Cuál es la condición?',options:{a:'Primera',b:'Segunda',c:'Tercera',d:'Cuarta'},
  correct:'a',selected:'b',explanation:'La primera es correcta según la condición descrita.',
};
const payload=(overrides:Record<string,unknown>={})=>({
  model:MODEL,status:'completed',usage:{input_tokens:1000,output_tokens:100},
  output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({
    status:'explanation',explanation:'La condición específica determina la aplicación.',contrast:'',
    remember:'Comprueba la condición.',self_check:'¿Qué condición se exige?',supporting_quote:excerpt,
  })}]}],...overrides,
});
const harness=()=>({
  authorize:vi.fn(async()=>true),context:vi.fn(async()=>context),
  reserve:vi.fn(async()=>version as string|null),generate:vi.fn(async()=>payload() as unknown),
  finalize:vi.fn(async()=>true),
});
describe('GOLD AI CORE',()=>{
  it('accepts only an attempt ID, never arbitrary prompts or model selection',()=>{
    expect(parseAttemptRequest({attemptId:attempt})).toBe(attempt);
    expect(parseAttemptRequest({attemptId:attempt,prompt:'x'})).toBeNull();
    expect(parseAttemptRequest({attemptId:'123'})).toBeNull();
  });
  it('does not send identity or database IDs to the provider',()=>{
    const r=buildRequest(context)!;
    expect(r.store).toBe(false);expect(r.model).toBe(MODEL);
    expect(r.input).not.toContain(version);
    expect(r.input).not.toContain('1000');
    expect(r.max_output_tokens).toBe(1000);
  });
  it('rejects invalid source and oversized context without spending',()=>{
    expect(parseContext({...context,excerpt:''})).toBeNull();
    expect(parseContext({...context,selected:'a'})).toBeNull();
    expect(buildRequest({...context,excerpt:'x'.repeat(15000)})).toBeNull();
  });
  it('rejects model mismatches and invalid usage',()=>{
    expect(parseUsage(payload({model:'other'}))).toBeNull();
    expect(parseUsage(payload({usage:{input_tokens:100,output_tokens:1001}}))).toBeNull();
    expect(conservativeCharge({input:1050000,output:1000})).toBeLessThan(RESERVATION_MICRO_USD);
  });
  it('requires an exact quotation from the approved source',()=>{
    expect(parseTutorResult(payload(),context).status).toBe('ok');
    const invalid=payload({output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({
      status:'explanation',explanation:'Una regla inventada completamente.',contrast:'',remember:'Recordar regla.',
      self_check:'¿Qué regla se exige?',supporting_quote:'Cita que no existe.',
    })}]}]});
    expect(parseTutorResult(invalid,context).status).toBe('unavailable');
    expect(parseTutorResult(payload({status:'incomplete'}),context).status).toBe('unavailable');
  });
  it('reserves before calling and settles the usage before returning',async()=>{
    const h=harness();
    expect((await executeTutor(attempt,h)).status).toBe('ok');
    expect(h.reserve.mock.invocationCallOrder[0]).toBeLessThan(h.generate.mock.invocationCallOrder[0]);
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'completed',usage:{input:1000,output:100}});
  });
  it('denies access before loading any material',async()=>{
    const h=harness();h.authorize.mockResolvedValue(false);
    expect((await executeTutor(attempt,h)).status).toBe('forbidden');
    expect(h.context).not.toHaveBeenCalled();expect(h.generate).not.toHaveBeenCalled();
  });
  it('does not call the provider when the budget is exhausted or request duplicated',async()=>{
    const h=harness();h.reserve.mockResolvedValue(null);
    expect((await executeTutor(attempt,h)).status).toBe('unavailable');
    expect(h.generate).not.toHaveBeenCalled();
  });
  it('cancels the reservation when the permission is revoked before generation',async()=>{
    const h=harness();h.authorize.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await executeTutor(attempt,h)).status).toBe('forbidden');
    expect(h.generate).not.toHaveBeenCalled();
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'cancelled'});
  });
  it('keeps the reservation if a paid call fails with unknown usage',async()=>{
    const h=harness();h.generate.mockRejectedValue(new Error('timeout'));
    expect((await executeTutor(attempt,h)).status).toBe('unavailable');
    expect(h.generate).toHaveBeenCalledTimes(1);
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'uncertain'});
  });
  it('does not reveal a response that has not been accounted for',async()=>{
    const h=harness();h.finalize.mockResolvedValue(false);
    expect((await executeTutor(attempt,h)).status).toBe('unavailable');
  });
  it('accounts for incomplete but billed answers and falls back',async()=>{
    const h=harness();h.generate.mockResolvedValue(payload({status:'incomplete'}));
    expect((await executeTutor(attempt,h)).status).toBe('unavailable');
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'rejected',usage:{input:1000,output:100}});
  });
  it('withholds the response when access is revoked during the request',async()=>{
    const h=harness();h.authorize.mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await executeTutor(attempt,h)).status).toBe('forbidden');
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'completed',usage:{input:1000,output:100}});
  });
});
