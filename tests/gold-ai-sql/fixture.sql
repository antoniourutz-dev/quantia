-- Synthetic fixture only, no production data, credentials or official questions.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema app;
create table auth.users(id uuid primary key);
create table public.admin_users(user_id uuid primary key);
create table app.user_roles(user_id uuid,role text);
create table public.oppositions(id uuid primary key,slug text not null,is_active boolean not null);
create table public.kuantia_feature_flags(feature_key text primary key,label text not null,description text not null default '',opposition_id uuid,enabled boolean not null default false);
create table public.kuantia_feature_grants(feature_key text not null,user_id uuid not null,enabled boolean not null,primary key(feature_key,user_id));
create table public.student_opposition_access(user_id uuid not null,opposition_id uuid not null);
create table public.user_opposition_profiles(user_id uuid not null,opposition_id uuid not null,is_active_context boolean not null);
create table public.restricted_question_bank_access(user_id uuid not null);
create table public.study_topics(id uuid primary key,opposition_id uuid not null,title text not null,status text not null,curriculum_key text not null);
create table public.study_documents(id uuid primary key,topic_id uuid not null,kind text not null);
create table public.study_document_versions(id uuid primary key,document_id uuid not null,status text not null,version text not null,body_md text not null);
create table public.preguntas(id bigint primary key,updated_at timestamptz not null,opposition_id uuid not null,study_topic_id uuid not null,curriculum_key text not null,audit_status text not null,question_origin text not null,private_owner_user_id uuid,pregunta text not null,opcion_a text,opcion_b text,opcion_c text,opcion_d text,respuesta_correcta text,ley_referencia text,explicacion_editorial text,explicacion text);
-- The live historical-session table has a NOT NULL finished_at.
create table app.practice_sessions(session_id uuid primary key,user_id uuid not null,curriculum text not null,mode text not null,finished_at timestamptz not null);
create table app.question_attempt_events(id uuid primary key,session_id uuid not null,user_id uuid not null,curriculum text not null,question_id text not null,is_correct boolean,answered_at timestamptz,correct_option text,selected_option text);
create table public.user_question_activity(user_id uuid not null,curriculum text not null,question_id text not null);
grant usage on schema public,app,auth to service_role;
grant select on all tables in schema public,app,auth to service_role;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.admin_users values ('00000000-0000-4000-8000-000000000001');
insert into app.user_roles values ('00000000-0000-4000-8000-000000000001','admin');
insert into public.oppositions values ('00000000-0000-4000-8000-000000000010','gv-administrativo-c1-2026',true);
insert into public.kuantia_feature_flags values ('gold_learning','GOLD-LEARNING','','00000000-0000-4000-8000-000000000010',true);
insert into public.kuantia_feature_grants select 'gold_learning',id,true from auth.users;
insert into public.student_opposition_access select id,'00000000-0000-4000-8000-000000000010'::uuid from auth.users;
insert into public.user_opposition_profiles select id,'00000000-0000-4000-8000-000000000010'::uuid,true from auth.users;
insert into public.study_topics values ('00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000010','Synthetic topic','published','gv_adm_c1_2026');
insert into public.study_documents values ('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000020','manual');
insert into public.study_document_versions values ('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000021','published','test','This synthetic source supports the example rule and its distinction.');
insert into public.preguntas
select n,'2026-01-01T00:00:00Z'::timestamptz,'00000000-0000-4000-8000-000000000010'::uuid,'00000000-0000-4000-8000-000000000020'::uuid,'gv_adm_c1_2026','approved','own',null,'Synthetic question '||n,'Choice A','Choice B','Choice C','Choice D','a','Synthetic reference','Synthetic audited explanation.',null
from generate_series(1,3) n;
alter table public.preguntas add column audit_metadata jsonb;
insert into app.practice_sessions values ('00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','custom',now()),('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000002','gv_adm_c1_2026','custom',now());
insert into app.question_attempt_events values
('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','1',false,now()-interval '1 minute','a','b'),
('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000002','gv_adm_c1_2026','1',false,now()-interval '1 minute','a','b');
