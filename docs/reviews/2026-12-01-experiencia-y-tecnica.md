# Kuantia: revisión visual, de usabilidad y técnica

Fecha: 1 de diciembre de 2026. Aplicación: https://kuantia.vercel.app/.

## Alcance y conclusión

Se revisaron la aplicación publicada y el código de producción `0e6e2d8e476fcd3b682a26ae8f379292eac8f21a`. Se recorrieron Temario, lector, selección de test, sesión de preguntas, Banco de preguntas, Estudio guiado, Mis notas y subrayados, Estadísticas y Ajustes. Se comprobó el lector y la práctica a 390 × 844, además del escritorio. La sesión de prueba se abandonó sin responder preguntas.

La plataforma tiene una base visual coherente y funciones útiles, pero necesita reducir controles simultáneos y mejorar la claridad de sus estados. La principal prioridad técnica observada es evitar conclusiones de rendimiento cuando falla la carga de estadísticas. Añadir más paneles o efectos visuales no resolvería esa falta de claridad.

No se evaluó ni modificó la corrección del contenido académico, las respuestas, las explicaciones, el temario, los materiales publicados ni los algoritmos de aprendizaje. Tampoco se realizaron pruebas de carga, un examen de seguridad del servidor ni una auditoría exhaustiva de accesibilidad. Los tiempos de carga observados no equivalen a métricas de rendimiento reproducibles.

## Cambios realizados en este incremento

| Área | Cambio y comportamiento resultante |
| --- | --- |
| Lector | Mis marcas permanece cerrado al entrar, también en monitores de más de 1.800 píxeles. Se abre desde su botón. |
| Lector | Escape cierra primero el panel abierto; otro Escape vuelve al temario. Un resultado de búsqueda ya no abre automáticamente Mis marcas en pantallas anchas. |
| Temario y esquemas | Eliminados los bloques promocionales «Laboratorio jurídico» en los dos lugares donde aparecían. Se conservan los materiales y las actividades integradas de los temas. |
| Test | Retirados Añadir/Editar nota y Reportar errata. Se conservan los subrayados y la consulta de las notas existentes. La edición de notas sigue disponible en sus pantallas de gestión. |
| Peticiones del test | Eliminada la consulta de reportes de erratas al entrar en una sesión, al no existir ya ese control. |
| Lectura | Ancho inicial de lectura acotado y centrado. Las preferencias de anchura previamente guardadas se respetan y siguen disponibles las opciones amplio y completo. |
| Móvil | Controles de las barras y paneles del lector con altura mínima de 44 píxeles. Etiquetas de herramientas algo mayores. |
| Teclado y movimiento | Indicador de foco común y respeto de la preferencia del dispositivo para reducir animaciones y transiciones. |
| Carga del manual | Se comparte la petición de una misma versión dentro de cada carga del lector, evitando solicitar dos veces el manual cuando es también material de apoyo. |
| Compatibilidad técnica | Renombrado el módulo de cálculo a `atlasSimulationModel.ts`: el nombre anterior colisionaba con `AtlasSimulations.tsx` en Windows y provocaba importaciones equivocadas. No se modificó el cálculo. |

## Hallazgos pendientes, ordenados por impacto

P1: siguiente incremento prioritario. P2: mejora de producto. P3: mantenimiento o evolución.

