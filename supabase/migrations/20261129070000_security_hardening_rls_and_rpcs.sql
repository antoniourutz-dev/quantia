-- Security hardening migration:
-- 1. Drop legacy permissive email-based ('admin@oposik.app') catalog policies superseded by quantia_* scoped permissions.
-- 2. Drop legacy v1 SECURITY DEFINER introspection RPCs superseded by *_v2.
-- 3. Tighten question_errata_reports insert policy so authenticated users can only insert 'pending' reports with bounded comment length.

do $$
begin
  -- Drop legacy v1 introspection RPCs (no longer called by the application).
  drop function if exists public.admin_list_tables(text[]);
  drop function if exists public.admin_get_table_columns(text);

  -- Drop legacy email-based admin policies on public tables if the tables exist.
  if to_regclass('public.opposition_configs') is not null then
    execute 'drop policy if exists opposition_configs_insert_admin on public.opposition_configs';
    execute 'drop policy if exists opposition_configs_update_admin on public.opposition_configs';
  end if;

  if to_regclass('public.oppositions') is not null then
    execute 'drop policy if exists oppositions_insert_admin on public.oppositions';
    execute 'drop policy if exists oppositions_update_admin on public.oppositions';
  end if;

  if to_regclass('public.general_laws') is not null then
    execute 'drop policy if exists general_laws_insert_admin on public.general_laws';
    execute 'drop policy if exists general_laws_update_admin on public.general_laws';
  end if;

  if to_regclass('public.general_law_blocks') is not null then
    execute 'drop policy if exists general_law_blocks_insert_admin on public.general_law_blocks';
    execute 'drop policy if exists general_law_blocks_update_admin on public.general_law_blocks';
  end if;

  if to_regclass('public.subjects') is not null then
    execute 'drop policy if exists subjects_insert_admin on public.subjects';
    execute 'drop policy if exists subjects_update_admin on public.subjects';
  end if;

  if to_regclass('public.scopes') is not null then
    execute 'drop policy if exists scopes_insert_admin on public.scopes';
    execute 'drop policy if exists scopes_update_admin on public.scopes';
  end if;

  if to_regclass('public.question_scopes') is not null then
    execute 'drop policy if exists question_scopes_insert_admin on public.question_scopes';
    execute 'drop policy if exists question_scopes_update_admin on public.question_scopes';
  end if;

  if to_regclass('public.user_opposition_profiles') is not null then
    execute 'drop policy if exists user_opposition_profiles_insert_admin on public.user_opposition_profiles';
    execute 'drop policy if exists user_opposition_profiles_update_admin on public.user_opposition_profiles';
  end if;

  if to_regclass('app.general_laws') is not null then
    execute 'drop policy if exists general_laws_insert_admin on app.general_laws';
    execute 'drop policy if exists general_laws_update_admin on app.general_laws';
  end if;

  if to_regclass('app.general_law_blocks') is not null then
    execute 'drop policy if exists general_law_blocks_insert_admin on app.general_law_blocks';
    execute 'drop policy if exists general_law_blocks_update_admin on app.general_law_blocks';
  end if;

  -- Tighten question_errata_reports insert policy.
  if to_regclass('public.question_errata_reports') is not null then
    execute 'drop policy if exists "question_errata_reports_insert_own" on public.question_errata_reports';
    execute $pol$
      create policy "question_errata_reports_insert_own"
        on public.question_errata_reports
        for insert
        to authenticated
        with check (
          auth.uid() = user_id
          and status = 'pending'
          and char_length(comment) <= 4000
        )
    $pol$;
  end if;
end
$$;
