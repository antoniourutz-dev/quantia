-- Run after fixture and candidate. The database is disposable, no production credentials.
insert into learning_private.activity_catalog(id,topic_id,manual_version_id,atlas_version_id,anchor,concept_id,activity_id,activity_version,kind,assessment,pool,source_kind,options,correct_option,enabled)
values ('00000000-0000-4000-8000-000000000050','00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000041','T12-E01-R010','chair','chair-recall','1','recall','objective','practice','atlas',array['a','b'],'b',true);
set role service_role;
do $$
declare u uuid:='00000000-0000-4000-8000-000000000001'; v uuid:='00000000-0000-4000-8000-000000000002'; outsider uuid:='00000000-0000-4000-8000-000000000003';
 c uuid:='00000000-0000-4000-8000-000000000050'; a uuid:='00000000-0000-4000-8000-000000000060'; b uuid:='00000000-0000-4000-8000-000000000061'; r public.learning_memory_attempts; retry public.learning_memory_attempts;
begin
 r:=public.learning_memory_open(u,c,a);
 if r.previously_exposed or r.completed_at is not null then raise exception 'Initial exposure wrong';end if;
 retry:=public.learning_memory_open(u,c,a);
 if retry.exposed_at<>r.exposed_at then raise exception 'Open retry changed timestamp';end if;
 r:=public.learning_memory_open(u,c,b);
 if not r.previously_exposed then raise exception 'Abandonment not recorded';end if;
 begin perform public.learning_memory_submit(u,b,'unknown');raise exception 'Accepted invalid option';exception when sqlstate 'P0001' then if sqlerrm<>'Invalid option' then raise;end if;end;
 r:=public.learning_memory_submit(u,b,'b');
 if r.result<>'pass' or r.completed_at is null then raise exception 'Server grading failed';end if;
 retry:=public.learning_memory_submit(u,b,'b');
 if retry.completed_at<>r.completed_at then raise exception 'Retry rewrote timestamp';end if;
 begin perform public.learning_memory_submit(u,b,'a');raise exception 'Accepted conflicting retry';exception when sqlstate 'P0001' then if sqlerrm<>'Attempt already completed' then raise;end if;end;
 begin perform public.learning_memory_submit(v,b,'b');raise exception 'Cross user submission accepted';exception when insufficient_privilege then null;end;
 begin perform public.learning_memory_open(outsider,c,a);raise exception 'Unenrolled user accepted';exception when insufficient_privilege then null;end;
 r:=public.learning_memory_open(v,c,a);
 if r.previously_exposed then raise exception 'Exposure leaked between users';end if;
 r:=public.learning_memory_submit(v,a,'a');if r.result<>'fail' then raise exception 'Wrong result';end if;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
 if (select count(*) from public.learning_memory_attempts)<>2 then raise exception 'RLS leak or missing own rows';end if;
 if exists(select 1 from public.learning_memory_attempts where user_id='00000000-0000-4000-8000-000000000002') then raise exception 'Foreign rows visible';end if;
 begin update public.learning_memory_attempts set result='pass';raise exception 'Forged score accepted';exception when insufficient_privilege then null;end;
 begin perform public.learning_memory_open('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000050','00000000-0000-4000-8000-000000000062');raise exception 'Privileged RPC exposed';exception when insufficient_privilege then null;end;
 begin perform correct_option from learning_private.activity_catalog;raise exception 'Scoring key leaked';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$begin begin perform count(*) from public.learning_memory_attempts;raise exception 'Anon read accepted';exception when insufficient_privilege then null;end;end $$;
reset role;
update public.study_document_versions set status='retired' where id='00000000-0000-4000-8000-000000000041';
set role service_role;
do $$begin
 begin perform public.learning_memory_open('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000050','00000000-0000-4000-8000-000000000063');raise exception 'Retired atlas accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
delete from auth.users where id='00000000-0000-4000-8000-000000000001';
do $$begin if exists(select 1 from public.learning_memory_attempts where user_id='00000000-0000-4000-8000-000000000001') then raise exception 'Account deletion did not remove memory';end if;end $$;
select 'LE03 SQL controls passed' as outcome;
