# Kuantia: revisi�n visual, de usabilidad y t�cnica

Fecha: 1 de diciembre de 2026. Aplicaci�n: https://kuantia.vercel.app/.

## Alcance y conclusi�n

Se revisaron la aplicaci�n publicada y el c�digo de producci�n `0e6e2d8e476fcd3b682a26ae8f379292eac8f21a`. Se recorrieron Temario, lector, selecci�n de test, sesi�n de preguntas, Banco de preguntas, Estudio guiado, Mis notas y subrayados, Estad�sticas y Ajustes. Se comprob� el lector y la pr�ctica a 390 x 844, adem�s del escritorio. La sesi�n de prueba se abandon� sin responder preguntas.

La plataforma tiene una base visual coherente y funciones �tiles, pero necesita reducir controles simult�neos y mejorar la claridad de sus estados. La principal prioridad t�cnica observada es evitar conclusiones de rendimiento cuando falla la carga de estad�sticas. A�adir m�s paneles o efectos visuales no resolver�a esa falta de claridad.

No se evalu� ni modific� la correcci�n del contenido acad�mico, las respuestas, las explicaciones, el temario, los materiales publicados ni los algoritmos de aprendizaje. Tampoco se realizaron pruebas de carga, un examen de seguridad del servidor ni una auditor�a exhaustiva de accesibilidad. Los tiempos de carga observados no equivalen a m�tricas de rendimiento reproducibles.

## Cambios realizados en este incremento

| Area | Cambio y comportamiento resultante |
| --- | --- |
| Lector | Mis marcas permanece cerrado al entrar, tambi�n en monitores de m�s de 1.800 p�xeles. Se abre desde su bot�n. |
| Lector | Escape cierra primero el panel abierto; otro Escape vuelve al temario. Un resultado de b�squeda ya no abre autom�ticamente Mis marcas en pantallas anchas. |
| Temario y esquemas | Eliminados los bloques promocionales �Laboratorio jur�dico� en los dos lugares donde aparec�an. Se conservan los materiales y las actividades integradas de los temas. |
| Test | Retirados A�adir/Editar nota y Reportar errata. Se conservan los subrayados y la consulta de las notas existentes. La edici�n de notas sigue disponible en sus pantallas de gesti�n. |
| Peticiones del test | Eliminada la consulta de reportes de erratas al entrar en una sesi�n, al no existir ya ese control. |
| Lectura | Ancho inicial de lectura acotado y centrado. Las preferencias de anchura previamente guardadas se respetan y siguen disponibles las opciones amplio y completo. |
| M�vil | Controles de las barras y paneles del lector con altura m�nima de 44 p�xeles. Etiquetas de herramientas algo mayores. |
| Teclado y movimiento | Indicador de foco com�n y respeto de la preferencia del dispositivo para reducir animaciones y transiciones. |
| Carga del manual | Se comparte la petici�n de una misma versi�n dentro de cada carga del lector, evitando solicitar dos veces el manual cuando es tambi�n material de apoyo. |
| Compatibilidad t�cnica | Renombrado el m�dulo de c�lculo a `atlasSimulationModel.ts`: el nombre anterior colisionaba con `AtlasSimulations.tsx` en Windows y provocaba importaciones equivocadas. No se modific� el c�lculo. |

## Hallazgos pendientes, ordenados por impacto

P1: siguiente incremento prioritario. P2: mejora de producto. P3: mantenimiento o evoluci�n.

