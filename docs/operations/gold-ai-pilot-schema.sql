-- GOLD AI pilot: REVIEW/STAGING ONLY. This is intentionally not an automatic migration.
-- Generate the real migration with the Supabase CLI after local/staging SQL tests.
-- The service starts disabled, has no source links, and cannot call OpenAI until
-- explicitly configured. Existing learner tables and official questions are untouched.
begin;
create table public.gold_ai_pilot_control (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  budget_microusd bigint not null default 4000000 check(budget_microusd between 0 and 4000000),
  daily_limit smallint not null default 10 check(daily_limit between 1 and 10)
);
insert into public.gold_ai_pilot_control(singleton) values(true);
-- Reuse the existing owner-managed registry; no parallel JWT entitlement.
insert into public.kuantia_feature_flags(feature_key,label,description,opposition_id,enabled)
select 'gold_ai','GOLD-LEARNING AI','Tutor complementario y comprobaciones de retención (piloto)',o.id,false
from public.oppositions o where o.slug='gv-administrativo-c1-2026' and o.is_active;
create table public.gold_ai_source_links (
  question_id bigint primary key references public.preguntas(id) on delete cascade,
  question_revision timestamptz not null,
  version_id uuid not null references public.study_document_versions(id) on delete restrict,
  excerpt text not null check(length(excerpt) between 30 and 3500),
  reviewed_at timestamptz not null,
  reviewed_by uuid not null,
  approved boolean not null default false
);
create table public.gold_ai_pilot_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  attempt_id uuid not null,
  question_id bigint not null,
  question_revision timestamptz not null,
  version_id uuid not null,
  model text not null default 'gpt-6-luna' check(model='gpt-6-luna'),
  state text not null default 'reserved' check(state in ('reserved','completed','rejected','cancelled','uncertain')),
  reserved_microusd bigint not null default 650000 check(reserved_microusd=650000),
  charged_microusd bigint check(charged_microusd between 0 and reserved_microusd),
  input_tokens integer check(input_tokens between 0 and 1050000),
  output_tokens integer check(output_tokens between 0 and 1000),
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  unique(user_id,attempt_id)
);
create index gold_ai_requests_daily on public.gold_ai_pilot_requests(user_id,created_at);
alter table public.gold_ai_pilot_control enable row level security;
alter table public.gold_ai_source_links enable row level security;
alter table public.gold_ai_pilot_requests enable row level security;
revoke all on public.gold_ai_pilot_control,public.gold_ai_source_links,public.gold_ai_pilot_requests from public,anon,authenticated,service_role;
grant select,insert,update on public.gold_ai_pilot_control,public.gold_ai_source_links,public.gold_ai_pilot_requests to service_role;
-- Do not grant DELETE on the ledger: deleting a learner does not release the budget.

create function public.gold_ai_pilot_authorized(p_user_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.gold_ai_pilot_control c where c.singleton and c.enabled)
 and (select count(distinct f.feature_key)=2
      from public.kuantia_feature_flags f
      join public.kuantia_feature_grants g on g.feature_key=f.feature_key and g.user_id=p_user_id and g.enabled
      join public.oppositions o on o.id=f.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
      where f.feature_key in ('gold_learning','gold_ai') and f.enabled)
 and exists(select 1 from public.student_opposition_access a
   join public.oppositions o on o.id=a.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
   join public.user_opposition_profiles p on p.user_id=a.user_id and p.opposition_id=a.opposition_id and p.is_active_context
   where a.user_id=p_user_id)
 and not exists(select 1 from public.restricted_question_bank_access r where r.user_id=p_user_id)
 and not exists(select 1 from app.practice_sessions s where s.user_id=p_user_id and s.mode='simulacro' and s.finished_at is null)
$$;

-- Context is never assembled from client-submitted question or answer text.
-- Only completed, recorded, incorrect non-simulation attempts in C1 are eligible.
-- Start with our own approved questions (exclude academy/private/external material).
-- Manual excerpts must be individually reviewed, exact, and from the current published version.
create function public.gold_ai_pilot_context(p_user_id uuid,p_attempt_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'questionId',q.id::text,'questionRevision',q.updated_at,'versionId',v.id::text,
   'sourceLabel',t.title||' · Manual v'||v.version,
   'lawReference',q.ley_referencia,'excerpt',l.excerpt,'statement',q.pregunta,
   'options',jsonb_build_object('a',q.opcion_a,'b',q.opcion_b,'c',q.opcion_c,'d',q.opcion_d),
   'correct',lower(trim(q.respuesta_correcta)),'selected',lower(trim(e.selected_option)),
   'explanation',coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion)
 )
 from app.question_attempt_events e
 join app.practice_sessions s on s.session_id=e.session_id and s.user_id=e.user_id and s.curriculum=e.curriculum
 join public.preguntas q on q.id=case when e.question_id ~ '^[1-9][0-9]{0,14}$' then e.question_id::bigint else null end
 join public.oppositions o on o.id=q.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.gold_ai_source_links l on l.question_id=q.id and l.question_revision=q.updated_at and l.approved
 join public.study_document_versions v on v.id=l.version_id and v.status='published'
 join public.study_documents d on d.id=v.document_id and d.kind='manual'
 join public.study_topics t on t.id=d.topic_id and t.id=q.study_topic_id and t.opposition_id=o.id
   and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 where public.gold_ai_pilot_authorized(p_user_id)
   and e.id=p_attempt_id and e.user_id=p_user_id and e.curriculum='gv_adm_c1_2026'
   and e.is_correct=false and e.answered_at is not null and s.finished_at>=e.answered_at
   and s.mode in ('standard','quick_five','weakest','random','review','mixed','anti_trap','custom')
   and q.curriculum_key='gv_adm_c1_2026' and q.audit_status='approved'
   and q.question_origin='own' and q.private_owner_user_id is null
   and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
   and lower(trim(e.correct_option))=lower(trim(q.respuesta_correcta))
   and lower(trim(e.selected_option)) in ('a','b','c','d')
   and lower(trim(e.selected_option))<>lower(trim(q.respuesta_correcta))
   and nullif(trim(q.ley_referencia),'') is not null
   and position(l.excerpt in v.body_md)>0
