-- Synthetic check of the optimized aggregate against the authoritative per-item lookup.
set role service_role;
do $$
declare a constant uuid:='00000000-0000-4000-8000-000000000001';b constant uuid:='00000000-0000-4000-8000-000000000002'; expected bigint; actual jsonb;
begin
 select count(*) into expected from public.preguntas q where q.question_origin='own' and (select count(*) from public.gold_ai_c1_mapped_source(q.id))=1;
 actual:=public.gold_ai_admin_coverage(a);
 if (actual->>'eligible')::bigint is distinct from expected or expected<>1 then raise exception 'coverage mismatch: % vs %',actual,expected;end if;
 if public.gold_ai_admin_coverage(b) is not null then raise exception 'unauthorized coverage';end if;
 if has_function_privilege('authenticated','public.gold_ai_admin_coverage(uuid)','EXECUTE') then raise exception 'coverage exposed';end if;
end $$;
reset role;
select 'GOLD AI optimized coverage parity checks passed' as result;
