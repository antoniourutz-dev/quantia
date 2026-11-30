-- DEC002: preserve study progress across document-version transitions.
CREATE TABLE private.kuantia_study_progress_history (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id uuid NOT NULL,
  version_id uuid NOT NULL,
  progress numeric NOT NULL,
  last_block text,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id,document_id,version_id,updated_at)
);
ALTER TABLE private.kuantia_study_progress_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.kuantia_study_progress_history FROM PUBLIC, anon, authenticated;
CREATE FUNCTION private.kuantia_archive_study_progress() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
 IF OLD.version_id IS DISTINCT FROM NEW.version_id THEN
  INSERT INTO private.kuantia_study_progress_history(user_id,document_id,version_id,progress,last_block,completed_at,updated_at)
  VALUES(OLD.user_id,OLD.document_id,OLD.version_id,OLD.progress,OLD.last_block,OLD.completed_at,OLD.updated_at)
  ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION private.kuantia_archive_study_progress() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER kuantia_archive_study_progress_version
BEFORE UPDATE OF version_id ON public.user_study_progress
FOR EACH ROW EXECUTE FUNCTION private.kuantia_archive_study_progress();

CREATE FUNCTION public.save_user_study_progress(p_document_id uuid,p_version_id uuid,p_progress numeric,p_last_block text DEFAULT NULL,p_completed boolean DEFAULT NULL)
RETURNS public.user_study_progress
LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid(); v_result public.user_study_progress;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE='42501'; END IF;
 IF p_progress IS NULL OR p_progress<0 OR p_progress>1 THEN RAISE EXCEPTION 'invalid_progress' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.study_document_versions v JOIN public.study_documents d ON d.id=v.document_id JOIN public.study_topics t ON t.id=d.topic_id
   WHERE v.id=p_version_id AND d.id=p_document_id AND v.status='published' AND t.status='published') THEN
   RAISE EXCEPTION 'study_version_not_available' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.user_study_progress AS prior (user_id,document_id,version_id,progress,last_block,completed_at,updated_at)
 VALUES(v_user,p_document_id,p_version_id,CASE WHEN p_completed IS TRUE THEN 1 ELSE p_progress END,p_last_block,
   CASE WHEN p_completed IS TRUE THEN clock_timestamp() ELSE NULL END,clock_timestamp())
 ON CONFLICT(user_id,document_id) DO UPDATE SET
   version_id=excluded.version_id,
   progress=CASE WHEN prior.version_id=excluded.version_id THEN greatest(prior.progress,excluded.progress) ELSE excluded.progress END,
   last_block=CASE WHEN prior.version_id=excluded.version_id AND prior.progress>excluded.progress THEN prior.last_block ELSE coalesce(excluded.last_block,CASE WHEN prior.version_id=excluded.version_id THEN prior.last_block END) END,
   completed_at=CASE WHEN p_completed IS FALSE THEN NULL
      WHEN p_completed IS TRUE THEN CASE WHEN prior.version_id=excluded.version_id THEN coalesce(prior.completed_at,excluded.completed_at) ELSE excluded.completed_at END
      WHEN prior.version_id=excluded.version_id THEN prior.completed_at ELSE NULL END,
   updated_at=excluded.updated_at
 RETURNING * INTO v_result;
 RETURN v_result;
END $fn$;
REVOKE ALL ON FUNCTION public.save_user_study_progress(uuid,uuid,numeric,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_user_study_progress(uuid,uuid,numeric,text,boolean) TO authenticated;

NOTIFY pgrst,'reload schema';
