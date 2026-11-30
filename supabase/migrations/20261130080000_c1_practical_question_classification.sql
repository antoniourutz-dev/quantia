-- Classification only: no statement, answer, asset or unpublished case metadata.
-- Must be applied before the associated client is released. No data changes.
create or replace function public.c1_practical_question_ids()
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(l.question_id::text order by l.question_id), array[]::text[])
  from public.practical_case_questions l
  join public.practical_cases c on c.id = l.case_id
  join public.preguntas p on p.id = l.question_id and p.opposition_id = c.opposition_id
  where auth.uid() is not null
    and c.curriculum_key = 'gv_adm_c1_2026'
    and p.audit_status::text = 'approved'
    and (
      c.opposition_id in (select public.student_allowed_opposition_ids())
      or (select public.has_quantia_permission('questions.manage'))
      or (select public.has_quantia_permission('quality.manage'))
      or (select public.has_quantia_permission('statistics.read'))
    );
$$;
revoke all on function public.c1_practical_question_ids() from public, anon;
grant execute on function public.c1_practical_question_ids() to authenticated;
