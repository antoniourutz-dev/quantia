# GOLD Learning — alcance del estudio (GL-TEMA-01–04)

El selector ofrece formación integral, tema completo, apartado (epígrafe del manual) y conocimiento concreto (regla con ancla editorial). Solo se muestran reglas con material ejecutable autorizado y ancla literal verificable en la versión publicada. Se conserva el orden del manual y los encabezados que agrupan epígrafes oficiales. Un título compartido por varias reglas se distingue con el código real, nunca con una descripción inventada.

El índice protegido, la autorización, los identificadores de familia, el historial confirmado y la lógica de bloques/segunda ronda se reutilizan. Se delimita el conjunto de preguntas antes de preparar el perfil y las revisiones; las evidencias del ámbito se reconstruyen a partir del mismo historial. La comprobación de un subconjunto no certifica el dominio del tema completo. Una regla ya comprobada puede consultarse sin abrir práctica ni crear evidencia.

La selección es una preferencia local por cuenta y currículo. Se restaura tras recargar, entre las superficies y al volver a la formación integral. El servidor continúa siendo la fuente de verdad de la asignación activa. No se abandona un bloque pendiente: el nuevo alcance se aplica al concluir el bloque y su refuerzo, si corresponde. Una asignación concurrente incompatible no se lanza automáticamente. No se modifica la base de datos ni se simula la suspensión de varias asignaciones a la vez.

Una regla sin material vigente se muestra como no disponible; no se sustituye por otro conocimiento. Los temas sin preguntas elegibles no se ofrecen como nuevas selecciones. La consulta de catálogo detallado requiere solo el manual seleccionado, no descargar los 34 manuales. Las recomendaciones globales de IA quedan fuera de ámbitos temáticos hasta disponer del mismo filtro.

Pruebas: catálogo, encabezados ATX y en negrita, agrupación real E02 y E03, aislamiento de ámbitos, selección obsoleta, ancla duplicada, evidencia confirmada, persistencia, navegación, concurrencia, consulta sin práctica y regresión del recorrido general.

## GL-TEMA-05 — Mapa de conocimientos

El mapa se deriva del mismo perfil canónico de familias y la memoria espaciada con actividad confirmada. Es una proyección de lectura, no una tabla de dominio independiente. Se utiliza el conjunto elegible global antes de delimitar el plan, por lo que cambiar de tema o regla no reinicia ni reduce el total general. El detalle se obtiene solamente del manual ya cargado del tema seleccionado. No se descargan otros manuales ni se consulta otro banco de preguntas.

Estados excluyentes por familia: sin evidencia, dificultad (errores vigentes), comprobación inicial (una unidad independiente), por confirmar (varias unidades sin evidencia variada y espaciada) y evidencia espaciada (reconocimiento y aplicación independientes, sesiones distintas con al menos un día de separación). No equivale a certificar el dominio ni la transferencia. El repaso vencido es una dimensión adicional; se distingue el disponible del aplazado por el servidor. Las exclusiones del bloque activo no se interpretan como aplazamientos. Los agregados deduplican familias en cada padre y muestran aparte el número de preguntas vinculadas con respuesta evaluable. Las reglas compartidas pueden proyectar la evidencia de una misma familia sin afirmar que todas sus preguntas hayan sido respondidas.

El panel plegable muestra el mapa global, una sugerencia explicada, filtros de estados, el tema seleccionado y sus apartados y reglas verificadas. Se conserva abierto al cambiar de ámbito dentro del entrenador. La sugerencia no reemplaza el algoritmo adaptativo ni permite saltarse el bloque activo; solo selecciona su ámbito. Los temas publicados sin material se distinguen de los no estudiados. Las preguntas no navegables se cuentan a nivel de tema, sin inventar su etiqueta ni ofrecer su regla.

No se modifican tablas, permisos, datos ni intervalos de repaso. Las pruebas cubren estados, errores recuperados, redundancia, reservas, actividad futura, aplazamientos, solapamiento, coherencia entre ámbitos y navegación.

