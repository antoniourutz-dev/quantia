-- Staged operational script. NOT an automatically applied migration.
-- Execute only after preview validation and access tests in an isolated environment.
-- Existing personal-use academy material stays owner-only. Never publish it to other students.
BEGIN;
LOCK TABLE public.preguntas IN SHARE ROW EXCLUSIVE MODE;
-- Existing permissive read policies can otherwise bypass the private-owner rule.
CREATE POLICY c1_private_question_owner_guard ON public.preguntas AS RESTRICTIVE FOR SELECT TO public
USING (private_owner_user_id IS NULL OR private_owner_user_id = (SELECT auth.uid()));
-- Protect private content from client edits that could remove the owner restriction.
CREATE POLICY private_question_update_guard ON public.preguntas AS RESTRICTIVE FOR UPDATE TO public
USING (private_owner_user_id IS NULL) WITH CHECK (private_owner_user_id IS NULL);
CREATE POLICY private_question_insert_guard ON public.preguntas AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (private_owner_user_id IS NULL);
CREATE POLICY private_question_delete_guard ON public.preguntas AS RESTRICTIVE FOR DELETE TO public
USING (private_owner_user_id IS NULL);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.external_question_preview) <> 673
     OR (SELECT count(DISTINCT owner_user_id) FROM public.external_question_preview) <> 1
     OR EXISTS (SELECT 1 FROM public.external_question_preview e LEFT JOIN public.study_topics t
       ON t.curriculum_key='gv_adm_c1_2026' AND t.topic_number=e.topic_number WHERE t.id IS NULL)
  THEN RAISE EXCEPTION 'Unexpected external catalog; abort'; END IF;
END $$;
INSERT INTO public.preguntas
(numero,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,explicacion,explicacion_editorial,
 ley_referencia,temario_pregunta,grupo,opposition_id,curriculum,curriculum_key,question_scope_key,
 language_code,question_origin,origin_item_key,origin_provider,study_topic_id,audit_status,audit_metadata,private_owner_user_id)
SELECT e.original_number,e.question_text,e.option_a,e.option_b,e.option_c,e.option_d,e.answer,e.explanation,e.explanation,
 e.law_reference,'Tema '||t.topic_number||'. '||t.title,'especifico',t.opposition_id,t.curriculum_key,t.curriculum_key,'specific',
 'es','academy',e.origin_item_key,'Opebide',t.id,'approved',
 jsonb_build_object('approval_basis','owner_authorized_equal_validation','source','external_question_preview','independent_review',false),
 e.owner_user_id
FROM public.external_question_preview e JOIN public.study_topics t ON t.curriculum_key='gv_adm_c1_2026' AND t.topic_number=e.topic_number
ON CONFLICT (opposition_id,origin_item_key) WHERE origin_item_key IS NOT NULL DO NOTHING;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.external_question_preview e JOIN public.study_topics t
      ON t.curriculum_key='gv_adm_c1_2026' AND t.topic_number=e.topic_number
      JOIN public.preguntas q ON q.opposition_id=t.opposition_id AND q.origin_item_key=e.origin_item_key
      WHERE q.private_owner_user_id=e.owner_user_id AND q.question_origin='academy' AND q.audit_status='approved'
      AND q.study_topic_id=t.id AND q.pregunta=e.question_text AND q.opcion_a=e.option_a AND q.opcion_b=e.option_b
      AND q.opcion_c=e.option_c AND q.opcion_d=e.option_d AND q.respuesta_correcta=e.answer) <> 673
  THEN RAISE EXCEPTION 'External catalog verification failed'; END IF;
END $$;
-- Deliberate default: rollback. Replace only after access and session persistence
-- tests with owner/non-owner/anonymous accounts and a reviewed release decision.
ROLLBACK;
