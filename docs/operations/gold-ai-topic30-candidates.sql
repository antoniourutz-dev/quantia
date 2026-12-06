-- Read-only editorial review packet, checked against Oposik on 2026-12-06.
-- The public repo contains no manual text or question bodies. A changed revision
-- or hash produces no candidates; do NOT silently relink to newer content.
-- Run privately. Only an authorized reviewer can register/approve the links and
-- the transfer pair after inspecting the full source and the actual items.
with source as (
 select v.id,v.version,v.body_sha256,substring(v.body_md from 59804 for 3487) excerpt
 from public.study_document_versions v
 join public.study_documents d on d.id=v.document_id and d.kind='manual'
 join public.study_topics t on t.id=d.topic_id and t.topic_number=30
   and t.curriculum_key='gv_adm_c1_2026' and t.status='published'
 where v.id='a40a92bf-59e0-4411-98ee-63b2c3d27715'::uuid and v.version='1.4'
 and v.status='published' and v.body_sha256='b0f96ff29ccf73988cb44dff7bac74e3689d681c53569d9772a7ebe6f6757b34'
), candidates(question_id,transfer_id,retention_id,section_key) as (
 values (9255::bigint,9264::bigint,9271::bigint,'T30-E09-R068'),
        (9264::bigint,9255::bigint,9271::bigint,'T30-E08-R062'),
        (9271::bigint,9255::bigint,9264::bigint,'T30-E08-R065')
), bank as (
 select q.* from public.preguntas q
 join public.study_topics t on t.id=q.study_topic_id and t.topic_number=30 and t.curriculum_key='gv_adm_c1_2026'
 where q.curriculum_key='gv_adm_c1_2026' and q.question_origin='own'
 and q.audit_status='approved' and q.private_owner_user_id is null
 and q.updated_at='2026-12-05 11:04:08.269156+00'::timestamptz
)
select c.question_id,q.updated_at as question_revision,s.id as version_id,s.version,
 'T30 · clasificación de vicios (47.1 y 48.1)' as concept,
 c.section_key,q.ley_referencia,c.transfer_id,a.updated_at as transfer_revision,
 c.retention_id,b.updated_at as retention_revision,
 length(s.excerpt) as excerpt_chars,encode(sha256(convert_to(s.excerpt,'UTF8')),'hex') as excerpt_sha256,
 false as approved
from candidates c join bank q on q.id=c.question_id and q.study_section_key=c.section_key
join bank a on a.id=c.transfer_id join bank b on b.id=c.retention_id cross join source s
where length(s.excerpt)=3487
and encode(sha256(convert_to(s.excerpt,'UTF8')),'hex')='509c336240bd56786bc773e736d12bb8adf877b61fb47ed1694642d1d8a9baf2'
order by c.question_id;
