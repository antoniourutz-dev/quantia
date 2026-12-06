-- Preserve the requirement for an explicit approval predicate.
do $$
declare def text:=pg_get_functiondef('public.gold_ai_admin_activate(uuid)'::regprocedure);
begin
 if length(def)-length(replace(def,'where question_id=any(reviewed_ids)',''))<>2*length('where question_id=any(reviewed_ids)') then
 raise exception 'unscoped approval update';end if;
 if has_function_privilege('authenticated','public.gold_ai_admin_activate(uuid)','EXECUTE') then raise exception 'activation exposed';end if;
end $$;
select 'GOLD AI activation update scope checks passed' as result;
