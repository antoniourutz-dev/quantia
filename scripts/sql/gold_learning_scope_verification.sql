-- Read-only checks after applying both GOLD migrations.
-- Run as the database operator; these helpers intentionally have no client ACL.
BEGIN READ ONLY;
with fixtures(label, body_md, anchor, expected) as (
 values
 ('atx',E'# Regla <a id="T01-E01-R001"></a>','T01-E01-R001',true),
 ('atx-six',E'###### Regla <a id="T01-E01-R001"></a>','T01-E01-R001',true),
 ('bold',E'**Regla** <a id="T24-E01-R001"></a>','T24-E01-R001',true),
 ('bold-code',E'**Regla** <a id="T24-E01-R001"></a> \`R001\`','T24-E01-R001',true),
 ('bold-wrong-code',E'**Regla** <a id="T24-E01-R001"></a> \`R002\`','T24-E01-R001',false),
 ('crlf',E'Preámbulo\r\n**Regla** <a id="T24-E01-R001"></a>\r\nTexto','T24-E01-R001',true),
 ('duplicate',E'# Regla <a id="T01-E01-R001"></a>\n<a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('prose',E'Regla ordinaria <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bold-prefix',E'Antes **Regla** <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bold-suffix',E'**Regla** <a id="T01-E01-R001"></a> después','T01-E01-R001',false),
 ('bold-empty',E'**   ** <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bold-tab-empty',E'**\t** <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bold-nbsp-empty',E'**\u00a0** <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bold-html',E'**<b>Regla</b>** <a id="T01-E01-R001"></a>','T01-E01-R001',false),
 ('bad-id',E'# Regla <a id="T1-E01-R001"></a>','T1-E01-R001',false),
 ('nonempty-anchor',E'**Regla** <a id="T01-E01-R001">algo</a>','T01-E01-R001',false),
 ('atx-nbsp',E'#\u00a0Regla <a id="T01-E01-R001"></a>','T01-E01-R001',true),
 ('atx-nel',E'#\u0085Regla <a id="T01-E01-R001"></a>','T01-E01-R001',false)
), checked AS (
 SELECT f.*,private.gold_manual_anchor_exists_v1(body_md,anchor) actual
 FROM fixtures f
)
SELECT count(*) AS cases,count(*) FILTER(WHERE actual=expected) AS passed,
 coalesce(jsonb_agg(to_jsonb(c)-'body_md') FILTER(WHERE actual IS DISTINCT FROM expected),'[]'::jsonb) AS failures
FROM checked c;

SELECT jsonb_build_object(
 'pilot_gate_unchanged',md5(pg_get_functiondef('private.gold_pilot_allowed_v1()'::regprocedure))='901e2d944f97417027d25271a451b15c',
 'global_enabled',(SELECT enabled FROM public.kuantia_feature_flags WHERE feature_key='gold_learning'),
 'enabled_grants',(SELECT count(*) FROM public.kuantia_feature_grants WHERE feature_key='gold_learning' AND enabled),
 'authenticated_can_call_parser',has_function_privilege('authenticated','private.gold_manual_anchors_v1(text)','EXECUTE'),
 'anon_can_call_parser',has_function_privilege('anon','private.gold_manual_anchors_v1(text)','EXECUTE'),
 'authenticated_can_call_anchor_helper',has_function_privilege('authenticated','private.gold_manual_anchor_exists_v1(text,text)','EXECUTE'),
 'anon_can_call_anchor_helper',has_function_privilege('anon','private.gold_manual_anchor_exists_v1(text,text)','EXECUTE'),
 'journey_constraint',(SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='gold_learning_internal.journeys'::regclass AND conname='journeys_check'),
 'training_view_security_invoker',(SELECT 'security_invoker=true'=ANY(reloptions) FROM pg_class WHERE oid='public.gold_training_questions_v1'::regclass),
 'training_view_has_limit',pg_get_viewdef('public.gold_training_questions_v1'::regclass,true) ~* '\mLIMIT\M'
) AS policy_checks;
ROLLBACK;
