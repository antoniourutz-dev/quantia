# APRENDIZAJE-02.7 — Registro inteligente, fase de observación v1

Fecha: 2026-12-07. Rama experimental, sin activación en producción.

## Auditoría y decisión

`public.user_question_activity` ya registra identidad, currículo, sesión, superficie, modo, pregunta, visualización, respuesta y acierto. Tiene 15 columnas, clave primaria event_id, FK con borrado en cascada para el usuario y cuatro políticas RLS de propietario. El trigger existente protege respuestas frente a actualizaciones sin respuesta, no garantiza inmutabilidad ni verificación pedagógica. El cliente puede escribir y actualizar su propia actividad; el acierto y las fechas no son por sí solos evidencia certificada.

`loadC1ConceptActivity` transforma esas filas en cuatro campos. En test normal se registra el acierto al responder; en simulacro se persiste la respuesta final al cerrar. `Question` contiene la clave correcta y la explicación en el cliente; el banco y otros recorridos pueden exponer soluciones. La ausencia de una fila de respuesta previa no demuestra novedad.

## Implementación de sombra

Reutiliza la cola existente de `questionActivity.ts` (sin nueva cola ni duplicación del historial). Campo opcional `learning_observation_v1`, limitado al piloto C1 en test y revisión de errores; excluye en el cliente preguntas oficiales identificadas e incidencias. Interruptor de compilación `VITE_GOLD_OBSERVATION_SHADOW=true`, apagado por defecto. No modificar notas, penalizaciones, clave de respuesta ni estadísticas. No se transmiten notas personales, texto de preguntas ni explicaciones adicionales.

- firstSelection: primera selección canónica reportada para la ocurrencia y su fecha local. Nunca se reconstruye a partir de una entrega final.
- submittedSelection: selección reportada al confirmar, con la fecha de esa selección. En simulacro no equivale a la primera.
- selectionChanged, clearedAfterSelection: señales de cambio y borrado. No implican error cognitivo.
- supportSignals: notas guardadas abiertas, marcas guardadas visibles al seleccionar, revisión de fallos. Las señales no son exhaustivas; la ausencia de señal no certifica autonomía.
- No se permite que el cliente atribuya confirmed, verified_unseen, assistance none, purpose transfer, revisionId o gapVerified. El normalizador descarta esos campos.
- Los cambios de metadatos cuentan en la versión de sincronización, evitando confirmar una versión anterior mientras llega otra selección. Solo una ausencia explícita de la columna opcional permite reintento con el esquema legado; los errores de autorización/red conservan la cola. En el reintento legado la observación no se considera persistida ni prueba; puede perderse tras confirmar la actividad ordinaria.
- La primera selección es un informe de navegador por ocurrencia, no prueba de primera respuesta universal: pestañas múltiples, borradores antiguos, almacenamiento bloqueado/expirado, relojes y exposición fuera de la aplicación limitan la observabilidad.

## Esquema propuesto

[learning-observation-v1-schema-draft.sql](learning-observation-v1-schema-draft.sql) es DDL de revisión, no migración aplicada. Añade un campo nullable a la misma tabla, y trigger invoker privado que conserva la primera declaración recibida, marca conflictos y normaliza campos/tamaño; no cambia políticas ni permisos existentes. firstReportReceivedAt es recepción del servidor, no fecha probada de exposición. No es un registro inviolable: el propietario puede borrar o cambiar su fila conforme al contrato histórico. No se amplía acceso a otros usuarios.

Se ejecutó el SQL sobre una tabla y función temporales, en transacción revertida: normalización de campos desconocidos, preservación de primera/final y señales, conflicto, actualización antigua nula, datos malformados y excesivos, cambio de identidad, currículo ajeno, fila histórica, final sin primera, corrección y selección inválida. El esquema real se comprobó después: no existe la columna nueva. Las pruebas temporales se ejecutaron con el rol del conector SQL; no sustituyen integración PostgREST y pruebas reales de aislamiento entre dos usuarios.

## Puerta de confianza (pendiente)

En T30, consulta directa: los 161 objetivos GOLD-MAP-0.5.0 siguen como editorial_candidate y pending_individual_review. Por tanto no se autoriza su uso como objetivos aprobados de APRENDIZAJE-02.6. No activar vínculos secundarios staged o 44 borradores.

El siguiente componente debe emitir en servidor, no inferir del navegador:
1. Proyección autorizada de objetivos aprobados y preguntas de entrenamiento con revisión y equivalencia semántica versionadas; no entregar material reservado ni claves anticipadas.
2. Asignación de sesión/probe antes de la exposición, con propósito inmutable; servidor registra exposición previa a la entrega de contenido, incluso equivalentes. Contabilizar acceso a soluciones, tutor y vistas; exposición de un lote de preguntas significa que todas quedan potencialmente vistas.
3. Primer envío canónico aceptado, corregido en servidor, con idempotencia y propietario verificado; registrar ayudas/feedback antes/después, distinguir sesiones.
4. Si cobertura de exposición incompleta, novedad/ayuda/intervalo desconocidos. No reconstruirlos retrospectivamente ni afirmar ausencia de estudio externo.
5. Conservar evidencia fiable por versión y reenviar a goldObjectiveEvidence solo mediante adaptador autorizado; usar GOLD-MEMORY para programación. El registro de prueba debe estar protegido frente a escritura directa del cliente y seguir política de borrado y retención del usuario.
6. Activar primero un piloto controlado, revisar métricas de completitud, latencia, tasa de conflictos y pérdida de registros; no publicar etiquetas de dominio sin calibración.

## Validación
10 escenarios/24 aserciones del núcleo JS ejecutados de forma aislada. Se amplió la prueba Vitest de la cola (incluye apagado, primera/final, carrera de sincronización, contexto, esquema ausente, autorización). Una compilación automática detectó la carrera de sincronización; se corrigió el bucle. Comprobación de compilación y E2E de la última revisión debe verificarse antes de fusionar. No se han leído registros de alumnos ni aplicado cambios a la base de producción.
