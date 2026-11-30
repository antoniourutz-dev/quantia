-- DEC-001: close guest endpoints; preserve admin access and 32-column view contract.
REVOKE EXECUTE ON FUNCTION app.get_public_guest_practice_batch(text,integer,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION app.list_registered_players() FROM PUBLIC, anon;
CREATE OR REPLACE FUNCTION app.list_registered_players()
RETURNS TABLE(username text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role'
     AND NOT (coalesce(app.is_admin(),false) OR coalesce(public.has_quantia_permission('users.manage'),false)) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT ur.username::text
  FROM app.username_registry ur
  JOIN app.user_profiles up ON up.user_id=ur.user_id
  JOIN auth.users au ON au.id=ur.user_id
  WHERE ur.is_current=true AND up.status='active' AND au.deleted_at IS NULL
  ORDER BY ur.username ASC;
END;
$function$;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.preguntas;
CREATE OR REPLACE VIEW app.assignment_scoped_questions AS
SELECT id,numero,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,explicacion,grupo,created_at,updated_at,explicacion_editorial,ley_referencia,temario_pregunta,opposition_id,subject_id,scope_id,curriculum,curriculum_key,general_law_id,general_law_block_id,question_scope_key,subject_key,difficulty,general_law_question_type,dominant_trap_type,language_code,exam_source_key,exam_source_title,exam_source_year,exam_question_scope
FROM public.preguntas q
WHERE (
 (SELECT auth.role())='service_role'
 OR ((SELECT auth.uid()) IS NOT NULL AND (
 (SELECT public.has_quantia_permission('questions.manage') OR public.has_quantia_permission('quality.manage') OR public.has_quantia_permission('statistics.read'))
 OR opposition_id IN (SELECT public.student_allowed_opposition_ids())
 OR (grupo::text='comun' AND (question_scope_key IS NULL OR question_scope_key='common')
 AND curriculum IN (SELECT CASE WHEN o.slug='osakidetza-electromedicina' THEN 'osakidetza_admin' WHEN o.slug=ANY(ARRAY['osakidetza-mantenimiento-instalaciones','osakidetza-tecnico-medio-administracion-y-gestion','osakidetza-tecnico-superior-mantenimiento-instalaciones','osakidetza-tecnico-superior-organizacion']) THEN 'tecnico_superior_administracion_y_gestion' ELSE NULL END FROM public.oppositions o WHERE o.id IN (SELECT public.student_allowed_opposition_ids())))
 )))
AND ((SELECT auth.role())='service_role' OR private_owner_user_id IS NULL OR private_owner_user_id=(SELECT auth.uid()))
AND (question_origin IS DISTINCT FROM 'academy' OR (SELECT auth.role())='service_role'
 OR (audit_status='approved' AND (private_owner_user_id=(SELECT auth.uid()) OR (curriculum_key='gv_adm_c1_2026' AND opposition_id IS NOT NULL AND private_owner_user_id IS NULL))))
AND (COALESCE(NULLIF(TRIM(curriculum_key),''),NULLIF(TRIM(curriculum),''),'')<>'gv_adm_c1_2026' OR (audit_status='approved' AND question_origin IN ('own','academy','official')));
DO $$
BEGIN
IF has_function_privilege('anon','app.list_registered_players()','EXECUTE') OR has_function_privilege('anon','app.get_public_guest_practice_batch(text,integer,text)','EXECUTE') OR has_function_privilege('authenticated','app.get_public_guest_practice_batch(text,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'DEC001 privilege assertion failed'; END IF;
IF has_table_privilege('anon','app.assignment_scoped_questions','SELECT') OR has_table_privilege('authenticated','app.assignment_scoped_questions','SELECT') THEN RAISE EXCEPTION 'DEC001 view privilege assertion failed'; END IF;
IF (SELECT count(*) FROM pg_attribute WHERE attrelid='app.assignment_scoped_questions'::regclass AND attnum>0 AND NOT attisdropped)<>32 THEN RAISE EXCEPTION 'DEC001 view shape assertion failed'; END IF;
END $$;
NOTIFY pgrst, 'reload schema';
