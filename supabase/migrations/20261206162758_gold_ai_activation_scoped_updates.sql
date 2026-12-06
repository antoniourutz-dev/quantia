-- Approval updates must explicitly target only the validated question IDs.
CREATE OR REPLACE FUNCTION public.gold_ai_admin_activate(p_actor uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare l public.gold_ai_source_links%rowtype; ctx jsonb; n integer:=0; reviewed_ids bigint[]:=array[]::bigint[]; affected integer;
begin
 if not public.gold_ai_admin_owner(p_actor) then return false;end if;
 perform 1 from public.gold_ai_pilot_control where singleton for update;
 if not found then return false;end if;
 if (select count(*) from public.gold_ai_source_links)<>3 or (select count(*) from public.gold_ai_review_pairs)<>3 then return false;end if;
 if (select count(*) from public.kuantia_feature_grants where feature_key='gold_ai' and enabled)<>1 then return false;end if;
 if not exists(
 select 1 from public.kuantia_feature_grants g
 join public.kuantia_feature_grants h on h.user_id=g.user_id and h.feature_key='gold_learning' and h.enabled
 join public.kuantia_feature_flags f on f.feature_key=g.feature_key and f.enabled
 join public.kuantia_feature_flags f2 on f2.feature_key=h.feature_key and f2.enabled
 join public.oppositions o on o.id=f.opposition_id and o.id=f2.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.student_opposition_access a on a.user_id=g.user_id and a.opposition_id=o.id
 where g.feature_key='gold_ai' and g.enabled and not exists(select 1 from public.restricted_question_bank_access r where r.user_id=g.user_id)
 ) then return false;end if;
 for l in select * from public.gold_ai_source_links order by question_id for update loop
   ctx:=public.gold_ai_admin_context(p_actor,l.question_id);
   if ctx is null or not exists(select 1 from public.gold_ai_pilot_requests r where r.purpose='validation' and r.state='completed'
     and r.question_id=l.question_id and r.validation_context_hash=encode(sha256(convert_to(ctx::text,'UTF8')),'hex')
     and r.validation_lesson is not null) then return false;end if;
   reviewed_ids:=array_append(reviewed_ids,l.question_id);
   n:=n+1;
 end loop;
 if n<>3 then return false;end if;
 update public.gold_ai_source_links set approved=true,reviewed_by=p_actor,reviewed_at=now()
 where question_id=any(reviewed_ids);
 get diagnostics affected=row_count;
 if affected<>3 then raise exception 'Reviewed source count changed';end if;
 update public.gold_ai_review_pairs set approved=true,reviewed_by=p_actor,reviewed_at=now()
 where question_id=any(reviewed_ids);
 get diagnostics affected=row_count;
 if affected<>3 then raise exception 'Reviewed pair count changed';end if;
 if (select count(*) from public.gold_ai_source_links sl cross join lateral public.gold_ai_current_pair(sl.question_id))<>3 then
   raise exception 'Invalid approved pilot pairs';end if;
 update public.gold_ai_pilot_control set enabled=true where singleton;
 return found;
end $function$;
revoke all on function public.gold_ai_admin_activate(uuid) from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_admin_activate(uuid) to service_role;
