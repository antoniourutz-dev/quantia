# KUANTIA — Learning Engine v1.0 / incremento 01
Estado: candidato de desarrollo, 2026-12-01. Deriva de AP-01–07 del estándar EV-11. No es publicación.
## Decisión de arquitectura
El motor no contiene leyes, dibujos, preguntas ni números de tema. Los atlas y los futuros laboratorios entregan catálogos de actividades editoriales vinculadas a conceptos. Un concepto usa currículo, tema, versión de manual, versión de atlas, ancla y subidentidad estable. Un mismo anclaje puede representar varios conceptos. No inferir vínculos por similitud de texto.
Flujo: contenido versionado → adaptador explícito → evento de evidencia → proyección determinista → plan → actividad y nuevo evento.
## Interfaces implementadas
- learningEngine.ts: catálogo validado; eventos inmutables e idempotentes; proyección por concepto; cuatro tipos de evidencia; evaluación objetiva vs autoevaluación; reconocimiento no genera dominio; respuestas asistidas no amplían intervalo; variantes reservadas solo acreditan independencia en primer uso; calendario local 1/3/7/14 tras repaso debido; fallo objetivo reinicia intervalo; plan prioriza vencidos y errores y devuelve hueco explícito si no tiene variante.
- atlasLearningAdapter.ts: enlace editorial explícito a regla real, separación de subidentidades, selección del puente de banco vigente, calificación de casos múltiples (omisiones, falsas alarmas, fundamento incorrecto y rechazo correcto).
- Tests con T01 y extracto T12 de las láminas 08–10, no nuevos conocimientos inventados. Las actividades de las pruebas son datos sintéticos, no preguntas listas para publicar.
## Política inicial
Los intervalos son días de calendario local (no duración exacta en horas). El motor recibe una zona IANA y una fecha UTC explícita. No modifica tiempo de eventos al cambiar de zona: antes de producción definir congelación de zona por sesión y estrategia de migración. Cada sesión del motor recibe exclusivamente los eventos del alumno autenticado. IDs de intento/evento idempotentes; repetición del mismo contenido no equivale a evidencia inédita. Un evento no puede retroactivamente pertenecer a un catálogo de otra versión; archivar el historial obsoleto y migrar únicamente por equivalencia editorial expresa. La proyección no es calificación oficial ni modelo validado de probabilidad de recuerdo.
## Integración incremental
1. Núcleo común + pruebas cruzadas (esta PR).
2. Conectar EV-11, recuperación StudyAtlas y simuladores del T09 mediante adaptadores; mantener progreso y modo revisión separados. Catálogo explícito de conceptos/variantes por versión; consumo de variante al mostrarla, incluso si se abandona. El prototipo de núcleo solo recibe evidencias finalizadas: exposición/abandono requiere evento propio antes de producción.
3. Persistencia autenticada e idempotente en Supabase: definir esquema/RLS, autorización por matrícula, pruebas de aislamiento, retención y borrado. No almacenar respuestas libres por defecto. Conservar historia obsoleta sin mezclar versiones. Probar concurrencia, zona, recarga, reintentos, borrado y sincronización. No migración en este incremento.
4. Banco: reutilizar onPracticeRule → onPracticeSection, ancla y versión publicada. Validar pertinencia por subconcepto y cobertura real; no identificar una pregunta de R010 como válida para los cinco conceptos por defecto. Incorporar resultados objetivos sin doble conteo de intentos existentes.
5. Piloto de aceptación con dos formatos distintos (T12 espacial y T09 cronograma/relojes) y un tema no visual (T01); sesiones reales, métricas por primer intento, casos nuevos y recuperación diferida. Ampliar gradualmente al resto de 34 temas tras superar el piloto.
## Puertas de producción
- CI de este núcleo, compatibilidad del lector; cerrar aceptación Motor 2 T09 y laboratorio EV-11, no sustituir PRs anteriores.
- Contrato de eventos de exposición y abandono, identidad del usuario y validación de resultados en servidor; no confiar en puntuaciones aportadas por cliente.
- Banco real con RLS y cobertura comprobada; catálogo editorial reservado, suficiente y sin filtración de respuestas antes del intento.
- Persistencia, privacidad, pruebas móviles/escritorio y evidencia pedagógica. No afirmar dominio por número de eventos.
