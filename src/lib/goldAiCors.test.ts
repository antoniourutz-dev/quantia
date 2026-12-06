// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { goldAiCorsHeaders, goldAiPreflight } from '../../supabase/functions/gold-ai/http';

const origin='https://kuantia.vercel.app';
const endpoint='https://example.invalid/functions/v1/gold-ai';
afterEach(()=>vi.unstubAllGlobals());

describe('GOLD AI production origin',()=>{
  it('accepts both preflight and response for the canonical app with a legacy allowlist',()=>{
    vi.stubGlobal('Deno',{env:{get:()=> 'https://quantia-rosy.vercel.app'}});
    const options=new Request(endpoint,{method:'OPTIONS',headers:{
      origin,'access-control-request-method':'POST',
      'access-control-request-headers':'authorization,apikey,content-type',
    }});
    const pre=goldAiPreflight(options)!;
    expect(pre.status).toBe(200);
    expect(pre.headers.get('access-control-allow-origin')).toBe(origin);
    expect(pre.headers.get('access-control-allow-headers')).toContain('authorization');
    expect(pre.headers.get('access-control-allow-methods')).toContain('POST');
    const req=new Request(endpoint,{method:'POST',headers:{origin}});
    expect(goldAiCorsHeaders(req)['access-control-allow-origin']).toBe(origin);
    expect(goldAiCorsHeaders(req).vary).toBe('Origin');
  });
  it('continues to reject an external origin without requiring an environment allowlist',()=>{
    vi.stubGlobal('Deno',{env:{get:()=>undefined}});
    const origin='https://kuantia.vercel.app.example.invalid';
    const pre=goldAiPreflight(new Request(endpoint,{method:'OPTIONS',headers:{origin}}))!;
    expect(pre.status).toBe(403);
    expect(pre.headers.has('access-control-allow-origin')).toBe(false);
    expect(goldAiCorsHeaders(new Request(endpoint,{method:'POST',headers:{origin}}))['access-control-allow-origin']).toBeUndefined();
  });
});
