-- Execute ONLY on a test environment after migrating and uploading verified copies to its private bucket.
-- If later approved for production, the same file is safe to run again.
begin;
do $$
declare
  topic uuid;
  n integer;
begin
  select id into strict topic from public.study_topics where code='GV-ADM-C1-2026-T02';
  select count(*) into n from storage.objects o
  join (values
    ('1_-_El_reparto_constitucional_del_poder.m4a',16075800),
    ('2_-_Como_se_formaron_las_comunidades_autonomas.m4a',10734429),
    ('3_-_Gobierno_y_control_de_las_autonomias.m4a',12096833),
    ('4_-_El_reparto_competencial_entre_Estado_y_autonomias.m4a',8313699),
    ('5_-_Choques_competenciales_y_financiacion_autonomica.m4a',19412979)
  ) as v(filename,bytes) on o.name='gv-adm-c1-2026/tema-02/'||v.filename
  where o.bucket_id='kuantia-audio' and (o.metadata->>'size')::bigint=v.bytes
    and exists(select 1 from storage.buckets b where b.id=o.bucket_id and not b.public);
  if n<>5 then raise exception 'Expected five validated audio objects in the private bucket'; end if;
  insert into public.study_audio_episodes(title,episode_number,version,object_path,duration_seconds,size_bytes,status)
  select v.title,v.number,1,'gv-adm-c1-2026/tema-02/'||v.filename,v.duration,v.bytes,'published'
  from (values
    ('El reparto constitucional del poder',1,'1_-_El_reparto_constitucional_del_poder.m4a',1321,16075800),
    ('Cómo se formaron las comunidades autónomas',2,'2_-_Como_se_formaron_las_comunidades_autonomas.m4a',882,10734429),
    ('Gobierno y control de las autonomías',3,'3_-_Gobierno_y_control_de_las_autonomias.m4a',994,12096833),
    ('El reparto competencial entre Estado y autonomías',4,'4_-_El_reparto_competencial_entre_Estado_y_autonomias.m4a',683,8313699),
    ('Choques competenciales y financiación autonómica',5,'5_-_Choques_competenciales_y_financiacion_autonomica.m4a',1595,19412979)
  ) as v(title,number,filename,duration,bytes)
  on conflict(object_path) do nothing;
  insert into public.study_audio_topic_links(episode_id,topic_id)
  select id,topic from public.study_audio_episodes where object_path in (
    'gv-adm-c1-2026/tema-02/1_-_El_reparto_constitucional_del_poder.m4a',
    'gv-adm-c1-2026/tema-02/2_-_Como_se_formaron_las_comunidades_autonomas.m4a',
    'gv-adm-c1-2026/tema-02/3_-_Gobierno_y_control_de_las_autonomias.m4a',
    'gv-adm-c1-2026/tema-02/4_-_El_reparto_competencial_entre_Estado_y_autonomias.m4a',
    'gv-adm-c1-2026/tema-02/5_-_Choques_competenciales_y_financiacion_autonomica.m4a'
  ) on conflict do nothing;
end $$;
commit;
