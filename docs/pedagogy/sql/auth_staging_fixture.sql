-- Disposable Supabase only. Do not execute against Oposik.
-- Actual Auth users are created through the Auth API by the test.
create table public.oppositions(id uuid primary key,is_active boolean not null);
create table public.student_opposition_access(user_id uuid not null references auth.users(id) on delete cascade,opposition_id uuid not null references public.oppositions(id),primary key(user_id,opposition_id));
create table public.study_topics(id uuid primary key,opposition_id uuid,curriculum_key text,code text,status text);
create table public.study_documents(id uuid primary key,topic_id uuid,kind text);
create table public.study_document_versions(id uuid primary key,document_id uuid,status text,version text,body_sha256 text,body_json jsonb);
alter table public.oppositions enable row level security;
alter table public.student_opposition_access enable row level security;
alter table public.study_topics enable row level security;
alter table public.study_documents enable row level security;
alter table public.study_document_versions enable row level security;
revoke all on public.oppositions,public.student_opposition_access,public.study_topics,public.study_documents,public.study_document_versions from public,anon,authenticated;
grant select on public.oppositions,public.study_topics,public.study_documents,public.study_document_versions to service_role;
grant select,insert,delete on public.student_opposition_access to service_role;
insert into public.oppositions values ('00000000-0000-4000-8000-000000000010',true);
-- These are synthetic source rows, not copies or publication of production manuals.
do $$
declare n integer; t uuid; md uuid; ad uuid; mv uuid; av uuid; anchor text; code text;
begin
 for n in 1..3 loop
  t:=('10000000-0000-4000-8000-00000000000'||n)::uuid;
  md:=('20000000-0000-4000-8000-00000000000'||n)::uuid;
  ad:=('30000000-0000-4000-8000-00000000000'||n)::uuid;
  mv:=('40000000-0000-4000-8000-00000000000'||n)::uuid;
  av:=('50000000-0000-4000-8000-00000000000'||n)::uuid;
  code:=(array['T01','T09','T12'])[n];
  anchor:=(array['T01-E01-R011','T09-E04-R026','T12-E01-R010'])[n];
  insert into public.study_topics values(t,'00000000-0000-4000-8000-000000000010','gv_adm_c1_2026','GV-ADM-C1-2026-'||code,'published');
  insert into public.study_documents values(md,t,'manual'),(ad,t,'eskema');
  insert into public.study_document_versions values(mv,md,'published','1.0','fixture-'||code,null),(av,ad,'published','0.1','fixture-atlas-'||code,jsonb_build_object('source',jsonb_build_object('version_id',mv::text,'body_sha256','fixture-'||code),'sheets',jsonb_build_array(jsonb_build_object('rules',jsonb_build_array(jsonb_build_object('anchor',anchor))))));
 end loop;
end $$;
