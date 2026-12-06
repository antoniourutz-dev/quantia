import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';
import { executeTutor, MODEL, parseAttemptRequest } from './core.ts';

Deno.serve(async (req: Request) => {
  const preflight = corsPreflightResponse(req);
  if (preflight) return preflight;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers:{...buildCorsHeaders(req),'content-type':'application/json; charset=utf-8','cache-control':'no-store'},
  });
  if (req.method !== 'POST') return json({status:'invalid'},405);
  // The SQL control also starts disabled. Never silently enable this service.
  if (Deno.env.get('GOLD_AI_ENABLED') !== 'true' || Deno.env.get('GOLD_AI_MODEL') !== MODEL) {
    return json({status:'unavailable'});
  }
  const key = Deno.env.get('GOLD_AI_OPENAI_KEY')?.trim();
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key || !url || !serviceKey) return json({status:'unavailable'});
  const token = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return json({status:'forbidden'},401);
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 1024) return json({status:'invalid'},400);
    let parsed:unknown;
    try { parsed=JSON.parse(raw); } catch { return json({status:'invalid'},400); }
    const attemptId = parseAttemptRequest(parsed);
    if (!attemptId) return json({status:'invalid'},400);
    const service = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:session,error:sessionError} = await service.auth.getUser(token);
    const userId=session.user?.id;
    if (sessionError || !userId) return json({status:'forbidden'},401);
    const authorize = async () => {
      // Verify the identity and current server-managed entitlement, never a cached browser claim.
      const current = await service.auth.getUser(token);
      if (current.error || current.data.user?.id !== userId) return false;
      const {data,error} = await service.auth.admin.getUserById(userId);
      const u=data.user;
      if (error || !u || u.is_anonymous || u.app_metadata?.role==='restricted_question_bank_viewer'
        || u.app_metadata?.gold_ai_enabled!==true
        || (u.banned_until && Date.parse(u.banned_until)>Date.now())) return false;
      const gate=await service.rpc('gold_ai_pilot_authorized',{p_user_id:userId});
      return !gate.error && gate.data===true;
    };
    const result=await executeTutor(attemptId,{
      authorize,
      context:async (id) => {
        const {data,error}=await service.rpc('gold_ai_pilot_context',{p_user_id:userId,p_attempt_id:id});
        if(error) throw new Error('context unavailable');
        return data;
      },
      reserve:async (id,ctx) => {
        const {data,error}=await service.rpc('gold_ai_pilot_reserve',{
          p_user_id:userId,p_attempt_id:id,p_question_id:ctx.questionId,
          p_question_revision:ctx.questionRevision,p_version_id:ctx.versionId,
        });
        if(error) throw new Error('budget unavailable');
        return typeof data==='string'?data:null;
      },
      generate:async (body) => {
        const response=await fetch('https://api.openai.com/v1/responses',{
          method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},
          body:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'error',
        });
        // No retries or alternate providers. Unknown billable usage keeps the full hold.
        if(!response.ok) throw new Error('provider unavailable');
        return await response.json();
      },
      finalize:async (id,settlement) => {
        const {data,error}=await service.rpc('gold_ai_pilot_finalize',{
          p_request_id:id,p_state:settlement.state,
          p_input_tokens:settlement.usage?.input??null,p_output_tokens:settlement.usage?.output??null,
        });
        return !error && data===true;
      },
    });
    return json(result,result.status==='forbidden'?403:result.status==='invalid'?400:200);
  } catch {
    // Never log credentials, source text, student answers or model output.
    return json({status:'unavailable'});
  }
});