| Prioridad | Hallazgo y evidencia | Mejora concreta | Criterio de aceptaci�n |
| --- | --- | --- | --- |
| P1 | Estad�sticas mostr� un aviso de telemetr�a incompleta junto con �Acierto observado: Sin datos�, un 0 % y �Est�s fallando m�s�. | Distinguir datos ausentes, cero real, datos parciales y errores. Suspender los juicios de tendencia cuando falte la base de comparaci�n. | Un fallo de carga nunca produce un porcentaje de rendimiento inventado ni una conclusi�n negativa sin evidencia. |
| P1 | La misma pantalla ofreci� una recomendaci�n de �0 preg.� con una acci�n de repaso. | No construir una recomendaci�n ejecutable con un lote vac�o. Mostrar estado de carga, recuperaci�n o selecci�n manual. | Todo bot�n que inicia pr�ctica prepara al menos una pregunta elegible o explica la indisponibilidad antes de iniciar. |
| P1 | El lector declara `aria-modal`, pero carece de gesti�n expl�cita del foco inicial, contenci�n del recorrido Tab y restauraci�n al cerrar. | Completar el comportamiento de di�logo, incluidos paneles superpuestos en m�vil y retorno al control de origen. | Se puede abrir, recorrer y cerrar �ntegramente con teclado sin alcanzar controles de la p�gina de fondo. |
| P1 | La carga de marcas y progreso usa capturas de error silenciosas en `StudyTopicReader`. El guardado peri�dico conserva el estado pendiente para reintentar, pero no informa al alumno de esa situaci�n. | Estados discretos �Guardando�, �Guardado� y �Sin sincronizar�, con reintento; diferenciar fallo de carga de ausencia de marcas. | Una desconexi�n no parece una p�rdida de anotaciones ni confirma un guardado que no ha ocurrido. |
| P2 | Las tarjetas del temario repiten hasta siete acciones; en escritorio aparecen dos columnas con t�tulos largos. | Una acci�n principal de continuar/abrir y acceso secundario progresivo a formatos, manteniendo accesibles las rutas actuales. | El alumno identifica el siguiente paso sin comparar siete botones en cada tarjeta. |
| P2 | Banco, Estudio guiado y Notas repiten t�tulos o introducciones entre la cabecera general y el componente. | Una �nica cabecera por pantalla, con t�tulo, prop�sito breve y controles relevantes. | Cada vista tiene una jerarqu�a clara y evita dos encabezados con el mismo nombre. |
| P2 | Notas mezcla marcas del temario y notas de preguntas, con dos b�squedas y dos sistemas de categor�as. El �mbito de preguntas puede empezar en �Todas� las oposiciones. | Diferenciar las dos colecciones con un selector expl�cito y contexto de oposici�n visible; dar prioridad a la oposici�n activa. | La b�squeda y los filtros dejan claro qu� colecci�n y oposici�n est�n consultando. |
| P2 | Algunas ayudas y etiquetas tienen 10-12 p�xeles y colores muy claros; el lector ten�a controles de unos 25-32 p�xeles de alto. | Completar escala tipogr�fica, contraste y objetivos t�ctiles en toda la aplicaci�n. La primera correcci�n se limita al lector. | Revisi�n visual a 390 p�xeles, zoom del 200 %, teclado y temas de lectura, sin p�rdida de controles ni textos cr�ticos. |
| P2 | La selecci�n de pr�ctica re�ne sesi�n del d�a, cinco modos y un listado largo de temas. | Dar prioridad a continuar; agrupar decisiones avanzadas dentro del modo seleccionado y conservar la configuraci�n al volver. | El recorrido �continuar  responder  siguiente� tiene una acci�n dominante por paso. |
| P2 | Ajustes contiene muchos grupos y algunas entradas no muestran nombre accesible en la inspecci�n de la interfaz. | Asociar etiquetas a fecha y cantidades, separar objetivo de examen y preferencias de interfaz, e informar de cambios sin guardar. | Todos los campos tienen nombre accesible y la respuesta a Guardar es inequ�voca. |
| P2 | La advertencia de telemetr�a no explica qu� partes de Estad�sticas siguen siendo fiables. | Explicar qu� bloque falta y permitir reintentar solo esa carga; mantener visibles los datos v�lidos. | Un fallo de un bloque no invalida visualmente toda la p�gina ni presenta valores provisionales como definitivos. |
| P3 | Hay componentes grandes: lector, sesi�n de test, estad�sticas y shell concentran muchas responsabilidades. | Extraer carga/estado y secciones de interfaz en cambios peque�os, manteniendo contratos y pruebas. | Cada extracci�n conserva comportamiento y reduce el alcance de las regresiones. |
| P3 | La PWA usa actualizaci�n autom�tica y activaci�n inmediata del nuevo service worker. | Verificar actualizaci�n durante un test, conservaci�n de sesi�n y funcionamiento al recuperar conexi�n. | Una nueva publicaci�n no obliga a perder respuestas ni presenta una interfaz mezclada entre versiones. |
| P3 | Existen buenas bases de partici�n de c�digo, pero no se midieron las cargas con un perfil reproducible. | Presupuestos por ruta y mediciones de primera entrada y retorno, con red m�vil y cach� fr�a/caliente. | Registrar tama�o transferido, estabilidad visual y respuesta a interacci�n con el mismo procedimiento antes y despu�s. |

## Aspectos que conviene conservar

- Identidad de color y navegaci�n general reconocibles, con una barra inferior espec�fica para m�vil.
- Acceso r�pido de la sesi�n a la siguiente pregunta, bandera de duda y mapa de preguntas.
- Separaci�n entre lectura y pr�ctica, ajustes de letra y tres temas de lectura.
- Persistencia de progreso y anotaciones; reintentos de guardado y mecanismos de recuperaci�n existentes.
- Carga diferida de secciones pesadas y separaci�n de dependencias de gr�ficos, Markdown y administraci�n.
- Sanitizaci�n del Markdown y cabeceras de protecci�n declaradas en Vercel. Su presencia en c�digo no constituye una certificaci�n de seguridad.

## Verificaci�n y l�mites

Las pruebas relevantes del test y de los simuladores se ejecutaron despu�s de los cambios; se adapt� la comprobaci�n que antes exig�a el laboratorio. Se a�adi� una regresi�n para apertura del lector en escritorio ancho, cierre con Escape y eliminaci�n de la petici�n duplicada. La compilaci�n y esas comprobaciones se ejecutan tambi�n en una construcci�n previa con las dependencias del archivo de bloqueo antes de publicar.

La siguiente actuaci�n recomendada es resolver los estados parciales de Estad�sticas y el foco de los di�logos. Despu�s, simplificar tarjetas y cabeceras sobre los recorridos actuales, con medici�n y comprobaci�n en m�vil. No se recomienda reconstruir la aplicaci�n ni a�adir m�s m�dulos para resolver estos problemas.
