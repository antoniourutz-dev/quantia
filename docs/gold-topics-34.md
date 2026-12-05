# GOLD: alcance de los 34 temas de C1

## Motivo y comportamiento

El material de los temas 12–34 ya estaba clasificado, pero el selector de preguntas, el planificador y la restricción de los itinerarios limitaban GOLD a los temas 1–11. La ampliación admite los 34 temas del currículo `gv_adm_c1_2026` para el alumno que ya tiene permiso de piloto.

`goldCurriculum.ts` centraliza el alcance del cliente. El resumen muestra el recorrido por los 34 temas y distingue contenido sin evaluar de ausencia de material. La carga de preguntas conserva la paginación de 500 filas con recuento exacto y el historial sigue usando actividad confirmada del propietario.

## Criterios de admisión

El permiso individual, la oposición asignada y el interruptor de GOLD conservan su comportamiento. El selector exige pregunta aprobada y compartida, fuente publicada única y actual, enlace directo, familia válida y apartado exacto del manual. Los casos prácticos y el material reservado para evaluación siguen fuera de la selección teórica.

Las notas contextuales generales de los temas 24, 25 y 26 admiten una decisión individual únicamente mediante `gold_families_v1.training_release_v1`. La revisión selecciona 94 preguntas: 10, 34 y 50 respectivamente, correspondientes a 93 familias. La decisión está vinculada al ID, contenido MD5, versión de fuente, versión de mapa y valor JSON exacto de la nota heredada. Una modificación incompatible deja de cumplir el contrato. Las demás reservas conservan su exclusión. Las notas originales permanecen en la pregunta.

El cliente recibe la proyección autorizada y sanitizada existente. No interpreta objetos de liberación ni amplía por sí mismo el conjunto autorizado.

## Apartados del manual

Se admiten los encabezados ATX y los títulos completos en negrita con una única ancla canónica. El código de regla opcional debe coincidir. Un ancla aislada en prosa, duplicada en cualquier lugar del documento o acompañada de un código incorrecto no es un destino válido.

El servidor extrae las anclas una vez por cada manual publicado y une por versión y regla. El lector conserva las anclas vacías y comprueba la estructura del título en el DOM, incluyendo los subrayados ya guardados.

## Datos y verificación

La ampliación no escribe respuestas, sesiones, itinerarios ni progreso del alumno. La restricción de tema de los itinerarios admite 1–34 y mantiene sus demás condiciones. Las únicas anotaciones nuevas son las 94 decisiones revisadas.

La build ejecuta las barreras editoriales, GOLD, permisos y regresión convencional: 336 pruebas, TypeScript y empaquetado. Las pruebas cubren cargas de 1.506 y 1.971 filas en cuatro páginas, límites de acceso, temas altos, rotación por los 34 temas y navegación de títulos en negrita mediante renderizado real. También se comprobó la navegación de las 987 anclas de los 23 manuales nuevos.

El ranking utiliza colas ordenadas por tema para evitar ordenar de nuevo todo el banco en cada selección. Conserva las prioridades, los vencimientos y los desempates anteriores; una comprobación independiente comparó 3.920 secuencias exactas sin diferencias. Las pruebas permanentes incluyen una comparación con la política anterior sobre conjuntos pequeños y la carga completa de 1.971 preguntas con el planificador optimizado.

La disponibilidad de un tema no equivale a cubrir todos sus objetivos ni a acreditar dominio. El conjunto de preguntas sigue siendo desigual entre temas. La comprobación de interfaz con una sesión real debe distinguirse de las pruebas automatizadas y de la verificación de las vistas bajo el contexto autorizado del piloto.
