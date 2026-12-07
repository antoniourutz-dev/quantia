-- Exact prior live function bodies, captured before GOLD QA-02 activation.
-- Restore definitions only; never remove history or rewrite journeys.
BEGIN;
CREATE OR REPLACE FUNCTION gold_learning_internal.section_block(p_focus_id bigint, p_family text, p_version uuid, p_anchor text, p_origins text[])
 RETURNS TABLE(question_ids bigint[], focus_ids bigint[])
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with eligible as materialized (select id from private.gold_training_eligible_ids_v1() e(id)),
 target as (
   select p.id,p.study_topic_id from eligible e join public.preguntas p on p.id=e.id
   where p.id=p_focus_id and p.question_origin=any(p_origins)
     and p.audit_metadata->'gold_families_v1'->>'canonical_family_key'=p_family
     and p.audit_metadata->'gold_families_v1'->>'source_version_id'=p_version::text
     and p.audit_metadata->'gold_families_v1'->>'rule_id'=p_anchor
 ),
 pool as (
   select p.id,p.audit_metadata->'gold_families_v1'->>'canonical_family_key' family,
     coalesce(nullif(p.audit_metadata->'gold_families_v1'->'redundancy_candidate'->>'group_id',''),'id:'||p.id::text) as unit
   from eligible e join public.preguntas p on p.id=e.id join target t on t.study_topic_id=p.study_topic_id
   where p.question_origin=any(p_origins)
     and p.audit_metadata->'gold_families_v1'->>'source_version_id'=p_version::text
     and p.audit_metadata->'gold_families_v1'->>'rule_id'=p_anchor
 ),
 distinct_units as (
   select distinct on (unit) id,family,unit from pool
   order by unit,(id=p_focus_id) desc,(family=p_family) desc,id
 ),
 focused as (
   select id,true as is_focus from distinct_units where family=p_family order by (id=p_focus_id) desc,id limit 3
 ),
 complementary as (
   select distinct on (family) id,false as is_focus from distinct_units where family<>p_family order by family,id
 ),
 chosen as (
   select * from (select * from focused union all select * from complementary) c
   order by is_focus desc,(id=p_focus_id) desc,id limit 5
 )
 select array_agg(id order by (id=p_focus_id),is_focus desc,id),
        array_agg(id order by id) filter(where is_focus)
 from chosen;
$function$;

