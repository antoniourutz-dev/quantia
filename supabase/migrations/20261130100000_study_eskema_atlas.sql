-- OPE ESKEMA: extend the existing versioned study material, preserving its RLS.
-- Additive migration only. No content is imported or published by this migration.
alter table public.study_documents drop constraint study_documents_kind_check;
alter table public.study_documents add constraint study_documents_kind_check
  check (kind in ('manual','repaso','cuaderno','soluciones','errores','glosario','eskema'));

alter table public.study_document_versions
  add column body_json jsonb,
  add constraint study_document_versions_body_json_shape check (
    body_json is null or (
      jsonb_typeof(body_json) = 'object'
      and octet_length(body_json::text) <= 600000
      and (body_json->>'schema_version' in ('1.0.0','1.1.0','1.2.0')) is true
      and (jsonb_typeof(body_json->'sheets') = 'array') is true
      and (body_json->>'atlas_version' = version) is true
    )
  );

comment on column public.study_document_versions.body_json is
  'Immutable structured study atlas; body_md remains the accessible textual fallback. Row status controls publication.';

create function public.guard_study_atlas_payload() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  target_kind text;
  target_topic uuid;
  target_code text;
begin
  if tg_op = 'UPDATE' then
    if new.body_json is distinct from old.body_json then
      raise exception 'Study atlas payload is immutable: create a new version';
    end if;
    return new;
  end if;

  select d.kind, t.id, t.code into target_kind, target_topic, target_code
    from public.study_documents d join public.study_topics t on t.id = d.topic_id
    where d.id = new.document_id;

  if new.body_json is null then
    -- Allow the existing Markdown renderer as a fallback for an eskema draft.
    return new;
  end if;
  if target_kind is distinct from 'eskema'
     or new.body_json->>'topic_id' is distinct from target_topic::text
     or new.body_json->>'topic_code' is distinct from target_code then
    raise exception 'Atlas payload does not match its study document';
  end if;

  if not exists (
    select 1 from public.study_documents m
    join public.study_document_versions v on v.document_id = m.id
    where m.topic_id = target_topic and m.kind = 'manual'
      and m.id::text = new.body_json #>> '{source,document_id}'
      and v.id::text = new.body_json #>> '{source,version_id}'
      and v.version = new.body_json #>> '{source,version}'
      and v.body_sha256 = new.body_json #>> '{source,body_sha256}'
  ) then
    raise exception 'Atlas source must identify a real version of the same topic manual';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_study_atlas_payload() from public, anon, authenticated;
create trigger guard_study_atlas_payload before insert or update on public.study_document_versions
for each row execute function public.guard_study_atlas_payload();

-- Rollback: do not drop the JSON column while atlas versions exist.
-- Prefer a forward rollback: retire affected versions and hide the entry. Preserve annotations and progress.
-- The pre-existing policies continue controlling row access; no new public grants.
