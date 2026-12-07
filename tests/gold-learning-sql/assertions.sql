-- Run after the actual candidate function definitions in the SAME isolated transaction.
CREATE FUNCTION public.gold_journey_v1(p_action text DEFAULT 'get',p_journey_id uuid DEFAULT NULL,p_focus_id bigint DEFAULT NULL,p_question_ids bigint[] DEFAULT NULL,p_origins text[] DEFAULT NULL,p_reviewed boolean DEFAULT false)
 RETURNS jsonb LANGUAGE sql SET search_path TO '' AS $$
 SELECT gold_learning_internal.journey(p_action,p_journey_id,p_focus_id,p_question_ids,p_origins,p_reviewed)
$$;
REVOKE ALL ON FUNCTION gold_learning_internal.section_block(bigint,text,uuid,text,text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION gold_learning_internal.journey(text,uuid,bigint,bigint[],text[],boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gold_journey_v1(text,uuid,bigint,bigint[],text[],boolean) FROM PUBLIC;
GRANT USAGE ON SCHEMA gold_learning_internal TO authenticated;
GRANT EXECUTE ON FUNCTION gold_learning_internal.journey(text,uuid,bigint,bigint[],text[],boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.gold_journey_v1(text,uuid,bigint,bigint[],text[],boolean) TO authenticated;
DO $$
DECLARE
 u uuid:='00000000-0000-4000-8000-000000000001';
 v uuid:='00000000-0000-4000-8000-000000000002';
 manual uuid:='00000000-0000-4000-8000-000000000012';
 origins text[]:=ARRAY['own'];
 first_id uuid; second_id uuid; session uuid;
 r jsonb; assigned bigint[]; focus_ids bigint[];
BEGIN
 IF has_function_privilege('authenticated','gold_learning_internal.section_block(bigint,text,uuid,text,text[])','execute')
 OR has_function_privilege('anon','public.gold_journey_v1(text,uuid,bigint,bigint[],text[],boolean)','execute') THEN
   RAISE EXCEPTION 'Unexpected direct access to private selector or anonymous RPC';
 END IF;
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 SELECT question_ids INTO assigned FROM gold_learning_internal.section_block(3,'A',manual,'T04-E03-R011',origins);
 IF assigned IS DISTINCT FROM ARRAY[4,5,6,7,3]::bigint[] THEN RAISE EXCEPTION 'Initial assignment: %',assigned; END IF;
 r:=public.gold_journey_v1('begin_study_section',NULL,3,NULL,origins,false);
 first_id:=(r->'journey'->>'id')::uuid;
 IF first_id IS NULL THEN RAISE EXCEPTION 'No first journey'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v::text,true);
 r:=public.gold_journey_v1('get',NULL,NULL,NULL,origins,false);
 IF r->'journey' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Other user can see first journey'; END IF;
 BEGIN
   PERFORM public.gold_journey_v1('review',first_id,NULL,NULL,origins,true);
   RAISE EXCEPTION 'Other user can modify first journey';
 EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
 END;
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 r:=public.gold_journey_v1('review',first_id,NULL,NULL,origins,true);
 r:=public.gold_journey_v1('launch_section',first_id,NULL,NULL,origins,false);
 session:=(r->'journey'->>'session_id')::uuid;
 IF session IS NULL THEN RAISE EXCEPTION 'No issued session'; END IF;
 r:=public.gold_journey_v1('launch_section',first_id,NULL,NULL,origins,false);
 IF (r->'journey'->>'session_id')::uuid IS DISTINCT FROM session THEN RAISE EXCEPTION 'Resume changed issued session'; END IF;
 INSERT INTO app.practice_sessions VALUES(session,u,'gv_adm_c1_2026','custom','GOLD-LEARNING · Comprobación dirigida',now(),5,5);
 INSERT INTO app.question_attempt_events(session_id,user_id,curriculum,question_id,selected_option,answered_at)
 SELECT session,u,'gv_adm_c1_2026',q::text,CASE WHEN q=4 THEN 'b' ELSE 'a' END,now() FROM unnest(assigned) q;
 INSERT INTO public.user_question_activity
 SELECT 'round1-'||q,u,'gv_adm_c1_2026',session::text,'test',q::text,now(),q<>4 FROM unnest(assigned) q;
 r:=public.gold_journey_v1('get',NULL,NULL,NULL,origins,false);
 IF r->'journey'->>'phase' IS DISTINCT FROM 'feedback' OR (r->'journey'->>'correct_count')::int IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'Feedback did not reflect committed answers: %',r; END IF;
 r:=public.gold_journey_v1('advance',first_id,NULL,NULL,origins,false);
 second_id:=(r->'journey'->>'id')::uuid;
 SELECT question_ids,focus_question_ids INTO assigned,focus_ids FROM gold_learning_internal.journeys WHERE id=second_id;
 IF second_id IS NULL OR second_id=first_id OR (r->'journey'->>'round')::int<>2 OR (r->'journey'->>'focus_question_id')::int<>4 THEN RAISE EXCEPTION 'Round 2 did not retarget failed complement'; END IF;
 IF cardinality(assigned)<>3 OR NOT (4=ANY(assigned)) OR cardinality(focus_ids)>3 OR assigned && ARRAY[1,2,3,5,6,7,9,10,11]::bigint[] THEN RAISE EXCEPTION 'Second round repeats correct/unauthorized items or violates focus cap: % / %',assigned,focus_ids; END IF;
 r:=public.gold_journey_v1('review',second_id,NULL,NULL,origins,true);
 r:=public.gold_journey_v1('launch_section',second_id,NULL,NULL,origins,false);
 IF (SELECT question_ids FROM gold_learning_internal.journeys WHERE id=second_id) IS DISTINCT FROM assigned THEN RAISE EXCEPTION 'Launch regenerated targeted round'; END IF;
 session:=(r->'journey'->>'session_id')::uuid;
 INSERT INTO app.practice_sessions VALUES(session,u,'gv_adm_c1_2026','custom','GOLD-LEARNING · Comprobación dirigida',now(),cardinality(assigned),cardinality(assigned));
 INSERT INTO app.question_attempt_events(session_id,user_id,curriculum,question_id,selected_option,answered_at)
 SELECT session,u,'gv_adm_c1_2026',q::text,'a',now() FROM unnest(assigned) q;
 r:=public.gold_journey_v1('get',NULL,NULL,NULL,origins,false);
 IF (r->'journey'->>'correct_count')::int IS DISTINCT FROM cardinality(assigned) THEN RAISE EXCEPTION 'Round 2 score invalid'; END IF;
 r:=public.gold_journey_v1('advance',second_id,NULL,NULL,origins,false);
 IF r->'journey' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Unexpected third round'; END IF;
 -- Reproduce a successful focus that has another independent unit in a
 -- different manual anchor. The existing future revisit date is not a pass.
 INSERT INTO public.preguntas(id,study_topic_id,question_origin,respuesta_correcta,audit_metadata,eligible)
 SELECT 16,study_topic_id,question_origin,respuesta_correcta,
   jsonb_set(audit_metadata,'{gold_families_v1,rule_id}','"T04-E03-R012"'::jsonb),true
 FROM public.preguntas WHERE id=5;
 INSERT INTO gold_learning_internal.journeys(user_id,kind,phase,focus_question_id,family,topic_number,manual_version_id,manual_anchor,question_ids,focus_question_ids,round,correct_count,answered_count,evidence,revisit_after,closed_at)
 VALUES(u,'focus','closed',5,'C',4,manual,'T04-E03-R011',ARRAY[5]::bigint[],ARRAY[5]::bigint[],1,1,1,'[{"question_id":"5","correct":true}]',now()+interval '7 days',now());
 SELECT question_ids INTO assigned FROM gold_learning_internal.section_block(10,'Z10',manual,'T04-E03-R012',origins);
 IF assigned IS DISTINCT FROM ARRAY[16,10]::bigint[] THEN RAISE EXCEPTION 'Successful earlier focus blocked an independent unit: %',assigned; END IF;
 UPDATE private.qa_grants SET enabled=false WHERE user_id=u;
 BEGIN
   PERFORM public.gold_journey_v1('get',NULL,NULL,NULL,origins,false);
   RAISE EXCEPTION 'Revoked account retained access';
 EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
 END;
 RAISE NOTICE 'PASS: owner isolation, independent units, exclusions, resume, real scored feedback, targeted round two, no third round and revocation';
END $$;
