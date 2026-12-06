# GOLD — recorrido por apartados

## Ruta activa

El usuario ha elegido aprendizaje por apartados en orden, con lectura guiada.
La propuesta se reconstruye del historial confirmado, sin reiniciarlo ni crear
una copia paralela del progreso. Las actividades ya guardadas se reanudan con
sus identificadores actuales; el nuevo criterio decide las propuestas siguientes.

1. Seleccionar el primer apartado pendiente del material autorizado, por tema.
2. Confirmar su orden y título en el manual publicado. Si el anclaje no existe
   o no puede verificarse, mostrar error y reintento; no sustituirlo por práctica
   libre ni ocultarlo detrás de otro apartado.
3. Guardar el objetivo con el contrato existente `begin_study_section` y abrir
   la lectura. El lector conserva una barra compacta: leer, practicar, comprobar.
4. La confirmación explícita de lectura permite abrir el bloque protegido que
   asigna el servidor. Leer o abrir una página no acredita conocimiento.
5. Si quedan dificultades, mantener el apartado pendiente. La segunda ronda
   del servidor y los aplazamientos existentes se respetan.
6. Pasar al siguiente apartado solo tras su comprobación inicial. El objetivo
   diario no limita el recorrido ni sustituye esta comprobación.

## Qué significa comprobación inicial

Cada familia del apartado debe tener dos unidades independientes con respuesta
correcta cuando existen, o una si el material solo contiene una unidad, sin
errores vigentes. Las variantes redundantes cuentan como una sola unidad.
Un error de otra familia del mismo apartado también impide cerrarlo.

Es una verificación inicial del **material con preguntas disponibles**, no una
certificación de dominio de todo el manual o de un tema. No inventa cobertura
para contenido sin preguntas. La retención y la variedad espaciada conservan
sus comprobaciones posteriores; repeticiones inmediatas no se convierten en
evidencia espaciada. El historial anterior sigue siendo evidencia utilizable.

El chequeo inicial del apartado ya no queda condicionado por el antiguo 40 %
de corrección o la reserva del 30 % de temas nuevos. La enseñanza puede ocupar
el bloque completo aunque el objetivo diario esté cubierto. Una intervención
puede incluir preguntas ya vistas de ese mismo apartado, según el contrato
existente del servidor, para contrastar y reforzar; no se usa ese mecanismo
para introducir apartados posteriores.

## Repasos y continuidad

Los repasos vencidos se toman únicamente de apartados anteriores ya comprobados,
sin mezclar contenido nuevo. Se intercala un repaso después de una actividad
de aprendizaje; después del repaso se vuelve al apartado pendiente. La actividad
más reciente se clasifica con la evidencia existente antes de su sesión, para
evitar cadenas indefinidas de repasos. Si toda la comprobación inicial está hecha,
la continuación se centra en los repasos que correspondan.

Si una dificultad sigue aplazada, no se abre un tema nuevo para ocultarla.
Se puede continuar leyendo el mismo apartado mientras llega su comprobación,
sin crear respuestas ni alterar el aplazamiento. Si otra familia del mismo
apartado es elegible, puede trabajarse sin saltar de apartado.

La API mantiene las comprobaciones de cuenta, preferencia de origen y permiso
antes y después de leer. El servidor continúa autorizando cada pregunta y
validando la sesión exacta y sus respuestas. No se modifican base de datos,
permisos, activaciones, preguntas ni historial. Se inspeccionaron en modo lectura
los contratos desplegados `journey` y `section_block`: ya admiten esta lectura
previa para preguntas autorizadas sin exigir una racha de errores.

## Progreso del alumno

`Ver mi progreso` muestra dos datos: respuestas de hoy y apartados con
comprobación inicial. Una nota breve recuerda que se seguirá repasando.
El reparto de minutos, las cinco fases, familias, memoria y contadores de motor
se retiran de esa presentación; sus datos permanecen en el modelo.

## Verificación

Las pruebas recorren 68 apartados de 34 temas, reconstruyendo el plan después de
cada bloque. Incluyen evidencia insuficiente, redundancia, errores persistentes,
objetivo superado, aplazamientos, anclajes ausentes, orden real del manual,
aislamiento del banco protegido, lectura antes de práctica y continuidad.

La vista sintética usa el adaptador y el componente reales en tres tamaños.
Comprueba también el progreso abierto, títulos largos, lectura durante espera,
reintento, ausencia de desbordamiento y accesibilidad. No usa una cuenta real ni
escribe respuestas de alumnos; no sustituye una sesión autenticada completa.