| Prioridad | Hallazgo y evidencia | Mejora concreta | Criterio de aceptación |
| --- | --- | --- | --- |
| P1 | Estadísticas mostró un aviso de telemetría incompleta junto con «Acierto observado: Sin datos», un 0 % y «Estás fallando más». | Distinguir datos ausentes, cero real, datos parciales y errores. Suspender los juicios de tendencia cuando falte la base de comparación. | Un fallo de carga nunca produce un porcentaje de rendimiento inventado ni una conclusión negativa sin evidencia. |
| P1 | La misma pantalla ofreció una recomendación de «0 preg.» con una acción de repaso. | No construir una recomendación ejecutable con un lote vacío. Mostrar estado de carga, recuperación o selección manual. | Todo botón que inicia práctica prepara al menos una pregunta elegible o explica la indisponibilidad antes de iniciar. |
| P1 | El lector declara `aria-modal`, pero carece de gestión explícita del foco inicial, contención del recorrido Tab y restauración al cerrar. | Completar el comportamiento de diálogo, incluidos paneles superpuestos en móvil y retorno al control de origen. | Se puede abrir, recorrer y cerrar íntegramente con teclado sin alcanzar controles de la página de fondo. |
| P1 | La carga de marcas y progreso usa capturas de error silenciosas en `StudyTopicReader`. El guardado periódico conserva el estado pendiente para reintentar, pero no informa al alumno de esa situación. | Estados discretos «Guardando», «Guardado» y «Sin sincronizar», con reintento; diferenciar fallo de carga de ausencia de marcas. | Una desconexión no parece una pérdida de anotaciones ni confirma un guardado que no ha ocurrido. |
| P2 | Las tarjetas del temario repiten hasta siete acciones; en escritorio aparecen dos columnas con títulos largos. | Una acción principal de continuar/abrir y acceso secundario progresivo a formatos, manteniendo accesibles las rutas actuales. | El alumno identifica el siguiente paso sin comparar siete botones en cada tarjeta. |
| P2 | Banco, Estudio guiado y Notas repiten títulos o introducciones entre la cabecera general y el componente. | Una única cabecera por pantalla, con título, propósito breve y controles relevantes. | Cada vista tiene una jerarquía clara y evita dos encabezados con el mismo nombre. |
| P2 | Notas mezcla marcas del temario y notas de preguntas, con dos búsquedas y dos sistemas de categorías. El ámbito de preguntas puede empezar en «Todas» las oposiciones. | Diferenciar las dos colecciones con un selector explícito y contexto de oposición visible; dar prioridad a la oposición activa. | La búsqueda y los filtros dejan claro qué colección y oposición están consultando. |
| P2 | Algunas ayudas y etiquetas tienen 10–12 píxeles y colores muy claros; el lector tenía controles de unos 25–32 píxeles de alto. | Completar escala tipográfica, contraste y objetivos táctiles en toda la aplicación. La primera corrección se limita al lector. | Revisión visual a 390 píxeles, zoom del 200 %, teclado y temas de lectura, sin pérdida de controles ni textos críticos. |
| P2 | La selección de práctica reúne sesión del día, cinco modos y un listado largo de temas. | Dar prioridad a continuar; agrupar decisiones avanzadas dentro del modo seleccionado y conservar la configuración al volver. | El recorrido «continuar → responder → siguiente» tiene una acción dominante por paso. |
| P2 | Ajustes contiene muchos grupos y algunas entradas no muestran nombre accesible en la inspección de la interfaz. | Asociar etiquetas a fecha y cantidades, separar objetivo de examen y preferencias de interfaz, e informar de cambios sin guardar. | Todos los campos tienen nombre accesible y la respuesta a Guardar es inequívoca. |
| P2 | La advertencia de telemetría no explica qué partes de Estadísticas siguen siendo fiables. | Explicar qué bloque falta y permitir reintentar solo esa carga; mantener visibles los datos válidos. | Un fallo de un bloque no invalida visualmente toda la página ni presenta valores provisionales como definitivos. |
| P3 | Hay componentes grandes: lector, sesión de test, estadísticas y shell concentran muchas responsabilidades. | Extraer carga/estado y secciones de interfaz en cambios pequeños, manteniendo contratos y pruebas. | Cada extracción conserva comportamiento y reduce el alcance de las regresiones. |
| P3 | La PWA usa actualización automática y activación inmediata del nuevo service worker. | Verificar actualización durante un test, conservación de sesión y funcionamiento al recuperar conexión. | Una nueva publicación no obliga a perder respuestas ni presenta una interfaz mezclada entre versiones. |
| P3 | Existen buenas bases de partición de código, pero no se midieron las cargas con un perfil reproducible. | Presupuestos por ruta y mediciones de primera entrada y retorno, con red móvil y caché fría/caliente. | Registrar tamaño transferido, estabilidad visual y respuesta a interacción con el mismo procedimiento antes y después. |

## Aspectos que conviene conservar

- Identidad de color y navegación general reconocibles, con una barra inferior específica para móvil.
- Acceso rápido de la sesión a la siguiente pregunta, bandera de duda y mapa de preguntas.
- Separación entre lectura y práctica, ajustes de letra y tres temas de lectura.
- Persistencia de progreso y anotaciones; reintentos de guardado y mecanismos de recuperación existentes.
- Carga diferida de secciones pesadas y separación de dependencias de gráficos, Markdown y administración.
- Sanitización del Markdown y cabeceras de protección declaradas en Vercel. Su presencia en código no constituye una certificación de seguridad.

## Verificación y límites

Las pruebas relevantes del test y de los simuladores se ejecutaron después de los cambios; se adaptó la comprobación que antes exigía el laboratorio. Se añadió una regresión para apertura del lector en escritorio ancho, cierre con Escape y eliminación de la petición duplicada. La compilación y esas comprobaciones se ejecutan también en una construcción previa con las dependencias del archivo de bloqueo antes de publicar.

## Segundo incremento: fiabilidad y navegación

Las prioridades P1 anteriores ya tienen estas correcciones:

- Estadísticas distingue valores ausentes de ceros reales. Conserva los indicadores válidos durante una carga parcial y evita juicios de rendimiento y proyecciones sin datos. Un error inicial se presenta como un fallo recuperable, sin confundirlo con una cuenta sin historial.
- La recomendación usa el número de preguntas del plan ejecutable. Si no hay un lote positivo, ofrece volver a la selección de test y no inicia una sesión de cero preguntas.
- El lector informa de carga, cambios pendientes, guardado en curso, confirmación y fallo de sincronización. Las marcas que no se han podido cargar no se presentan como una colección vacía.
- El progreso pendiente se conserva por usuario, documento y versión cuando el almacenamiento del navegador está disponible. Se recupera al abrir el lector y se reintenta al volver la conexión. Los guardados del mismo documento se serializan y una respuesta antigua no elimina un borrador posterior.
- El lector, sus paneles móviles y los diálogos de tarjetas y subrayados reciben el foco al abrirse, contienen Tab cuando corresponde y devuelven el foco al control de origen. Se conserva la navegación normal de los paneles de escritorio.
- Reintentar un documento fallido realiza una nueva carga sin navegar a la misma ubicación.

Se mantienen el contenido académico, las fórmulas de aprendizaje y la estructura de datos del servidor. Las comprobaciones incluyen fallos de red, recuperación de borradores, cierre con Escape, Tab y Shift+Tab, recomendaciones vacías y porcentajes reales de cero.

La siguiente actuación recomendada es simplificar tarjetas, cabeceras y filtros sobre los recorridos actuales, con comprobación en móvil. No se recomienda reconstruir la aplicación ni añadir más módulos para resolver estos problemas.
