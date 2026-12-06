-- Test-only fixture: two previous rejected responses for one candidate.
-- Keep successful samples and all previous accounting.
update public.gold_ai_pilot_requests set state='rejected',validation_lesson=null where purpose='validation' and question_id=2;
insert into public.gold_ai_pilot_requests(user_id,attempt_id,question_id,question_revision,version_id,purpose,validation_context_hash,state,charged_microusd,input_tokens,output_tokens,settled_at)
select user_id,gen_random_uuid(),question_id,question_revision,version_id,purpose,validation_context_hash,'rejected',charged_microusd,input_tokens,output_tokens,now()
from public.gold_ai_pilot_requests where purpose='validation' and question_id=2;
do $$begin
 if has_function_privilege('service_role','public.gold_ai_admin_reserve(uuid,bigint,timestamptz,uuid)','EXECUTE') then raise exception 'old reserve still callable';end if;
 if has_function_privilege('authenticated','public.gold_ai_admin_reserve_v2(uuid,bigint,timestamptz,uuid)','EXECUTE') then raise exception 'new reserve exposed';end if;
end$$;
set role service_role;
do $$
declare a constant uuid:='00000000-0000-4000-8000-000000000001';b constant uuid:='00000000-0000-4000-8000-000000000002';
 v constant uuid:='00000000-0000-4000-8000-000000000022';r uuid;prior bigint;s jsonb;
begin
 select sum(charged_microusd) into prior from public.gold_ai_pilot_requests;
 if public.gold_ai_admin_reserve_v2(b,2,'2026-01-01T00:00:00Z',v) is not null then raise exception 'non-owner retry';end if;
 if public.gold_ai_admin_reserve_v2(a,1,'2026-01-01T00:00:00Z',v) is not null then raise exception 'valid sample charged again';end if;
 r:=public.gold_ai_admin_reserve_v2(a,2,'2026-01-01T00:00:00Z',v);
 if r is null then raise exception 'corrected retry denied';end if;
 if public.gold_ai_admin_reserve_v2(a,2,'2026-01-01T00:00:00Z',v) is not null then raise exception 'duplicate retry';end if;
 if not public.gold_ai_pilot_finalize(r,'rejected',3000,800) then raise exception 'retry accounting';end if;
 if public.gold_ai_admin_reserve_v2(a,2,'2026-01-01T00:00:00Z',v) is not null then raise exception 'more than one corrected retry';end if;
 if (select sum(charged_microusd) from public.gold_ai_pilot_requests)<>prior+1700 then raise exception 'history changed';end if;
 if (select budget_microusd from public.gold_ai_pilot_control)<>4000000 then raise exception 'budget raised';end if;
 s:=public.gold_ai_admin_status(a);
 if not exists(select 1 from jsonb_array_elements(s->'candidates') x where x->>'id'='2' and x->>'attempts'='3' and x->>'revisionAttempts'='1') then raise exception 'incorrect retry status';end if;
end$$;
reset role;
select 'GOLD AI citation recovery checks passed' as result;
