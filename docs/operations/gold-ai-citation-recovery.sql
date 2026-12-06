-- Review/staging migration. Preserve every prior charge and the existing $4 budget.
-- A single explicit, bounded retry per question after upgrading the evidence protocol.
begin;
alter table public.gold_ai_pilot_requests add column validation_protocol smallint not null default 1 check(validation_protocol in (1,2));
create or replace function public.gold_ai_admin_status(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with candidates as (
 select l.question_id,public.gold_ai_admin_context(p_actor,l.question_id) ctx,l.approved and p.approved approved,
 p.transfer_id,p.retention_id from public.gold_ai_source_links l join public.gold_ai_review_pairs p on p.question_id=l.question_id
 ), rows as (
 select c.*,r.state,r.validation_lesson,r.charged_microusd,
 (select count(*) from public.gold_ai_pilot_requests all_r where all_r.purpose='validation' and all_r.question_id=c.question_id) attempts,
 (select count(*) from public.gold_ai_pilot_requests all_r where all_r.purpose='validation' and all_r.question_id=c.question_id and all_r.validation_protocol=2) revision_attempts
 from candidates c left join lateral (
 select x.* from public.gold_ai_pilot_requests x where x.purpose='validation' and x.question_id=c.question_id
 and x.validation_context_hash=encode(sha256(convert_to(c.ctx::text,'UTF8')),'hex')
 order by x.created_at desc,x.id desc limit 1
 ) r on true
 )
 select case when not public.gold_ai_admin_owner(p_actor) then null else jsonb_build_object(
 'engineEnabled',(select enabled from public.gold_ai_pilot_control where singleton),
 'budget',(select budget_microusd from public.gold_ai_pilot_control where singleton),
 'spent',(select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) from public.gold_ai_pilot_requests),
 'grantCount',(select count(*) from public.kuantia_feature_grants where feature_key='gold_ai' and enabled),
 'candidates',coalesce((select jsonb_agg(jsonb_build_object('id',question_id::text,'context',ctx,'approved',approved,
 'transferId',transfer_id::text,'retentionId',retention_id::text,
 'state',coalesce(state,'not_tested'),'lesson',validation_lesson,'charged',charged_microusd,'attempts',attempts,'revisionAttempts',revision_attempts) order by question_id) from rows),'[]'::jsonb)) end
$$;

create function public.gold_ai_admin_reserve_v2(p_actor uuid,p_question_id bigint,p_revision timestamptz,p_version uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_pilot_control%rowtype; ctx jsonb; digest text; spent bigint; result_id uuid;
begin
 if not public.gold_ai_admin_owner(p_actor) then return null;end if;
 select * into c from public.gold_ai_pilot_control where singleton for update;
 if not found or c.enabled then return null;end if;
 ctx:=public.gold_ai_admin_context(p_actor,p_question_id);
 if ctx is null or (ctx->>'questionRevision')::timestamptz is distinct from p_revision or ctx->>'versionId' is distinct from p_version::text then return null;end if;
 digest:=encode(sha256(convert_to(ctx::text,'UTF8')),'hex');
 if exists(select 1 from public.gold_ai_pilot_requests r where r.purpose='validation' and r.question_id=p_question_id and
   (r.state in ('reserved','uncertain') or (r.state='completed' and r.validation_context_hash=digest))) then return null;end if;
 if (select count(*) from public.gold_ai_pilot_requests r where r.purpose='validation' and r.question_id=p_question_id)>=3 then return null;end if;
 if exists(select 1 from public.gold_ai_pilot_requests r where r.purpose='validation' and r.question_id=p_question_id and r.validation_protocol=2) then return null;end if;
 select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) into spent from public.gold_ai_pilot_requests;
 if spent+650000>c.budget_microusd then return null;end if;
 insert into public.gold_ai_pilot_requests(user_id,attempt_id,question_id,question_revision,version_id,purpose,validation_context_hash,validation_protocol)
 values(p_actor,gen_random_uuid(),p_question_id,p_revision,p_version,'validation',digest,2) returning id into result_id;
 return result_id;
end $$;

-- The legacy endpoint cannot reserve a v2 attempt.
revoke execute on function public.gold_ai_admin_reserve(uuid,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;
revoke all on function public.gold_ai_admin_reserve_v2(uuid,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_admin_reserve_v2(uuid,bigint,timestamptz,uuid) to service_role;
commit;
