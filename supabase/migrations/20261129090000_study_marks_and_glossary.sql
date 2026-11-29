-- Temario: subrayados con significado fijo, apartado de origen de cada marca y glosario por tema.
--
-- 1. Un sexto color de subrayado («Otros»). Cada color tiene un significado fijo en la app:
--    yellow = Clave, pink = Lo fallo (se pinta en rojo), blue = Plazos y cifras,
--    green = Normas y artículos, orange = Ideas y conceptos, purple = Otros.
-- 2. Cada marca guarda el apartado donde se hizo (ancla y título del encabezado), para que
--    «Mis marcas» la agrupe por apartado sin descargar el texto del tema.
-- 3. Nuevo tipo de documento «glosario» (abreviaturas y términos del tema). Usa las mismas
--    versiones inmutables, estados y políticas que el resto del temario. El texto se importa
--    aparte, como borrador, y no se versiona en este repositorio.
--
-- Solo amplía restricciones y añade columnas que admiten nulos: no toca datos existentes.

alter table public.user_study_annotations drop constraint user_study_annotations_color_check;
alter table public.user_study_annotations add constraint user_study_annotations_color_check
  check (color is null or color in ('yellow', 'green', 'blue', 'pink', 'orange', 'purple'));

alter table public.user_study_annotations
  add column section_anchor text check (length(section_anchor) <= 200),
  add column section_title text check (length(section_title) <= 600);

alter table public.study_documents drop constraint study_documents_kind_check;
alter table public.study_documents add constraint study_documents_kind_check
  check (kind in ('manual', 'repaso', 'cuaderno', 'soluciones', 'errores', 'glosario'));