CREATE OR REPLACE FUNCTION gold_learning_internal.journey(p_action text, p_journey_id uuid, p_focus_id bigint, p_question_ids bigint[], p_origins text[], p_reviewed boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := auth.uid();
  j gold_learning_internal.journeys%rowtype;
  focus record;
  ids bigint[];
  focus_ids bigint[];
  valid_count integer;
  total_answered integer;
  total_correct integer;
  ev jsonb;
  completed record;
begin
  if uid is null or not private.gold_pilot_allowed_v1() then
    raise exception 'Acceso GOLD-LEARNING no autorizado' using errcode='42501';
  end if;
  if p_action not in ('get','begin_study','begin_study_section','begin_practice','review','launch','launch_section','advance') or p_action is null then
    raise exception 'Acción de aprendizaje desconocida' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gold-journey:'||uid::text,0));
  select * into j from gold_learning_internal.journeys
    where user_id=uid and phase in ('reading','ready','practicing','feedback') for update;

  -- Resolve only committed attempts belonging to this user and the exact issued session.
  -- A session header is written before its events by the existing sync function.
  -- Never accept a client score or treat reading as evidence.
  if j.phase='practicing' then
    select s.total,s.finished_at into completed from app.practice_sessions s
      where s.user_id=uid and s.session_id=j.session_id and s.curriculum='gv_adm_c1_2026'
        and s.mode='custom' and s.title like 'GOLD-LEARNING · %'
        and s.finished_at>=j.launched_at and s.batch_size=cardinality(j.question_ids);
    if found and completed.total between 1 and cardinality(j.question_ids) then
      with latest as (
        select distinct on (a.question_id) a.question_id,a.selected_option,a.answered_at
        from app.question_attempt_events a
        where a.user_id=uid and a.session_id=j.session_id and a.curriculum='gv_adm_c1_2026'
          and a.question_id in (select x::text from unnest(j.question_ids) x)
          and lower(a.selected_option) in ('a','b','c','d')
          and a.answered_at>=j.launched_at
        order by a.question_id,a.answered_at desc,a.id desc
      ), scored as (
        select l.question_id, lower(l.selected_option)=lower(btrim(p.respuesta_correcta)) as correct
        from latest l join public.preguntas p on p.id::text=l.question_id
      )
      select count(*)::integer,count(*) filter(where correct)::integer,
        coalesce(jsonb_agg(jsonb_build_object('question_id',question_id,'correct',correct) order by question_id),'[]'::jsonb)
        into total_answered,total_correct,ev from scored;
      if total_answered=completed.total then
        update gold_learning_internal.journeys set
          phase='feedback',completed_at=completed.finished_at,answered_count=total_answered,
          correct_count=total_correct,evidence=ev,
          revisit_after=completed.finished_at + case when total_correct=cardinality(j.question_ids) then interval '7 days' else interval '1 day' end,
          updated_at=now()
          where id=j.id and user_id=uid returning * into j;
      end if;
    end if;
  end if;

  if p_action in ('begin_study','begin_study_section','begin_practice','launch','launch_section') then
    if p_origins is null or cardinality(p_origins)=0 or not p_origins <@ array['own','academy','official']::text[]
      or array_position(p_origins,null) is not null then
      raise exception 'Preferencia de preguntas no válida' using errcode='22023';
    end if;
  end if;

  if p_action in ('begin_study','begin_study_section') and j.id is null then
    with eligible as materialized (select id from private.gold_training_eligible_ids_v1() id)
    select p.id,p.study_topic_id,t.topic_number,p.audit_metadata->'gold_families_v1'->>'canonical_family_key' family,
      p.audit_metadata->'gold_families_v1'->>'rule_id' anchor,
      (p.audit_metadata->'gold_families_v1'->>'source_version_id')::uuid version_id,
      coalesce(nullif(p.audit_metadata->'gold_families_v1'->'redundancy_candidate'->>'group_id',''),'id:'||p.id::text) as unit
      into focus
      from eligible e join public.preguntas p on p.id=e.id join public.study_topics t on t.id=p.study_topic_id
      where p.id=p_focus_id and p.question_origin=any(p_origins);
    if not found then raise exception 'El objetivo no está disponible en GOLD' using errcode='22023'; end if;
    if p_action='begin_study_section' then
      select b.question_ids,b.focus_ids into ids,focus_ids from gold_learning_internal.section_block(focus.id,focus.family,focus.version_id,focus.anchor,p_origins) b;
      if coalesce(cardinality(ids),0)=0 then raise exception 'El objetivo no está disponible en GOLD' using errcode='22023'; end if;
    else
    -- Preserve the legacy client's exact-family assignment.
    with eligible as materialized (select id from private.gold_training_eligible_ids_v1() id),
    variants as (
      select p.id,coalesce(nullif(p.audit_metadata->'gold_families_v1'->'redundancy_candidate'->>'group_id',''),'id:'||p.id::text) unit
      from eligible e join public.preguntas p on p.id=e.id
      where p.id<>focus.id and p.study_topic_id=focus.study_topic_id and p.question_origin=any(p_origins)
        and p.audit_metadata->'gold_families_v1'->>'canonical_family_key'=focus.family
        and p.audit_metadata->'gold_families_v1'->>'source_version_id'=focus.version_id::text
        and p.audit_metadata->'gold_families_v1'->>'rule_id'=focus.anchor
    ), independent as (
      select min(id) id from variants where unit<>focus.unit group by unit order by min(id) limit 2
    )
    select coalesce(array_agg(id order by id),'{}'::bigint[])||array[focus.id] into ids from independent;
    end if;
    insert into gold_learning_internal.journeys(user_id,kind,phase,focus_question_id,family,topic_number,manual_version_id,manual_anchor,question_ids,focus_question_ids)
      values(uid,'focus','reading',focus.id,focus.family,focus.topic_number,focus.version_id,focus.anchor,ids,focus_ids)
      returning * into j;
  elsif p_action='begin_practice' and j.id is null then
    if p_question_ids is null or cardinality(p_question_ids) not between 1 and 60 or array_position(p_question_ids,null) is not null
      or (select count(distinct x) from unnest(p_question_ids) x)<>cardinality(p_question_ids) then
      raise exception 'Bloque de práctica no válido' using errcode='22023';
    end if;
    select count(*) into valid_count from private.gold_training_eligible_ids_v1() e(id)
      join public.preguntas p on p.id=e.id where p.id=any(p_question_ids) and p.question_origin=any(p_origins);
    if valid_count<>cardinality(p_question_ids) then raise exception 'Hay preguntas no elegibles' using errcode='22023'; end if;
    insert into gold_learning_internal.journeys(user_id,kind,phase,question_ids)
      values(uid,'mixed','ready',p_question_ids) returning * into j;
  elsif p_action in ('review','launch','launch_section','advance') then
    if j.id is null or p_journey_id is distinct from j.id then
      raise exception 'El itinerario ha cambiado. Actualiza la sesión.' using errcode='22023';
    end if;
    if p_action='review' then
      if j.phase<>'reading' then raise exception 'El itinerario no está pendiente de lectura' using errcode='22023'; end if;
      update gold_learning_internal.journeys set phase='ready',
        reviewed_at=case when p_reviewed then now() else null end,
        deferred_at=case when p_reviewed then null else now() end,updated_at=now()
        where id=j.id and user_id=uid returning * into j;
    elsif p_action in ('launch','launch_section') then
      if j.phase not in ('ready','practicing') then
        raise exception 'La práctica no está pendiente' using errcode='22023';
      end if;
      -- Legacy clients must not invalidate or consume a section-scoped assignment.
      if p_action='launch' and j.focus_question_ids is not null and cardinality(j.focus_question_ids)<>cardinality(j.question_ids) then
        raise exception 'Actualiza KUANTIA para continuar este bloque GOLD' using errcode='22023';
      end if;
      -- Rebuild a focused block only before the session is issued, never after.
      -- This also upgrades existing unfinished single-question reading journeys.
      if p_action='launch_section' and j.kind='focus' and j.phase='ready' then
        select b.question_ids,b.focus_ids into ids,focus_ids
          from gold_learning_internal.section_block(j.focus_question_id,j.family,j.manual_version_id,j.manual_anchor,p_origins) b;
        if coalesce(cardinality(ids),0)>0 then
          update gold_learning_internal.journeys set question_ids=ids,focus_question_ids=focus_ids,updated_at=now()
            where id=j.id and user_id=uid returning * into j;
        else
          update gold_learning_internal.journeys set phase='invalidated',closed_at=now(),updated_at=now()
            where id=j.id and user_id=uid returning * into j;
        end if;
      end if;
      if j.phase='invalidated' then
        valid_count:=-1;
      else
        select count(*) into valid_count from private.gold_training_eligible_ids_v1() e(id)
          join public.preguntas p on p.id=e.id where p.id=any(j.question_ids) and p.question_origin=any(p_origins)
          and (j.kind='mixed' or (
            p.audit_metadata->'gold_families_v1'->>'source_version_id'=j.manual_version_id::text
            and p.audit_metadata->'gold_families_v1'->>'rule_id'=j.manual_anchor
            and (
              (j.focus_question_ids is null and p.audit_metadata->'gold_families_v1'->>'canonical_family_key'=j.family)
              or (j.focus_question_ids is not null and (
                (p.id=any(j.focus_question_ids) and p.audit_metadata->'gold_families_v1'->>'canonical_family_key'=j.family)
                or (not(p.id=any(j.focus_question_ids)) and p.audit_metadata->'gold_families_v1'->>'canonical_family_key'<>j.family)
              ))
            )
          ));
      end if;
      if valid_count<>cardinality(j.question_ids) then
        update gold_learning_internal.journeys set phase='invalidated',closed_at=now(),updated_at=now()
          where id=j.id and user_id=uid returning * into j;
      elsif j.phase='ready' then
        update gold_learning_internal.journeys set phase='practicing',session_id=gen_random_uuid(),launched_at=now(),updated_at=now()
          where id=j.id and user_id=uid returning * into j;
      end if;
    elsif p_action='advance' then
      if j.phase<>'feedback' then raise exception 'Todavía no hay resultados confirmados' using errcode='22023'; end if;
      update gold_learning_internal.journeys set phase='closed',closed_at=now(),updated_at=now() where id=j.id and user_id=uid;
      if j.kind='focus' and j.correct_count<cardinality(j.question_ids) and j.round=1 then
        insert into gold_learning_internal.journeys(user_id,kind,phase,focus_question_id,family,topic_number,manual_version_id,manual_anchor,question_ids,focus_question_ids,round)
          values(uid,'focus','reading',j.focus_question_id,j.family,j.topic_number,j.manual_version_id,j.manual_anchor,j.question_ids,j.focus_question_ids,2)
          returning * into j;
      else
        j := null;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'journey',case when j.id is null then null else to_jsonb(j)-'user_id' end,
    'deferred_focus_ids',coalesce((
      select jsonb_agg(distinct focus_question_id::text) from gold_learning_internal.journeys
      where user_id=uid and phase='closed' and focus_question_id is not null and revisit_after>now()
    ),'[]'::jsonb));
end;
$function$;
COMMIT;
