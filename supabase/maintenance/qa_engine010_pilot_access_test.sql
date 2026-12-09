-- Synthetic branch only. Requires Engine 008 editorial fixtures (question 1,
-- C1 student ...001, out-of-scope student ...003). No persistent changes.
begin;
update app.qa_editorial_content set content=jsonb_set(content,'{status}','"approved"') where question_id=1;
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
do $$ begin
 if (select count(*) from public.qa_editorial_published(array[1::bigint]))<>0 then
   raise exception 'unlisted student received content'; end if;
end $$;
reset role;
insert into app.qa_editorial_pilot_users(user_id) values
 ('20000000-0000-0000-0000-000000000001'),('20000000-0000-0000-0000-000000000003') on conflict do nothing;
set local role authenticated;
do $$ begin
 if (select count(*) from public.qa_editorial_published(array[1::bigint,2::bigint]))<>1 then
   raise exception 'eligible student must see exactly one approved question'; end if;
 if has_table_privilege(current_user,'app.qa_editorial_content','select') then
   raise exception 'raw editorial content exposed'; end if;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000003',true);
do $$ begin
 if (select count(*) from public.qa_editorial_published(array[1::bigint]))<>0 then
   raise exception 'out-of-scope student received content'; end if;
end $$;
reset role;
update app.qa_editorial_content set content=jsonb_set(content,'{status}','"withdrawn"') where question_id=1;
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
do $$ begin
 if (select count(*) from public.qa_editorial_published(array[1::bigint]))<>0 then
   raise exception 'withdrawn content exposed'; end if;
 if has_function_privilege('anon','public.qa_editorial_published(bigint[])','execute') then
   raise exception 'anonymous RPC exposed'; end if;
end $$;
reset role;
rollback;
select 'pilot access gates passed' as result;
