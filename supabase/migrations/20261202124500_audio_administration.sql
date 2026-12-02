begin;
-- Reuse the existing global editorial catalogue permission. No learner write access.
grant insert on public.study_audio_episodes,public.study_audio_topic_links to authenticated;
grant update(status) on public.study_audio_episodes to authenticated;
create policy audio_admin_read on public.study_audio_episodes for select to authenticated using ((select public.has_quantia_permission('catalogs.manage')));
create policy audio_admin_links_read on public.study_audio_topic_links for select to authenticated using ((select public.has_quantia_permission('catalogs.manage')));
create policy audio_admin_draft_insert on public.study_audio_episodes for insert to authenticated with check ((select public.has_quantia_permission('catalogs.manage')) and status='draft');
create policy audio_admin_status_update on public.study_audio_episodes for update to authenticated using ((select public.has_quantia_permission('catalogs.manage'))) with check ((select public.has_quantia_permission('catalogs.manage')));
create policy audio_admin_links_insert on public.study_audio_topic_links for insert to authenticated with check ((select public.has_quantia_permission('catalogs.manage')) and exists(select 1 from public.study_topics t where t.id=study_audio_topic_links.topic_id));
-- Avoid a circular RLS policy (episodes -> links -> episodes). Validate the draft in a separate trigger instead.
create function public.guard_audio_link_insert() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.study_audio_episodes a where a.id=new.episode_id and a.status='draft') then raise exception 'Solo se pueden asociar episodios en borrador'; end if;
 return new;
end $$;
create trigger guard_audio_link_insert before insert on public.study_audio_topic_links for each row execute function public.guard_audio_link_insert();
revoke all on function public.guard_audio_link_insert() from public,anon;
create policy audio_admin_bucket_read on storage.buckets for select to authenticated using (id='kuantia-audio' and (select public.has_quantia_permission('catalogs.manage')));
create policy audio_admin_storage_read on storage.objects for select to authenticated using (bucket_id='kuantia-audio' and (select public.has_quantia_permission('catalogs.manage')));
create policy audio_admin_storage_insert on storage.objects for insert to authenticated with check (
 bucket_id='kuantia-audio' and (select public.has_quantia_permission('catalogs.manage')) and exists(
 select 1 from public.study_audio_episodes e where e.object_path=storage.objects.name and e.status='draft'
 ));
create function public.admin_register_audio_draft(p_topic uuid,p_title text,p_number integer,p_version integer,p_path text,p_duration integer,p_size bigint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
 if not public.has_quantia_permission('catalogs.manage') then raise exception 'Sin permiso de gestión de catálogos'; end if;
 if not exists(select 1 from public.study_topics t where t.id=p_topic) then raise exception 'Tema no accesible'; end if;
 if p_number not between 1 and 999 or p_version not between 1 and 999 or p_duration<=0 or p_size not between 1 and 50000000 or p_path !~ '^[a-z0-9-]+/tema-[0-9]+/[0-9]+-[a-z0-9-]+-v[0-9]+[.](m4a|mp3)$' then raise exception 'Datos de episodio no válidos'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_topic::text,0));
 if exists(select 1 from public.study_audio_episodes a join public.study_audio_topic_links l on l.episode_id=a.id where l.topic_id=p_topic and a.episode_number=p_number and a.version=p_version) then raise exception 'Ya existe este número y versión en el tema'; end if;
 insert into public.study_audio_episodes(title,episode_number,version,object_path,duration_seconds,size_bytes,status) values (btrim(p_title),p_number,p_version,p_path,p_duration,p_size,'draft') returning id into v_id;
 insert into public.study_audio_topic_links(episode_id,topic_id) values(v_id,p_topic);
 return v_id;
end $$;
-- Applies also to direct table updates, not only the UI.
create function public.guard_audio_publication() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status='published' and old.status is distinct from new.status then
   if not exists(select 1 from public.study_audio_topic_links l join public.study_topics t on t.id=l.topic_id where l.episode_id=new.id and t.status='published') then raise exception 'Vincula un tema publicado'; end if;
   if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='kuantia-audio' and not b.public and o.name=new.object_path and (o.metadata->>'size')::bigint=new.size_bytes and o.metadata->>'mimetype' in ('audio/mp4','audio/mpeg','audio/x-m4a','audio/m4a','application/mp4','video/mp4')) then raise exception 'Falta el audio privado o el tamaño/formato no coincide'; end if;
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('kuantia-audio-publication',0));
   if exists(select 1 from public.study_audio_episodes a join public.study_audio_topic_links l on l.episode_id=a.id join public.study_audio_topic_links n on n.topic_id=l.topic_id where n.episode_id=new.id and a.id<>new.id and a.episode_number=new.episode_number and a.status='published') then raise exception 'Retira la versión publicada anterior antes de publicar esta'; end if;
 end if;
 return new;
end $$;
create trigger guard_audio_publication before update of status on public.study_audio_episodes for each row execute function public.guard_audio_publication();
create function public.admin_set_audio_status(p_episode uuid,p_status text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.has_quantia_permission('catalogs.manage') then raise exception 'Sin permiso de gestión de catálogos'; end if;
 if p_status not in ('published','retired') then raise exception 'Estado inválido'; end if;
 update public.study_audio_episodes set status=p_status where id=p_episode;
 if not found then raise exception 'Episodio no encontrado'; end if;
end $$;
revoke all on function public.admin_register_audio_draft(uuid,text,integer,integer,text,integer,bigint),public.admin_set_audio_status(uuid,text),public.guard_audio_publication() from public,anon;
grant execute on function public.admin_register_audio_draft(uuid,text,integer,integer,text,integer,bigint),public.admin_set_audio_status(uuid,text) to authenticated;
commit;
