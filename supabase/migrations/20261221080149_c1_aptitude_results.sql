-- Append-only history for original, scored C1 activities. Personal reflections have no storage path.
create table public.c1_aptitude_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null,
  position smallint not null check (position between 0 and 159),
  family text not null check (family in ('clock','symbols','gauge','figures','domino','table','logic','graph','reading','situation')),
  seed bigint not null check (seed between 0 and 4294967295),
  level smallint not null check (level between 1 and 3),
  outcome text not null check (outcome in ('correct','wrong','blank')),
  duration_ms integer not null check (duration_ms between 0 and 86400000),
  finished_at timestamptz not null default now() check (finished_at <= now() + interval '1 day'),
  primary key(user_id, run_id, position)
);
create index c1_aptitude_recent on public.c1_aptitude_results (user_id, finished_at desc, position desc);
alter table public.c1_aptitude_results enable row level security;
revoke all on public.c1_aptitude_results from public, anon, authenticated;
grant select, insert on public.c1_aptitude_results to authenticated;
create policy "Own C1 practice results" on public.c1_aptitude_results
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and (select coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'restricted_question_bank_viewer')
    and (select (scope->>'manager')::boolean or (scope->'keys') ?| array['gv_adm_c1_2026','gv_administrativo_c1_2026']
         from (select public.student_access_scope() as scope) access)
  );
