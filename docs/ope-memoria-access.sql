-- Idempotent registration: no grants, no existing permissions changed.
-- Use the already installed kuantia_feature_flags / grants / audit and owner-only RPCs.
-- This is data configuration, not a schema migration.
insert into public.kuantia_feature_flags
  (feature_key,label,description,opposition_id,enabled)
values
  ('memory_learning','MEMORIA',
   'Módulo piloto de memorización jurídica. Requiere autorización individual y activación global. Contenido inicial en castellano.',
   null,false)
on conflict (feature_key) do nothing;

-- Readback (must be globally disabled and zero grants on a fresh install).
select f.feature_key,f.enabled,count(g.user_id) filter (where g.enabled) as enabled_grants
from public.kuantia_feature_flags f
left join public.kuantia_feature_grants g on g.feature_key=f.feature_key
where f.feature_key='memory_learning'
group by f.feature_key,f.enabled;
