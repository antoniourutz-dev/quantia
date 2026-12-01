-- LE-03.2 staging-only API contract, after learning_memory_candidate.sql.
begin;
alter table learning_private.activity_catalog add column prompt text not null default '';
alter table learning_private.activity_catalog add column option_labels jsonb not null default '{}'::jsonb;
-- Restrict session validation to a service-only invoker function.
grant usage on schema auth to service_role;
grant select(id,user_id,not_after) on auth.sessions to service_role;
create function public.learning_memory_session_active(p_user uuid,p_session uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()));
$$;
create function public.learning_memory_catalog_for(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('catalogId',c.id,'atlasVersionId',c.atlas_version_id,'ref',
 jsonb_build_object('id',c.activity_id,'version',c.activity_version,'kind',c.kind,'assessment',c.assessment,'pool',c.pool,
 'concept',jsonb_build_object('curriculum',t.curriculum_key,'topic',t.code,'manualVersionId',c.manual_version_id,'atlasVersion',av.version,'anchor',c.anchor,'conceptId',c.concept_id))) order by c.id),'[]'::jsonb)
 from learning_private.activity_catalog c join public.study_topics t on t.id=c.topic_id join public.study_document_versions av on av.id=c.atlas_version_id
 where learning_private.allowed_activity(p_user,c.id);
$$;
-- Recording exposure and serving the question are one server-side operation.
create function public.learning_memory_open_content(p_user uuid,p_activity uuid,p_attempt uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.learning_memory_attempts; c learning_private.activity_catalog;
begin
 r:=public.learning_memory_open(p_user,p_activity,p_attempt);
 select * into c from learning_private.activity_catalog where id=r.catalog_id;
 return jsonb_build_object('attempt',to_jsonb(r),'prompt',c.prompt,
 'options',(select jsonb_agg(jsonb_build_object('id',o,'label',c.option_labels->>o) order by ord) from unnest(c.options) with ordinality as x(o,ord)));
end $$;
revoke all on function public.learning_memory_session_active(uuid,uuid),public.learning_memory_catalog_for(uuid),public.learning_memory_open_content(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.learning_memory_session_active(uuid,uuid),public.learning_memory_catalog_for(uuid),public.learning_memory_open_content(uuid,uuid,uuid) to service_role;
commit;