## GL-TEMA-06 — Repaso inteligente

El calendario y la selección se derivan de la misma memoria canónica de familias. Se muestran vencimientos futuros en días Europe/Madrid hasta 14 días y una suma de los posteriores; los vencidos, las familias trabajadas hoy, el bloque activo y los aplazamientos se distinguen. La API solo devuelve IDs de aplazamientos, por lo que no se inventa una fecha para estos. Son previsiones recalculables, no citas fijas.

El modo repaso explícito conserva el ámbito (integral, tema, epígrafe, regla) y solo propone familias ya observadas cuyo repaso ha vencido, una pregunta por familia y hasta cinco por bloque. La memoria y los bloqueos se calculan sobre la familia global incluso para una regla individual. Prioriza corregir un ítem con error vigente cuando está dentro del ámbito; de lo contrario, busca unidades independientes nuevas y luego una distinta de la última recuperación, favoreciendo otra operación cognitiva. Solo recurre a repetir si no hay variante apropiada. La limitación a una unidad pese a varias sesiones se explica como evidencia insuficiente, nunca como dominio o prueba de olvido.

La fecha de examen es opcional, introducida por el alumno, validada como fecha civil y guardada localmente por cuenta/currículo junto con el modo. Durante los 14 días previos (incluido el examen), modifica el orden de los repasos disponibles para favorecer dificultades y evidencia insuficiente; no adelanta vencimientos ni ignora cooldowns o aplazamientos. Se informa de las revisiones programadas para después del examen. No se inventa una fecha oficial.

Reutiliza el contrato de práctica mixta protegido, la confirmación de respuestas y la asignación activa del servidor; antes de comenzar se recalcula la propuesta y se exige coincidencia exacta de IDs, incluso en modo global. No se escribe progreso adicional, no se cambian intervalos de GOLD Memory ni se modifica el banco, los permisos o las tablas. El selector puede cambiar el modo para el próximo bloque, pero no cancela una actividad pendiente.

## GL-TEMA-QA — Consolidación
- Integración de los cambios de main posteriores al inicio de GL-TEMA. El nuevo código no sustituye las correcciones móviles ni del simulacro.
- La comprobación inicial de una regla puede aprovechar una respuesta correcta a la misma unidad redundante en una regla relacionada, sin dar por corregido un error local. Los repasos del recorrido temático se calculan con la memoria de la familia completa, incluso si su ámbito de ejecución es menor.
- El botón de la actividad actual precede a la configuración del ámbito. Si hay una asignación activa se describe el modo repaso como preferencia del próximo bloque. El calendario conserva su apertura después de guardar la fecha.
- La puerta de compilación test:gold-learning incluye expresamente el mapa y el repaso. Una nueva CI de navegador ejecuta el componente real con motor real y datos sintéticos, 34 temas, sin escribir actividad ni contactar producción. Tres tamaños: 375, 390 y 1280 píxeles. Verifica selección, navegación, filtro, recuperación tras recarga, fecha, práctica exacta y preservación de bloque activo; axe y desbordamiento.
- Queda separada la validación con una cuenta GOLD real: el fixture no reproduce la autenticación, los permisos reales, ni la latencia o todas las transiciones del RPC.

## Simplificación de entrada tras la publicación piloto
La primera decisión visible es «¿Qué quieres estudiar?»: formación integral o un tema del catálogo autorizado. La selección de un tema inicia el modo aprendizaje de tema completo (no arrastra un epígrafe, una regla ni el modo repaso anterior; conserva la fecha de examen). El alumno recibe un único objetivo principal «Estudiar tema N» si existe un bloque ejecutable. Apartados, conocimientos, repaso, mapa y sugerencias IA quedan en «Más opciones de estudio», plegado inicialmente. Se conserva el acceso a la formación integral y al ámbito completo. El bloque activo del servidor sigue teniendo prioridad; no se descarta ni se altera la memoria para saltar a otro tema.
