-- APRENDIZAJE-02 | Editorial coverage audit (read-only).
-- Run in an authorized SQL editor, not in the browser or a student endpoint.
-- Change the four input values for another curriculum/topic with a GOLD map.
-- This query counts documented links, NOT student mastery, legal approval,
-- or availability in the training/assessment pool. No question text or user
-- data is returned. It never writes to the canonical bank or activates GOLD.
with params(curriculum_key, topic_number, map_version, scope_version) as (
  values ('gv_adm_c1_2026', 30, 'GOLD-MAP-0.5.0', 'GOLD-SCOPE-0.5.0')
), target as (
  select t.id,t.opposition_id,t.topic_number,t.curriculum_key,p.map_version,p.scope_version
  from public.study_topics t join params p using(curriculum_key,topic_number)
), map_rows as (
  select m.*, v.id as published_version_id, v.body_sha256 as actual_sha,
         d.id as verified_manual_document_id,
         regexp_split_to_array(v.body_md,E'\n') as lines
  from private.gold_knowledge_map m join target t
    on (m.opposition_id,m.topic_id,m.map_version)=(t.opposition_id,t.id,t.map_version)
  left join public.study_document_versions v on v.id=m.source_version_id and v.status='published'
  left join public.study_documents d on d.id=v.document_id and d.topic_id=t.id and d.kind='manual'
), source_check as (
  select m.*,
    coalesce(verified_manual_document_id is not null and published_version_id=source_version_id and actual_sha=source_sha256
      and source_line_start>=1 and source_line_end>=source_line_start
      and source_line_end<=cardinality(lines)
      and array_to_string(lines[source_line_start:source_line_end],E'\n')=source_block
      and strpos(source_block,'<a id="'||rule_id||'"></a>')>0,false) as verified
  from map_rows m
), objectives as (
  select o.objective_id,o.rule_id,m.epigraph_key,o.objective,o.reference_text,
         o.evidence_type,o.status as editorial_status,m.verified,
         coalesce(s.classification,'missing') as scope_class,
         coalesce(s.review_status,'missing') as scope_review
  from private.gold_knowledge_objectives o join source_check m using(map_version,opposition_id,rule_id)
  join target t on (m.topic_id,m.opposition_id)=(t.id,t.opposition_id)
  left join private.gold_scope_audit s on (s.scope_version,s.map_version,s.opposition_id,s.objective_id)
    =(t.scope_version,t.map_version,t.opposition_id,o.objective_id)
), bank as (
  select p.id,p.question_origin,p.audit_metadata->'gold_families_v1' as g
  from public.preguntas p join target t on p.study_topic_id=t.id and p.curriculum_key=t.curriculum_key
  where p.audit_status='approved' and p.private_owner_user_id is null
), metadata as (
  select b.*,exists(select 1 from source_check m
     where m.verified and m.map_version=b.g->>'map_version'
       and m.source_version_id::text=b.g->>'source_version_id') as current_source,
    coalesce(b.g->>'theoretical_pool_eligible','true')='true'
      and jsonb_typeof(b.g->'case_memberships') is distinct from 'array' as theory_classified
  from bank b
), links as (
  select q.id,q.g->>'rule_id' as rule_id,q.g->>'canonical_family_key' as family,
         q.theory_classified,j.value as objective_id,'full' as kind
  from metadata q cross join lateral jsonb_array_elements_text(
    case when jsonb_typeof(q.g->'objective_ids')='array' then q.g->'objective_ids' else '[]'::jsonb end) j
  where q.current_source and q.g->>'link_status'='direct'
  union all
  select q.id,q.g->>'rule_id',q.g->>'canonical_family_key',q.theory_classified,j.value->>'objective_id','partial'
  from metadata q cross join lateral jsonb_array_elements(
    case when jsonb_typeof(q.g->'objective_partial_links')='array' then q.g->'objective_partial_links' else '[]'::jsonb end) j
  where q.current_source and q.g->>'link_status' in ('direct','partial')
), integrity as (
  select count(*) as link_rows,
    count(*) filter(where o.objective_id is null) as orphan_links,
    count(*) filter(where l.kind='full' and l.rule_id is distinct from o.rule_id) as full_rule_mismatch
  from links l left join objectives o using(objective_id)
), coverage as (
  select o.*,count(distinct l.id) filter(where kind='full') as full_any,
    count(distinct l.id) filter(where kind='partial') as partial_any,
    count(distinct l.id) filter(where kind='full' and theory_classified) as full_theory,
    count(distinct l.id) filter(where kind='partial' and theory_classified) as partial_theory,
    count(distinct l.family) filter(where kind='full' and theory_classified) as full_theory_families
  from objectives o left join links l
    on o.verified and o.objective_id=l.objective_id
      and (l.kind='partial' or l.rule_id=o.rule_id)
  group by o.objective_id,o.rule_id,o.epigraph_key,o.objective,o.reference_text,
    o.evidence_type,o.editorial_status,o.verified,o.scope_class,o.scope_review
), summary as (
  select epigraph_key,count(*) as objectives,
    count(*) filter(where verified) as source_verified,
    count(*) filter(where full_any>0) as full_any,
    count(*) filter(where full_any=0 and partial_any>0) as partial_only_any,
    count(*) filter(where full_any=0 and partial_any=0) as no_recorded_link_any,
    count(*) filter(where full_theory>0) as full_theory,
    count(*) filter(where full_theory=0 and partial_theory>0) as partial_only_theory,
    count(*) filter(where full_theory=0 and partial_theory=0) as no_recorded_link_theory,
    count(*) filter(where full_theory_families>=2) as multiple_full_theory_families
  from coverage group by grouping sets((epigraph_key),())
)
select
  (select count(*) from target) as topic_matches,
  (select count(*) from source_check) as rules,
  (select count(*) from source_check where verified) as verified_rules,
  (select count(*) from metadata) as approved_shared_questions,
  (select count(*) from metadata where current_source) as current_metadata_questions,
  (select count(*) from metadata where current_source and jsonb_typeof(g->'objective_ids')='array') as objective_contract_questions,
  (select count(*) from metadata where current_source and jsonb_typeof(g->'objective_ids') is distinct from 'array') as legacy_family_only_questions,
  (select count(distinct g->>'canonical_family_key') from metadata where current_source) as recorded_families,
  (select count(*) from metadata where current_source and g->>'link_status'='direct') as direct_questions,
  (select count(*) from metadata where current_source and g->>'link_status'='partial') as partial_questions,
  (select count(*) from metadata where current_source and g->>'link_status'='unresolved') as unresolved_questions,
  (select count(*) from metadata where current_source and not theory_classified) as excluded_from_theory_classification,
  (select to_jsonb(i) from integrity i) as link_integrity,
  (select jsonb_agg(to_jsonb(s) order by s.epigraph_key nulls last) from summary s) as coverage_by_epigraph,
  (select jsonb_agg(to_jsonb(c) order by c.objective_id) from coverage c) as objective_catalog;
