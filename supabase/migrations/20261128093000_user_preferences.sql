-- Cross-device user preferences (penalty rule, visible curricula, visible practice modes, custom support mode).
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  penalty_rule text not null default 'none' check (penalty_rule in ('none', 'quarter', 'third')),
  visible_curriculum_ids text[] null,
  visible_practice_mode_ids text[] null,
  custom_support_mode jsonb not null default '{"showMarks": false, "showNotes": false}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
