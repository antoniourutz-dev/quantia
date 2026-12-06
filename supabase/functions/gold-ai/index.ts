import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';
import { executeTutor, MODEL, parseContext, buildRequest } from './core.ts';
import { parseTutorAction } from './protocol.ts';

Deno.serve(async (req: Request) => {
  const preflight = corsPreflightResponse(req);
  if (preflight) return preflight;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers:{...buildCorsHeaders(req),'content-type':'application/json; charset=utf-8','cache-control':'no-store'},
  });
  const unavailable=()=>json({status:'unavailable'});
  if (req.method !== 'POST') return json({status:'invalid'},405);
  // DB pilot control and individual grants are mandatory. Optional emergency kill switch.
  if (Deno.env.get('GOLD_AI_ENABLED') === 'false') return unavailable();
  const key = Deno.env.get('GOLD_AI_OPENAI_KEY')?.trim();
  const modelReady = Boolean(key) && Deno.env.get('GOLD_AI_MODEL') === MODEL;
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return unavailable();
  const token = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return json({status:'forbidden'},401);
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 1024) return json({status:'invalid'},400);
    let parsed:unknown;
    try { parsed=JSON.parse(raw); } catch { return json({status:'invalid'},400); }
    const action = parseTutorAction(parsed);
    if (!action) return json({status:'invalid'},400);
    const service = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:session,error:sessionError} = await service.auth.getUser(token);
    const userId=session.user?.id;
    if (sessionError || !userId) return json({status:'forbidden'},401);
    const authorize = async () => {
      const current = await service.auth.getUser(token);
      if (current.error || current.data.user?.id !== userId) return false;
      const {data,error} = await service.auth.admin.getUserById(userId);
      const u=data.user;
      if (error || !u || u.is_anonymous || u.app_metadata?.role==='restricted_question_bank_viewer'
        || (u.banned_until && Date.parse(u.banned_until)>Date.now())) return false;
      const gate=await service.rpc('gold_ai_pilot_authorized',{p_user_id:userId});
      return !gate.error && gate.data===true;
    };
    if (!(await authorize())) return json({status:'forbidden'},403);
    const reply = async (result: {data:unknown;error:unknown}) =>
      result.error || !result.data ? unavailable() :
        (await authorize()) ? json(result.data) : json({status:'forbidden'},403);

    if(action.action==='availability')return modelReady?json({status:'available'}):unavailable();
    // Assessment, including retrieval seven days later, never invokes OpenAI.
    if(action.action==='due') return await reply(await service.rpc('gold_ai_review_next',{p_user_id:userId}));
    if(action.action==='begin') return await reply(await service.rpc('gold_ai_review_begin',{
      p_user_id:userId,p_cycle_id:action.cycleId,
    }));
    if(action.action==='answer') return await reply(await service.rpc('gold_ai_review_answer',{
      p_user_id:userId,p_cycle_id:action.cycleId,p_phase:action.phase,p_selected:action.selected,
    }));

    const resolve=async()=>await service.rpc('gold_ai_tutor_resolve',{
      p_user_id:userId,p_session_id:action.sessionId,p_question_id:action.questionId,
    });
    const resolved=await resolve();
    const attemptId=resolved.data;
    if(resolved.error || typeof attemptId!=='string') return unavailable();
    const state=await service.rpc('gold_ai_tutor_state',{p_user_id:userId,p_attempt_id:attemptId});
    if(state.error || !state.data) return unavailable();
    if(state.data.status==='lesson') return await reply(state); // no duplicate consumption
    if(state.data.status!=='available' || !modelReady) return unavailable();
    if(action.action==='probe'){
      // No paid call: hide the help button if the complete source cannot fit.
      const probe=await service.rpc('gold_ai_pilot_context',{p_user_id:userId,p_attempt_id:attemptId});
      const ctx=parseContext(probe.data);
      return !probe.error&&ctx&&buildRequest(ctx)?await reply(state):unavailable();
    }

    const result=await executeTutor(attemptId,{
      authorize,
      context:async (id) => {
        // The recorded attempt and current source must still match.
        const current=await resolve();
        if(current.error || current.data!==id) return null;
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
    if(result.status!=='ok') return json(result,result.status==='forbidden'?403:result.status==='invalid'?400:200);
    if(!(await authorize())) return json({status:'forbidden'},403);
    const saved=await service.rpc('gold_ai_tutor_create',{
      p_user_id:userId,p_attempt_id:attemptId,p_lesson:result,
    });
    if(saved.error || typeof saved.data!=='string') return unavailable();
    return await reply(await service.rpc('gold_ai_tutor_state',{p_user_id:userId,p_attempt_id:attemptId}));
  } catch {
    // No credential, student history, source text or generated answer in logs.
    return unavailable();
  }
});
