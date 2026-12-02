-- Audio catalogue, access inherited from existing study_topics RLS.
-- Storage objects are created through Storage API/dashboard, never by writing storage.objects.
-- The bucket remains private; no student upload/update/delete rights.
begin;
create table public.study_audio_episodes (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title))>0),
 episode_number integer not null check(episode_number>0),
 version integer not null default 1 check(version>0),
 object_path text not null unique check(object_path ~ '^[A-Za-z0-9/_-]+[.](m4a|mp3)),
 duration_seconds integer not null check(duration_seconds>0),
 size_bytes bigint not null check(size_bytes>0 and size_bytes<=52428800),
 status text not null default 'draft' check(status in ('draft','published','retired')),
 created_at timestamptz not null default now()
);
create table public.study_audio_topic_links (
 episode_id uuid not null references public.study_audio_episodes(id) on delete cascade,
 topic_id uuid not null references public.study_topics(id) on delete cascade,
 primary key(episode_id,topic_id)
);
create index study_audio_topic_links_topic_idx on public.study_audio_topic_links(topic_id);
create table public.user_audio_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 episode_id uuid not null references public.study_audio_episodes(id) on delete cascade,
 position_seconds integer not null check(position_seconds>=0),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(user_id,episode_id)
);
create index user_audio_progress_episode_idx on public.user_audio_progress(episode_id);
alter table public.study_audio_episodes enable row level security;
alter table public.study_audio_topic_links enable row level security;
alter table public.user_audio_progress enable row level security;
revoke all on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress from public,anon,authenticated;
grant select on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress to authenticated;
grant select,insert,update,delete on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress to service_role;
grant insert,update on public.user_audio_progress to authenticated;
create policy study_audio_links_read on public.study_audio_topic_links for select to authenticated using (
 exists(select 1 from public.study_topics t where t.id=study_audio_topic_links.topic_id)
);
create policy study_audio_episodes_read on public.study_audio_episodes for select to authenticated using (
 status='published' and exists(select 1 from public.study_audio_topic_links l where l.episode_id=study_audio_episodes.id)
);
create policy kuantia_audio_read on storage.objects for select to authenticated using (
 bucket_id='kuantia-audio' and exists(select 1 from public.study_audio_episodes a where a.object_path=storage.objects.name)
);
create policy user_audio_progress_read on public.user_audio_progress for select to authenticated using (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id)
);
create policy user_audio_progress_insert on public.user_audio_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id and user_audio_progress.position_seconds<=e.duration_seconds+1)
);
create policy user_audio_progress_update on public.user_audio_progress for update to authenticated using (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id)
) with check (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id and user_audio_progress.position_seconds<=e.duration_seconds+1)
);
-- Invoker rights: no bypass of RLS; identity comes from the authenticated session.
create function public.save_study_audio_progress(p_episode uuid,p_position integer,p_completed boolean,p_updated_at timestamptz)
returns void language sql security invoker set search_path='' as $$
 insert into public.user_audio_progress(user_id,episode_id,position_seconds,completed,updated_at)
 values ((select auth.uid()),p_episode,p_position,p_completed,least(p_updated_at,now()))
 on conflict(user_id,episode_id) do update set position_seconds=excluded.position_seconds,completed=excluded.completed,updated_at=excluded.updated_at
 where public.user_audio_progress.updated_at<=excluded.updated_at;
$$;
revoke all on function public.save_study_audio_progress(uuid,integer,boolean,timestamptz) from public,anon;
grant execute on function public.save_study_audio_progress(uuid,integer,boolean,timestamptz) to authenticated;
-- Register only uploaded objects with matching sizes and a known topic. Fail closed if any are missing.
-- Production audio bytes are not copied automatically to a separate Supabase development branch.
commit;
),
 duration_seconds integer not null check(duration_seconds>0),
 size_bytes bigint not null check(size_bytes>0 and size_bytes<=52428800),
 status text not null default 'draft' check(status in ('draft','published','retired')),
 created_at timestamptz not null default now()
);
create table public.study_audio_topic_links (
 episode_id uuid not null references public.study_audio_episodes(id) on delete cascade,
 topic_id uuid not null references public.study_topics(id) on delete cascade,
 primary key(episode_id,topic_id)
);
create index study_audio_topic_links_topic_idx on public.study_audio_topic_links(topic_id);
create table public.user_audio_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 episode_id uuid not null references public.study_audio_episodes(id) on delete cascade,
 position_seconds integer not null check(position_seconds>=0),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(user_id,episode_id)
);
create index user_audio_progress_episode_idx on public.user_audio_progress(episode_id);
alter table public.study_audio_episodes enable row level security;
alter table public.study_audio_topic_links enable row level security;
alter table public.user_audio_progress enable row level security;
revoke all on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress from public,anon,authenticated;
grant select on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress to authenticated;
grant select,insert,update,delete on public.study_audio_episodes,public.study_audio_topic_links,public.user_audio_progress to service_role;
grant insert,update on public.user_audio_progress to authenticated;
create policy study_audio_links_read on public.study_audio_topic_links for select to authenticated using (
 exists(select 1 from public.study_topics t where t.id=topic_id)
);
create policy study_audio_episodes_read on public.study_audio_episodes for select to authenticated using (
 status='published' and exists(select 1 from public.study_audio_topic_links l where l.episode_id=id)
);
create policy kuantia_audio_read on storage.objects for select to authenticated using (
 bucket_id='kuantia-audio' and exists(select 1 from public.study_audio_episodes a where a.object_path=storage.objects.name)
);
create policy user_audio_progress_read on public.user_audio_progress for select to authenticated using (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id)
);
create policy user_audio_progress_insert on public.user_audio_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id and user_audio_progress.position_seconds<=e.duration_seconds+1)
);
create policy user_audio_progress_update on public.user_audio_progress for update to authenticated using (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id)
) with check (
 user_id=(select auth.uid()) and exists(select 1 from public.study_audio_episodes e where e.id=user_audio_progress.episode_id and user_audio_progress.position_seconds<=e.duration_seconds+1)
);
-- Invoker rights: no bypass of RLS; identity comes from the authenticated session.
create function public.save_study_audio_progress(p_episode uuid,p_position integer,p_completed boolean,p_updated_at timestamptz)
returns void language sql security invoker set search_path='' as $$
 insert into public.user_audio_progress(user_id,episode_id,position_seconds,completed,updated_at)
 values ((select auth.uid()),p_episode,p_position,p_completed,least(p_updated_at,now()))
 on conflict(user_id,episode_id) do update set position_seconds=excluded.position_seconds,completed=excluded.completed,updated_at=excluded.updated_at
 where public.user_audio_progress.updated_at<=excluded.updated_at;
$$;
revoke all on function public.save_study_audio_progress(uuid,integer,boolean,timestamptz) from public,anon;
grant execute on function public.save_study_audio_progress(uuid,integer,boolean,timestamptz) to authenticated;
-- Register only uploaded objects with matching sizes and a known topic. Fail closed if any are missing.
-- Production audio bytes are not copied automatically to a separate Supabase development branch.
commit;
