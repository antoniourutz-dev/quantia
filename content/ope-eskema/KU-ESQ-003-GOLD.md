# KU-ESQ-003 · Reconstrucción y recuperación activa
Estado: candidato técnico; no publicación. Rama independiente de KU-ESQ-002 para no arrastrar sus cambios pendientes.

## Experiencia
- Reconstruir: huecos editables en las matrices, listas, jerarquías, flujos e insights que ya utilizan MemoryText. El alumno puede redactar y contrastar, o consultar sin puntuar. Los mapas avanzados conservan su revelación guiada previa.
- Practicar de memoria: mismo recorrido Recall, con filtros Preguntas, Enumeraciones, Artículos, Contrastes y Todo cuando existen actividades de esos tipos. Listas y fases explícitas de 2–20 elementos, sin duplicados, con huecos individuales. Las asociaciones bidireccionales se derivan de columnas explícitas Art./Artículo y Derecho o materia/Principio rector/Objeto, con referencias individuales y únicas; no se invierten rangos ni preguntas arbitrarias. Los contrastes se derivan solo de cabeceras explícitas de concepto/distinción y situación/principio.
- Solo se comprueba automáticamente la coincidencia del artículo/apartado exacto escrito. Respuestas jurídicas y enumeraciones: autoevaluación contra la referencia, sin corrección semántica automática.
- Una consulta sin intento no es un acierto. Los pendientes se repiten en la misma ronda. La consolidación opcional usa onPracticeSection, questionsForManualSection y mode ready existentes, con manual y esquema publicados, fuente coincidente y currículo GV C1. El usuario elige la referencia; no se infieren errores de test ni se crea otro historial.
- Sin cambios de contrato JSON, tablas, permisos, versiones editoriales ni persistencia. Los borradores de T30/T32 no se publican ni se fusiona KU-ESQ-002.

## Evidencia
Original T01 v0.6: 44 preguntas originales + 6 enumeraciones + 52 asociaciones direccionales + 9 contrastes = 111 actividades disponibles.
Candidato T01 v0.7: 48 + 6 + 52 + 13 = 119.
Son actividades derivadas de la misma evidencia, no unidades jurídicas independientes ni resultados de aprendizaje. 14 comprobaciones independientes de lógica JS sobre las dos versiones superadas. Se añaden pruebas Vitest de datos y React; compilación, ejecución Vitest, prueba de puente extremo a extremo y revisión visual móvil/escritorio pendientes. 