$$;

-- Serialize admission and reconciliation with one database row lock.
-- $0.65 is a conservative hold based on Luna's maximum supported input context
-- and bounded output, not the expected cost. Unknown outcomes keep the hold.
create function public.gold_ai_pilot_reserve(
 p_user_id uuid,p_attempt_id uuid,p_question_id bigint,p_question_revision timestamptz,p_version_id uuid
) returns uuid
language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_pilot_control%rowtype; ctx jsonb; spent bigint; result_id uuid;
begin
 select * into c from public.gold_ai_pilot_control where singleton for update;
 if not found or not c.enabled then return null; end if;
 ctx:=public.gold_ai_pilot_context(p_user_id,p_attempt_id);
 if ctx is null or ctx->>'questionId' is distinct from p_question_id::text
   or (ctx->>'questionRevision')::timestamptz is distinct from p_question_revision
   or ctx->>'versionId' is distinct from p_version_id::text then return null; end if;
 if exists(select 1 from public.gold_ai_pilot_requests r where r.user_id=p_user_id and r.attempt_id=p_attempt_id) then return null; end if;
 if (select count(*) from public.gold_ai_pilot_requests r where r.user_id=p_user_id
   and (r.created_at at time zone 'Europe/Madrid')::date=(now() at time zone 'Europe/Madrid')::date)>=c.daily_limit then return null; end if;
 select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) into spent from public.gold_ai_pilot_requests;
 if spent+650000>c.budget_microusd then return null; end if;
 insert into public.gold_ai_pilot_requests(user_id,attempt_id,question_id,question_revision,version_id)
 values(p_user_id,p_attempt_id,p_question_id,p_question_revision,p_version_id) returning id into result_id;
 return result_id;
end $$;

create function public.gold_ai_pilot_finalize(p_request_id uuid,p_state text,p_input_tokens integer,p_output_tokens integer) returns boolean
language plpgsql security invoker set search_path='' as $$
declare charge bigint;
begin
 perform 1 from public.gold_ai_pilot_control where singleton for update;
 if not found then return false; end if;
 if p_state='cancelled' and p_input_tokens is null and p_output_tokens is null then charge:=0;
 elsif p_state in ('completed','rejected') and p_input_tokens between 0 and 1050000 and p_output_tokens between 0 and 1000 then
   -- Integer microdollars: deliberately above the verified standard tariffs,
   -- including current cache-write and regional premiums. Recheck before enabling.
   charge:=ceil(p_input_tokens::numeric*(case when p_input_tokens>272000 then 0.6 else 0.3 end)
      +p_output_tokens::numeric*(case when p_input_tokens>272000 then 2 else 1 end));
 elsif p_state='uncertain' then
   charge:=null; p_input_tokens:=null; p_output_tokens:=null;
 else return false;
 end if;
 if charge>650000 then
   update public.gold_ai_pilot_control set enabled=false where singleton;
   p_state:='uncertain'; charge:=null; p_input_tokens:=null; p_output_tokens:=null;
 end if;
 update public.gold_ai_pilot_requests set state=p_state,charged_microusd=charge,
   input_tokens=p_input_tokens,output_tokens=p_output_tokens,settled_at=now()
 where id=p_request_id and state='reserved';
 return found;
end $$;

revoke all on function public.gold_ai_pilot_authorized(uuid),
 public.gold_ai_pilot_context(uuid,uuid),
 public.gold_ai_pilot_reserve(uuid,uuid,bigint,timestamptz,uuid),
 public.gold_ai_pilot_finalize(uuid,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_pilot_authorized(uuid),
 public.gold_ai_pilot_context(uuid,uuid),
 public.gold_ai_pilot_reserve(uuid,uuid,bigint,timestamptz,uuid),
 public.gold_ai_pilot_finalize(uuid,text,integer,integer) to service_role;
commit;
