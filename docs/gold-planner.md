# GOLD-PLANNER — planificación diaria del piloto

> La propuesta activa del alumno utiliza ahora la [ruta guiada por apartados](gold-guided-route.md).
> El reparto adaptativo descrito aquí se conserva para el cómputo y sus pruebas,
> pero ya no decide qué apartado nuevo debe abrir el alumno ni se muestra como progreso.

## Resultado

GOLD prepara una jornada con bloques ejecutables de repaso, corrección y avance.
Cada aceptación guarda únicamente el siguiente bloque en el itinerario existente.
Después de sincronizar sus respuestas, el plan se reconstruye y continúa por el
siguiente tipo de trabajo. El historial y los itinerarios siguen en los servicios
existentes; no hay migración ni una segunda copia del progreso del alumno.

La duración del entrenador convencional sigue siendo por sesión. GOLD tiene su
propio objetivo diario de 10, 20, 30 o 60 minutos, guardado por usuario en este
navegador. Esta preferencia local no se sincroniza entre dispositivos. Las
respuestas sincronizadas sí permiten reconstruir el trabajo de la jornada.

## Política inicial, ajustable

| Propósito | Evidencia utilizada | Estimación inicial |
| --- | --- | --- |
| Repasar | Familias cuya revisión GOLD-MEMORY ya corresponde, sin dificultad vigente | 1 min por pregunta |
| Corregir dificultades | Errores observados; enseñanza dirigida cuando cabe una intervención completa | 2 min por pregunta, incluido apoyo orientativo |
| Avanzar | Familias sin respuestas en el historial disponible | 2 min por pregunta |

Estas cifras son decisiones del piloto, no tasas de aprendizaje calibradas ni
tiempo realmente medido. No se calcula duración restando marcas de tiempo de las
respuestas, y leer no acredita aprendizaje.

- Si hay suficiente contenido nuevo elegible, se protege al menos el 30 % del
  objetivo para avance, redondeado a preguntas completas.
- Si hay otros contenidos, la reparación no recibe más del 40 % del objetivo.
  Un error persistente no puede absorber todas las sesiones diarias.
- El resto se reparte según el trabajo disponible, con preferencia orientativa
  de 35/35/30 para repaso/corrección/avance. No son porcentajes rígidos: ausencia
  de material, trabajo ya realizado y preguntas indivisibles cambian el reparto.
- Los bloques prácticos contienen hasta cinco preguntas. La secuencia rota tras
  el último carril contestado hoy, también después de reconstruir el plan.
- Avance prioriza temas menos presentes en la propuesta, no trabajados hoy,
  menos recientemente trabajados y con menor cobertura observada. El mapa
  contiene siempre los 34 temas; un tema sin material autorizado se distingue
  de un tema pendiente de evaluar.
- Una familia trabajada hoy no reaparece en una nueva propuesta. La segunda
  ronda de un itinerario docente ya iniciado conserva su límite del servidor.
- Las revisiones futuras y los aplazamientos del itinerario prevalecen. No se
  rellenan minutos con material excluido, familias repetidas o repasos anticipados.
- El objetivo estimado es orientativo: alcanzarlo no impide continuar ni exige
  aumentar el objetivo guardado. Si se agota el material válido,
  se explica que no hay bloques disponibles y se muestra la próxima revisión
  calculada cuando existe.

## Enseñanza y presupuesto

El contrato existente `begin_study_section` asigna hasta cinco preguntas:
hasta tres unidades independientes del foco y posibles preguntas complementarias
del mismo apartado. Un primer resultado con errores genera una segunda ronda al
avanzar. La planificación reserva las dos rondas completas antes de recomendar
esta vía; el servidor conserva la decisión y autorización de la asignación.

La sección completa debe corresponder a dificultades elegibles para hoy. No se
permite usar una intervención docente para incorporar familias aplazadas, recién
respondidas o cuya revisión todavía no corresponde. Si la reserva no cabe, se
propone práctica de corrección limitada y se conservan los otros propósitos.
Por eso una sesión corta no garantiza una lectura dirigida completa. Las
explicaciones y resultados de la práctica siguen disponibles.

Si falta el anclaje real del manual, el cargador reconstruye la propuesta sin esa
intervención: libera la reserva de la segunda ronda y recalcula los bloques y
minutos. No conserva una tarjeta de lectura que ya no pueda ejecutarse.

## Continuidad, fechas y evidencia

El día de estudio utiliza explícitamente `Europe/Madrid`, incluidos los días de
23 y 25 horas. El intervalo de memoria sigue expresándose en tiempo transcurrido.

El cómputo diario usa respuestas sincronizadas con usuario, sesión, pregunta y
fecha válidos. Una duplicación de la misma pregunta/sesión no suma más trabajo;
un intento en otra sesión sí representa otra actividad. Las respuestas futuras
o inválidas se excluyen. La categoría de cada familia para contabilizar el día
se fija usando el historial anterior a su inicio, incluso si una sesión se
reanuda al día siguiente.

El plan y el progreso se reconstruyen, en lugar de reiniciarse al volver a la
pantalla. Los borradores pendientes de sincronización no amplían memoria ni
acreditan trabajo terminado. Un itinerario activo conserva sus preguntas y su
identificador; el resumen diario es orientativo hasta sincronizarlo. Si falla la
carga opcional del resumen, se permite reanudar el itinerario tras verificar
de nuevo cuenta y acceso.

Antes de comenzar, se vuelve a cargar la propuesta. Su firma incluye día,
objetivo, trabajo contabilizado, bloques y preguntas. Si cambia, se muestra la
propuesta nueva antes de aceptar otra actividad.

El mapa expresa familias con evidencia disponible, no temas dominados ni
porcentaje de preparación para el examen.

## Ajustes de memoria asociados

- Acertar otra pregunta no aplaza un error todavía pendiente.
- Las respuestas de sesiones solapadas se aplican por su fecha real; una sesión
  antigua reanudada no resucita un error corregido después.
- Una sesión que cruza un vencimiento no aporta crédito espaciado por respuestas
  anteriores a ese vencimiento.
- Diagnóstico y memoria resuelven contradicciones simultáneas de forma
  conservadora y requieren sesiones distintas para evidencia espaciada.

## Verificación

`npm run build` ejecuta las barreras editoriales, GOLD, permisos del piloto y
regresión convencional, y después TypeScript y el empaquetado. Las pruebas GOLD
incluyen motor, composición del plan, API protegida, reanudación, lector compacto,
resumen accesible y persistencia local del objetivo.

Las simulaciones ejecutan solo el siguiente bloque, incorporan sus respuestas y
reconstruyen la propuesta hasta cerrar la jornada. Cubren errores persistentes,
reserva de avance, rotación por los 34 temas, fechas de Madrid, presupuesto,
recarga, aislamiento de cuentas y ausencia de material. Se usan datos sintéticos;
no se crean intentos en cuentas de alumnos para verificar el planificador.
