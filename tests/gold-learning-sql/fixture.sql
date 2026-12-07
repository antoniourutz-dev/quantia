-- Isolated synthetic PostgreSQL fixture. No production credentials or student records.
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA app;
CREATE SCHEMA private;
CREATE SCHEMA gold_learning_internal;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE TABLE private.qa_grants(user_id uuid PRIMARY KEY,enabled boolean NOT NULL);
INSERT INTO private.qa_grants VALUES ('00000000-0000-4000-8000-000000000001',true),('00000000-0000-4000-8000-000000000002',true);
CREATE FUNCTION private.gold_pilot_allowed_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT coalesce((SELECT enabled FROM private.qa_grants WHERE user_id=auth.uid()),false)
$$;
CREATE TABLE public.study_topics(id uuid PRIMARY KEY,topic_number integer NOT NULL);
INSERT INTO public.study_topics VALUES ('00000000-0000-4000-8000-000000000011',4);
CREATE TABLE public.preguntas(id bigint PRIMARY KEY,study_topic_id uuid NOT NULL REFERENCES public.study_topics(id),question_origin text NOT NULL,
 respuesta_correcta text NOT NULL,audit_metadata jsonb NOT NULL,eligible boolean NOT NULL DEFAULT true);
INSERT INTO public.preguntas(id,study_topic_id,question_origin,respuesta_correcta,audit_metadata,eligible)
SELECT n,'00000000-0000-4000-8000-000000000011'::uuid,CASE WHEN n=11 THEN 'academy' ELSE 'own' END,'a',
 jsonb_build_object('gold_families_v1',jsonb_build_object(
 'canonical_family_key',CASE WHEN n IN (1,2,3) THEN 'A' WHEN n IN (4,8,12,13,14,15) THEN 'B' WHEN n=5 THEN 'C' WHEN n=6 THEN 'D' WHEN n=7 THEN 'E' ELSE 'Z'||n END,
 'rule_id',CASE WHEN n=10 THEN 'T04-E03-R012' ELSE 'T04-E03-R011' END,
 'source_version_id','00000000-0000-4000-8000-000000000012',
 'redundancy_candidate',jsonb_build_object('group_id',CASE WHEN n IN (1,2) THEN 'A-duplicate' ELSE NULL END))),n<>9
FROM generate_series(1,15) n;
-- Stub the unchanged production eligibility boundary, including denial and exclusions.
CREATE FUNCTION private.gold_training_eligible_ids_v1() RETURNS SETOF bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT id FROM public.preguntas WHERE eligible AND private.gold_pilot_allowed_v1()
$$;
CREATE TABLE public.user_question_activity(event_id text PRIMARY KEY,user_id uuid NOT NULL,curriculum text NOT NULL,session_id text NOT NULL,
 surface text NOT NULL,question_id text NOT NULL,answered_at timestamptz NOT NULL,is_correct boolean);
CREATE TABLE app.practice_sessions(session_id uuid PRIMARY KEY,user_id uuid NOT NULL,curriculum text NOT NULL,mode text NOT NULL,title text NOT NULL,
 finished_at timestamptz NOT NULL,total integer NOT NULL,batch_size integer NOT NULL);
CREATE TABLE app.question_attempt_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),session_id uuid NOT NULL,user_id uuid NOT NULL,curriculum text NOT NULL,
 question_id text NOT NULL,selected_option text NOT NULL,answered_at timestamptz NOT NULL);
CREATE TABLE gold_learning_internal.journeys(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES auth.users(id),kind text NOT NULL CHECK(kind IN ('focus','mixed')),
 phase text NOT NULL CHECK(phase IN ('reading','ready','practicing','feedback','closed','invalidated')),
 focus_question_id bigint,family text,topic_number integer,manual_version_id uuid,manual_anchor text,
 question_ids bigint[] NOT NULL CHECK(cardinality(question_ids) BETWEEN 1 AND 60),round integer NOT NULL DEFAULT 1 CHECK(round BETWEEN 1 AND 2),
 reviewed_at timestamptz,deferred_at timestamptz,session_id uuid UNIQUE,launched_at timestamptz,completed_at timestamptz,
 answered_count integer,correct_count integer,evidence jsonb NOT NULL DEFAULT '[]',revisit_after timestamptz,closed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),focus_question_ids bigint[],
 CHECK(kind<>'focus' OR (focus_question_id IS NOT NULL AND family IS NOT NULL AND topic_number BETWEEN 1 AND 34 AND manual_version_id IS NOT NULL AND manual_anchor IS NOT NULL)),
 CONSTRAINT gold_section_focus_subset CHECK(focus_question_ids IS NULL OR (kind='focus' AND cardinality(focus_question_ids) BETWEEN 1 AND 3 AND focus_question_ids <@ question_ids AND focus_question_id=ANY(focus_question_ids) AND cardinality(question_ids) BETWEEN 1 AND 5 AND array_position(focus_question_ids,NULL::bigint) IS NULL))
);
CREATE UNIQUE INDEX one_active_journey ON gold_learning_internal.journeys(user_id) WHERE phase IN ('reading','ready','practicing','feedback');
INSERT INTO public.user_question_activity VALUES
 ('old-a','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','old','test','1',now()-interval '2 days',true),
 ('other-user','00000000-0000-4000-8000-000000000002','gv_adm_c1_2026','other','test','4',now()-interval '1 day',true),
 ('future-a','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','future','test','3',now()+interval '1 day',true);
