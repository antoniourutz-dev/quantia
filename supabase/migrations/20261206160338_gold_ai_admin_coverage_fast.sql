-- Administrative coverage: parse each published manual once, instead of scanning it for every question.
CREATE OR REPLACE FUNCTION public.gold_ai_admin_coverage(p_actor uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with base as materialized (
 select q.id as question_id,q.study_topic_id,v.id,q.audit_metadata#>>'{gold_families_v1,rule_id}' as rule
 from public.preguntas q
 join public.study_topics t on t.id=q.study_topic_id and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 join public.oppositions o on o.id=t.opposition_id and o.id=q.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.study_documents d on d.topic_id=t.id and d.kind='manual'
 join public.study_document_versions v on v.document_id=d.id and v.status='published'
 where public.gold_ai_admin_owner(p_actor) and q.curriculum_key=t.curriculum_key and q.question_origin='own' and q.audit_status='approved'
   and q.private_owner_user_id is null
   and q.audit_metadata#>>'{gold_families_v1,link_status}'='direct'
   and q.audit_metadata#>>'{gold_families_v1,source_version_id}'=v.id::text
   and q.audit_metadata#>>'{gold_families_v1,rule_id}' ~ '^T[0-9]{2}-E[0-9]{2}-R[0-9]{3}$'
   and length(trim(q.pregunta)) between 1 and 2000 and length(q.pregunta)<=2000
   and length(trim(coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion))) between 10 and 3000
   and length(coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion))<=3000
   and length(trim(q.ley_referencia)) between 1 and 500 and length(q.ley_referencia)<=500
   and length(t.title||' · Manual v'||v.version)<=350
   and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
   and q.opcion_a is not null and q.opcion_b is not null and q.opcion_c is not null and q.opcion_d is not null
   and least(length(trim(q.opcion_a)),length(trim(q.opcion_b)),length(trim(q.opcion_c)),length(trim(q.opcion_d)))>=1
   and greatest(length(q.opcion_a),length(q.opcion_b),length(q.opcion_c),length(q.opcion_d))<=1200
 ), manuals as materialized (
 select v.id,v.body_md,length(v.body_md) as body_length
 from public.study_document_versions v join (select distinct id from base) b on b.id=v.id
 ), lines as materialized (
 select m.id,l.line,l.n,m.body_length,
 (1+coalesce(sum(length(l.line)+1) over(partition by m.id order by l.n rows between unbounded preceding and 1 preceding),0))::int as pos
 from manuals m cross join lateral unnest(string_to_array(m.body_md,chr(10))) with ordinality as l(line,n)
 ), anchors as materialized (
 select l.id,l.pos,l.pos+length(l.line)+1 as start_pos,l.body_length,
 (a.rule)[1] as rule, length(substring(l.line from '^#{1,6}')) as depth
 from lines l cross join lateral regexp_matches(l.line,'<a id="(T[0-9]{2}-E[0-9]{2}-R[0-9]{3})"></a>','g') a(rule)
 ), unique_anchors as materialized (
 select id,rule,min(start_pos) as start_pos,min(depth) as depth,min(body_length) as body_length
 from anchors group by id,rule having count(*)=1
 ), headings as materialized (
 select id,pos,length(substring(line from '^#{1,6}')) as depth
 from lines where line ~ '^#{1,6}[ \t]+'
 ), bounds as materialized (
 select a.id,a.rule,a.start_pos,
 coalesce((select min(h.pos) from headings h where h.id=a.id and h.pos>a.start_pos and h.depth<=a.depth),a.body_length+1) as end_pos
 from unique_anchors a where a.depth between 1 and 6 and a.start_pos<=a.body_length+1
 ), parts as materialized (
 select b.id,b.rule,btrim(substring(m.body_md from b.start_pos for b.end_pos-b.start_pos),E' \\n\\r\\t') as part
 from bounds b join manuals m on m.id=b.id
 ), valid_rules as materialized (
 select id,rule from parts where length(part) between 30 and 12500
 ), eligible as materialized (
 select b.question_id,b.study_topic_id from base b join valid_rules v on v.id=b.id and v.rule=b.rule
 group by b.question_id,b.study_topic_id having count(*)=1
 ), bank as materialized (
 select q.question_origin from public.preguntas q
 where public.gold_ai_admin_owner(p_actor)
 and q.curriculum_key='gv_adm_c1_2026' and q.audit_status='approved'
 and q.private_owner_user_id is null and q.question_origin in ('own','academy')
 )
 select case when public.gold_ai_admin_owner(p_actor) then jsonb_build_object(
 'enabled',(select expansion_enabled from public.gold_ai_pilot_control where singleton),
 'own',(select count(*) from bank where question_origin='own'),
 'academy',(select count(*) from bank where question_origin='academy'),
 'eligible',(select count(*) from eligible),
 'topics',(select count(distinct study_topic_id) from eligible),
 'missing',(select count(*) from bank where question_origin='own')-(select count(*) from eligible)
 ) else null end

$function$;
revoke all on function public.gold_ai_admin_coverage(uuid) from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_admin_coverage(uuid) to service_role;
