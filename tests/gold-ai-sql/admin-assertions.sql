-- Test-only state: restore the authorized pilot after the prior lifecycle test.
update public.gold_ai_pilot_control set enabled=false;
update public.kuantia_feature_grants set enabled=true where feature_key='gold_ai';
update public.gold_ai_source_links set approved=false,reviewed_by=null,reviewed_at=null;
update public.gold_ai_review_pairs set approved=false,reviewed_by=null,reviewed_at=null;
insert into public.gold_ai_source_links(question_id,question_revision,version_id,excerpt,approved)
select n,'2026-01-01T00:00:00Z'::timestamptz,'00000000-0000-4000-8000-000000000022'::uuid,'This synthetic source supports the example rule and its distinction.',false from generate_series(2,3) n;
insert into public.gold_ai_review_pairs(question_id,question_revision,version_id,concept,transfer_id,transfer_revision,retention_id,retention_revision,approved)
select n,'2026-01-01T00:00:00Z'::timestamptz,'00000000-0000-4000-8000-000000000022'::uuid,'Synthetic concept',1,'2026-01-01T00:00:00Z'::timestamptz,case n when 2 then 3 else 2 end,'2026-01-01T00:00:00Z'::timestamptz,false from generate_series(2,3)n;
set role service_role;
do $$
declare a constant uuid:='00000000-0000-4000-8000-000000000001';b constant uuid:='00000000-0000-4000-8000-000000000002';
 v constant uuid:='00000000-0000-4000-8000-000000000022';r uuid;n bigint;ctx jsonb;lesson jsonb;
begin
 if not public.gold_ai_admin_owner(a) or public.gold_ai_admin_owner(b) then raise exception 'owner guard';end if;
 if public.gold_ai_admin_status(b) is not null or public.gold_ai_admin_context(b,1) is not null then raise exception 'owner-only material';end if;
 if public.gold_ai_admin_activate(a) then raise exception 'premature activation';end if;
 if public.gold_ai_admin_reserve(b,1,'2026-01-01T00:00:00Z',v) is not null then raise exception 'unauthorized spend';end if;
 for n in 1..3 loop
  ctx:=public.gold_ai_admin_context(a,n);
  if ctx is null then raise exception 'candidate context';end if;
  r:=public.gold_ai_admin_reserve(a,n,'2026-01-01T00:00:00Z',v);
  if r is null then raise exception 'admin reserve';end if;
  if public.gold_ai_admin_reserve(a,n,'2026-01-01T00:00:00Z',v) is not null then raise exception 'concurrent duplicate';end if;
  if not public.gold_ai_pilot_finalize(r,'completed',3000,800) then raise exception 'validation settlement';end if;
  lesson:=jsonb_build_object('status','ok','explanation','Synthetic lesson','contrast','','remember','Synthetic cue','selfCheck','Explain the rule',
   'source',jsonb_build_object('versionId',v,'label','Synthetic manual','lawReference','Synthetic reference','quote','This synthetic source supports the example rule'));
  if public.gold_ai_admin_save(b,r,lesson) then raise exception 'cross-owner sample write';end if;
  if not public.gold_ai_admin_save(a,r,lesson) then raise exception 'sample save';end if;
 end loop;
 if (select enabled from public.gold_ai_pilot_control) then raise exception 'sample enabled engine';end if;
 if public.gold_ai_admin_activate(b) then raise exception 'unauthorized activation';end if;
 if not public.gold_ai_admin_activate(a) then raise exception 'owner activation failed';end if;
 if not public.gold_ai_pilot_authorized(a) or public.gold_ai_pilot_authorized(b) then raise exception 'learner gate failed';end if;
 if (select count(*) from public.gold_ai_source_links where approved and reviewed_by=a and reviewed_at is not null)<>3 then raise exception 'review attribution';end if;
 -- Evaluate the STABLE authorization function in a separate SQL statement,
 -- after the VOLATILE stop mutation has completed and the snapshot is fresh.
 if not public.gold_ai_admin_stop(a) then raise exception 'emergency stop mutation failed';end if;
 if public.gold_ai_pilot_authorized(a) then raise exception 'authorization remained enabled after stop';end if;
end $$;
reset role;
do $$begin
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'gold_ai_admin_%' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE') or p.prosecdef)) then raise exception 'unsafe admin rpc';end if;
end$$;
select 'GOLD AI owner activation checks passed' as result;
