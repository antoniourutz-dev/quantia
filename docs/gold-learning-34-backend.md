# GOLD-LEARNING: alcance C1 de los temas 1–34

La ampliación conserva el piloto individual existente y activa el material preparado de los temas 12–34. No añade usuarios, roles, permisos ni intentos de práctica. Las preguntas y los manuales conservan su contenido; las 94 decisiones revisadas añaden únicamente `audit_metadata.gold_families_v1.training_release_v1`.

## Cambios de servidor

La migración `gold_learning_topics_01_34` amplía dos límites: el selector `private.gold_training_eligible_ids_v1()` y el CHECK de los itinerarios de foco. Los RPC de itinerario, bloque didáctico y su envoltorio público ya utilizan ese selector y no contienen otro límite de once temas. Se mantienen sus reglas de lectura, revisión, dos rondas, evidencia por sesión y continuidad.

La función `private.gold_pilot_allowed_v1()` no cambia. Sigue exigiendo una sesión no anónima, la función GOLD habilitada para el usuario, una oposición asignada activa y exactamente un grant GOLD habilitado. Las vistas públicas mantienen `security_invoker=true`.

El selector conserva todos los requisitos previos:

- Currículo y oposición C1 exactos; tema y manual publicados.
- Una sola versión publicada por manual y vínculo GOLD a esa versión actual.
- Pregunta aprobada y compartida, origen permitido, respuesta presente.
- Release, mapa, familia y regla coherentes con el tema; vínculo directo y estado preparado.
- Exclusión de preguntas de casos prácticos, reservas de evaluación y coincidencias reservadas por ID, origen o enunciado normalizado.
- Bloqueo de reservas normativas/documentales GOLD y de los demás indicadores heredados.

El parser `private.gold_manual_anchors_v1(text)` obtiene una vez por manual las anclas literales únicas en todo el documento. Admite encabezados ATX existentes y títulos en negrita con una línea completa: `**Título** <a id="T24-E01-R001"></a>`, con código final opcional que debe coincidir con la regla. Una copia de la misma ancla en prosa invalida también el encabezado. Los párrafos normales no se convierten en títulos.

El conjunto de manuales, anclas y candidatos se materializa dentro de cada consulta. La unión final utiliza ID de versión y regla ya extraídos. Esto evita volver a analizar manuales o JSON grandes por cada pregunta. No hay caché persistente ni riesgo de conservar una autorización o versión obsoleta. Los helpers nuevos carecen de EXECUTE para PUBLIC, anon y authenticated; los consume el selector interno.

## Decisiones individuales para T24, T25 y T26

La migración `gold_learning_reviewed_legacy_context` contiene 94 decisiones aprobadas: 10 del tema 24, 34 del tema 25 y 50 del tema 26. Cada entrada conserva la nota original y vincula la decisión a pregunta, versión publicada, mapa y hash de contenido exactos.

El contrato es:

| Campo | Comprobación |
| --- | --- |
| `decision` | `release_legacy_context_only` |
| `question_id` | ID de la pregunta |
| `source_version_id` | Versión publicada actual y vínculo GOLD |
| `map_version` | Mapa de la clasificación actual |
| `question_content_md5` | MD5 de la fila, excluidos audit_metadata y updated_at |
| `legacy_normative_reservations` | Valor JSON original exacto, incluido su tipo |
| `rationale` | Motivo de la revisión, string no vacío |
| `reviewed_at` | Marca de revisión en formato ISO UTC |

La excepción solo permite una nota contextual heredada bajo `normative_reservations` y solo en esos tres temas. No elimina la nota. Una copia en `inherited_reservations` se admite únicamente si es el objeto exacto con esa misma nota y sin otras claves. Los demás indicadores de reserva y las exclusiones de casos y evaluación siguen siendo independientes y bloqueantes.

La migración de datos exige además un hash del audit_metadata **actual, posterior a la preparación GOLD**, antes de escribir. Rechaza cualquier decisión previa y cualquier cambio concurrente de contenido, nota, manual o clasificación. Después comprueba que retirar el nuevo objeto reproduce exactamente la metadata anterior y que el contenido de la pregunta no ha cambiado. Un fallo aborta la operación completa.

La vista `public.gold_training_questions_v1` ya proyectaba una whitelist. Conserva los campos necesarios de familia, regla, fuente, operación y redundancia, y no expone notas heredadas ni objetos de revisión. Por ello, el cliente mantiene sus bloqueos de reservas y consume únicamente el resultado verificado por el servidor. No necesita interpretar o aceptar overrides.

## Comprobaciones y resultados confirmados

El preflight de solo lectura aplicó las 94 decisiones a una representación en memoria de las filas y utilizó el mismo predicado SQL que la migración. La lectura posterior de las vistas desplegadas, bajo el contexto autorizado del piloto, confirmó esos resultados:

| Medida | Resultado |
| --- | ---: |
| Preguntas previas de T1–T11 conservadas, por ID exacto | 1.000 de 1.000 |
| Preguntas de T12–T34 sin decisiones adicionales | 877 |
| Preguntas añadidas por revisión individual | 94 |
| Preguntas en el conjunto final | 1.971 |
| Familias en el conjunto final | 1.823 |
| Temas con material elegible | 34 de 34 |

Los 18 casos del parser cubren ATX, negrita, código correcto/incorrecto, duplicados, prosa, título vacío, CRLF y espacios Unicode. La revisión del contrato y de las 94 entradas comprueba los vínculos a pregunta, manual, mapa, contenido y nota, junto con los indicadores de reserva independientes.

En el perfil de consulta de preparación, el count de la vista autenticada anterior tardó aproximadamente 410 ms. La primera validación por pregunta tardó unos 7.708 ms; la versión materializada, con 1.877 preguntas antes de añadir las decisiones, tardó unos 866 ms. Después de aplicar ambas migraciones, el count autenticado de las 1.971 preguntas tardó 466 ms y la primera página de 500 filas tardó 511 ms. Son mediciones puntuales de EXPLAIN ANALYZE con caché caliente; no representan el tiempo completo de carga de la interfaz.

La comprobación SQL reutilizable está en `scripts/sql/gold_learning_scope_verification.sql`. El snapshot del piloto debe ejecutarse bajo su contexto local, dentro de una transacción READ ONLY terminada con ROLLBACK, sin crear itinerarios ni respuestas. Compare IDs y familias por tema, así como las huellas de historial, casos, manuales y permisos capturadas antes del despliegue.

## Reversión delimitada

`scripts/sql/gold_learning_reviewed_legacy_context_rollback.sql` es un script manual, fuera del directorio de migraciones. Retira solo los 94 objetos de revisión cuando coinciden exactamente con los aprobados. Conserva toda otra metadata, incluidas ediciones posteriores. Si alguno de esos objetos ha cambiado o falta, aborta y exige revisar la discrepancia.

No se deben borrar itinerarios para recuperar el rango anterior. Una reversión del selector puede dejar el CHECK amplio para conservar itinerarios históricos de temas altos; la autorización y la validación del selector siguen controlando cualquier práctica nueva.
