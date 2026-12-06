// @vitest-environment node
import {describe,it,expect,vi} from 'vitest';
import {evidenceFragments,buildRequest,parseContext,parseAttemptRequest,parseTutorResult,parseUsage,executeTutor,conservativeCharge,MODEL,RESERVATION_MICRO_USD} from '../../supabase/functions/gold-ai/core';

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
    remember:'Comprueba la condición.',self_check:'¿Qué condición se exige?',supporting_ref:'s1',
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
  it('requests a faithful everyday example and transfer prompt in the same bounded call',()=>{
    const r=buildRequest(context)!;
    expect(r.instructions).toContain('ejemplo cotidiano hipotético');
    expect(r.instructions).toContain('diferente del enunciado');
    expect(r.instructions).toContain('conecta explícitamente');
    expect(r.instructions).toContain('sin forzarla');
    expect(r.instructions).toContain('No inventes requisitos, fechas');
    expect(r.instructions).toContain('cambie un elemento relevante');
    expect(Object.keys(r.text.format.schema.properties).sort()).toEqual(
      ['status','explanation','contrast','remember','self_check','supporting_ref'].sort());
    expect(r.max_output_tokens).toBe(1000);
  });
  it('accepts a complete long anchored section without increasing output tokens',()=>{
    const long=Array.from({length:60},(_,i)=>'Regla '+i+': '+('Ejemplo de una condición legal. ').repeat(5)).join('\n');
    const ctx=parseContext({...context,excerpt:long});
    expect(ctx).not.toBeNull();
    const req=buildRequest(ctx!)!;
    expect(req).not.toBeNull();
    expect(req.max_output_tokens).toBe(1000);
    expect(evidenceFragments(long).every(f=>long.includes(f.text))).toBe(true);
    expect(parseContext({...context,excerpt:'x'.repeat(12501)})).toBeNull();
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
  it('selects a verbatim quotation by source identifier and rejects fabricated references',()=>{
    expect(parseTutorResult(payload(),context).status).toBe('ok');
    const invalid=payload({output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({
      status:'explanation',explanation:'Una regla inventada completamente.',contrast:'',remember:'Recordar regla.',
      self_check:'¿Qué regla se exige?',supporting_ref:'s999',
    })}]}]});
    expect(parseTutorResult(invalid,context).status).toBe('unavailable');
    expect(parseTutorResult(payload({status:'incomplete'}),context).status).toBe('unavailable');
  });
  it('preserves Markdown table evidence without requiring the model to reproduce formatting',()=>{
    const source='LPAC art. 47.1: causas de nulidad.\n\n| c) | Los que tengan un **contenido imposible** | No la mera dificultad de ejecución | R062 |';
    const ctx={...context,excerpt:source};
    const fragments=evidenceFragments(source);
    expect(fragments.length).toBe(2);
    expect(fragments.every(f=>source.includes(f.text))).toBe(true);
    const req=buildRequest(ctx)!;
    expect(req.text.format.schema.properties.supporting_ref.enum).toEqual(['none','s1','s2']);
    const raw=payload({output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({
      status:'explanation',explanation:'El defecto consiste en que el contenido es imposible.',
      contrast:'No equivale a una mera dificultad.',remember:'Distingue lo imposible.',self_check:'¿Qué hace imposible el contenido?',supporting_ref:'s2',
    })}]}]});
    const result=parseTutorResult(raw,ctx);
    expect(result.status).toBe('ok');
    if(result.status==='ok')expect(result.source.quote).toBe(fragments[1].text);
  });
  it('reports safe diagnostics without retrying paid failures',async()=>{
    expect(parseTutorResult(payload({status:'incomplete'}),context)).toEqual({status:'unavailable',reason:'response_incomplete'});
    const h=harness();
    h.generate.mockResolvedValue(payload({output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'{"status":"insufficient"}'}]}]}));
    expect(await executeTutor(attempt,h)).toEqual({status:'unavailable',reason:'insufficient_evidence'});
    expect(h.generate).toHaveBeenCalledTimes(1);
    expect(h.finalize).toHaveBeenCalledWith(version,{state:'rejected',usage:{input:1000,output:100}});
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
