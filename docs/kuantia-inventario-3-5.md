# Kuantia 3.5 · Inventario de continuidad y pruebas de Administrativo C1

Corte del 26 de diciembre de 2026. La versión anterior se compara contra [la aplicación clásica en main](https://github.com/antoniourutz-dev/quantia/tree/c326c7015f0478a8a5a3bd65f09bd6b7af97e8c8). La segunda referencia es [el laboratorio 3.4](https://github.com/antoniourutz-dev/quantia/tree/029769834bf39c1ea527ea2ec8308474990c4299/src/features/labC1). La columna de 3.5 describe esta rama de pruebas.

**Alcance.** Se ha inventariado la navegación completa y se han contrastado los recorridos de alumno con los componentes de cada área. El catálogo anterior tiene 23 vistas en `ShellView` y 77 ficheros de implementación en `src/components`, además de los módulos de lectura, audio, memoria, aptitudes y navegación. El acceso, las autorizaciones y los servicios transversales se recogen por separado. Es un inventario funcional por recorrido. La existencia de código no demuestra que todos los alumnos dispongan de un permiso ni que el contenido de cada tema esté terminado.

**Cómo leer la tabla.** «Clásica» significa que la función continúa en la aplicación completa de la rama. Para usarla hacen falta sus permisos habituales. «Parcial» marca un límite pendiente antes de sustituir la aplicación. «Local» significa que el cambio se conserva para esa cuenta y ese origen en el navegador. Los dominios de dos previews distintas no comparten localStorage.

## Las 23 vistas anteriores

| Vista anterior | Qué podía hacer el usuario | Laboratorio 3.4 | Laboratorio 3.5 y límites |
|---|---|---|---|
| `dashboard` | Consultar plan, pendientes, progreso, actividad, accesos y oposición | Hoy, horario semanal, mapa, práctica libre | Hoy mantiene el plan y admite accesos configurables, límites diarios, origen y reanudación. El cambio de oposición continúa en la clásica. |
| `gold-learning` | Elegir tema, ruta docente, mapa de conocimiento, lección, práctica vinculada, revisión y tutor bajo permisos | Lector y práctica por sección disponibles. GOLD protegido en la clásica | Parcial. El itinerario de C1 adapta preguntas, enlaza material y comprueba transferencia. Tutor, generación, evaluación y expediente GOLD siguen en su entorno protegido. |
| `aptitudes` | Elegir familia, dificultad, mezcla, revisar respuestas y perfil | Ocho familias, lectura y criterio profesional | Sesiones rápidas, series largas cronometradas o con pistas y reflexión privada. Se recupera el progreso de las series avanzadas. |
| `study` | Escoger temario, bloque, rango y continuar estudio | Recursos por tema y banco | Estudiar → Banco filtra por tema y rango. Lectura sin puntuar y reanudación. Los bloques de leyes generales de otras oposiciones siguen en la clásica. |
| `study-bank` | Buscar por tema, número o texto, paginar y consultar explicación, notas y marcas | Filtros y páginas de ocho, solución y práctica | Añade intervalo, páginas de 8, 16, 32 o 50, lectura y cuaderno. La resolución se verifica contra las preguntas autorizadas. |
| `study-notes` | Reunir notas y subrayados, volver al texto o pregunta | Marcas de documentos y lector, sin cuaderno de preguntas | Mis marcas combina documentos y cuaderno. Permite buscar por nota, tema y tipo, filtrar posibles erratas y consultar las anotaciones anteriores de la cuenta en lectura. |
| `study-topics` | Ver nombres breves, índice, documentación, esquemas, búsqueda, glosario, ajustes, progreso, anotación y práctica vinculada | Lector completo, pero títulos oficiales extensos en las listas | Los 34 temas tienen nombres breves en navegación, mapa, búsquedas, selección, preguntas y repaso. Enunciado oficial desplegable. Se conservan el lector, tarjetas, esquemas interactivos y enlaces contrastados contra la versión del manual. |
| `study-audio` | Buscar, filtrar, reproducir, variar velocidad, gestionar cola, reanudar y pasar a práctica | Recuperado con reproductor flotante y posición por usuario | Se conserva en Hoy y Estudiar, con acceso contextual desde los temas con audio. La escucha se suspende durante el test. La posición de prueba es local. |
| `study-memory` | Aprender normativa con Academia, Calculadora, Diccionario, Atlas de leyes, Entrenamiento y Plazos | Seis herramientas protegidas y tarjetas de repaso | Se mantiene la comprobación de permisos. Tarjetas por tema, olvido, intervalos y contraste con preguntas reales. Poder evocar la tarjeta es distinto de acertar un test. |
| `study-active` | Avanzar y retroceder leyendo preguntas, explicar, anotar, continuar | Banco paginado, sin secuencia de lectura independiente | Leer sin puntuar desde Banco y Estudiar sin puntuar desde Casos. Enunciado del caso, fuente si consta, solución razonada, salto, reanudación y paso a práctica. |
| `test-selection` | Test por temario, temas y apartados, casos, desafío, personalizado, errores, bloque corto y simulacro | Cinco modalidades libres y simulacro separado | Entrenar incorpora bloque corto, apartados combinables, tema completo, materia, series de casos, rango, periodos recientes y supuesto adicional. Examinarme conserva 50 o 100 preguntas. |
| `test-active` | Navegar, marcar dudas, temporizar, configurar texto, mezclar opciones seguras, mostrar apoyos y reanudar | Corrección al responder o al entregar, reloj y revisión | Añade registro opcional de seguridad, evocación antes de ver opciones, letra, enfoque, mezcla segura, pistas explícitas, vuelta atrás y guardado de un bloque de teoría o casos por cuenta. El plazo sigue corriendo. |
| `stats` | Ver cifras globales, simulador de nota, mapa de bloques, hábitos y evolución | Expediente, cobertura, últimas sesiones, recuperación y horizonte | Mi progreso añade simulación configurable, historial filtrable y comparación temporal de teoría, racha, seguridad y comprobación con otra pregunta. Se distinguen las métricas de los casos y aptitudes. |
| `test-results` | Revisar, comparar nota, analizar cambios y errores, repetir fallos, anotar y reportar | Explicaciones, causas, tiempos, nota neta, filtros, acceso a recursos | Añade desglose por supuesto, alta seguridad fallida, acierto con duda, repetición de pendientes y anotación. Los supuestos siempre se repiten completos. Las incidencias quedan como borrador privado. |
| `settings` | Fijar fecha, presupuesto de repaso y nuevas, modalidades, origen, ayudas, penalización y oposiciones visibles | Calendario, minutos, fecha, filtros de test, historial opcional y borrado | Preferencias de Hoy, límites, origen, accesos, mezcla, ayudas, tamaño y penalización locales. Permisos, oposiciones y cuenta permanecen en la clásica. |
| `admin-questions` | Crear, importar, editar y revisar preguntas, respuestas, explicaciones e incidencias | Clásica | Clásica. Sin editor ni publicación desde el laboratorio. |
| `admin-dashboard` | Supervisar actividad, accesos, indicadores y utilidades internas | Clásica | Clásica. Sin datos de prueba en las tablas de alumnado. |
| `admin-content` | Gestionar materiales, versiones, revisión editorial y publicación | Clásica | Clásica. El lector solo recibe documentos publicados. |
| `admin-students` | Gestionar cuentas, oposiciones, asignaciones y expedientes | Clásica | Clásica. El alumno de prueba carece de controles administrativos. |
| `admin-catalogs` | Mantener catálogos y configuración de contenidos | Clásica | Clásica. El piloto utiliza el catálogo C1 autorizado. |
| `admin-audio` | Gestionar episodios, enlaces y publicación | Clásica | Clásica. La escucha solo utiliza episodios publicados. |
| `admin-quality` | Supervisar calidad, incidencias, revisión, permisos de funciones e IA | Clásica | Clásica. El envío real de incidencias necesita un entorno de datos aislado. |
| `telemetry` | Consultar diagnósticos internos | Clásica | Clásica. Sin envío de resultados experimentales a la telemetría del alumnado. |

## Recorridos de alumno y reglas que deben mantenerse

| Operación | Versión anterior | Qué comprobar en 3.5 |
|---|---|---|
| Diagnóstico e itinerario | Misión diaria por dificultad, vencimientos, origen y disponibilidad | En Hoy se ofrecen 10, 20, 30 o 60 minutos. El horario permite días de descanso, la víspera restringe la práctica automática y el examen detiene la carga. Los límites de repaso y preguntas nuevas pueden reducir el bloque. Los intentos de teoría se deduplican por pregunta y sesión. |
| Selección pedagógica | Repaso separado y práctica de apartados | Se priorizan fallos repetidos y errores con alta seguridad. Se intercalan temas cuando hay variedad. El plan explica su composición y los motivos que el alumno ha registrado. |
| Test por temario y bloque corto | Temario de la oposición, cantidad, selección corta | Entrenar → Bloque corto inicia cinco preguntas. A tu medida sin temas marcados usa el banco de teoría autorizado, con cantidad libre de 1 a 100 y orden equilibrado, aleatorio o numérico. |
| Temas y apartados | Selección de una o varias secciones y cantidades prefijadas | Entrenar → Temas permite combinar apartados o solicitar el tema completo. Las preguntas transversales permanecen en el tema completo. Ningún filtro se amplía para rellenar un bloque. |
| Práctica personalizada | Origen, intervalo, temas, orden, cantidad, apoyos y caso adicional | Selección de varios temas, rango optativo, fuente, estado, bloque con caso completo y configuración guardada. Corrección inmediata o al final, sin tiempo o con 45, 60, 90 o 120 segundos por pregunta. |
| Corregir fallos | Todo el historial, último día, últimos test, tipo de error | Se filtra el último intento disponible, con ventanas de 24 horas o 1, 3, 5 o 10 sesiones. Se distinguen fallos, repetición, alta seguridad fallida, dudas y blancos. Tras entregar se pueden repetir los pendientes de ese mismo bloque. |
| Casos | Materias verificadas, recomendación, pendientes, lectura, resolución y series completas | Se reutiliza la clasificación editorial. Los casos sin clasificar se mantienen en Otros. Hay filtro por estado, caso recomendado y serie con todos los resultados visibles. En cada transición se conserva el enunciado correcto y el orden del caso. Solo una resolución en una sesión con todas sus preguntas contestadas cuenta como completa. |
| Desafío | Dominio de teoría, progreso de casos y mapa | Desafío muestra cobertura y pendientes por tema. Para consolidar se exigen dos aciertos sin duda y separados al menos 24 horas. El seguimiento del 80 % en un caso es orientativo. |
| Simulacro | 50 o 100 preguntas, reloj, dudas, revisión, entrega y nota neta | Muestreo repartido entre temas, sin pistas ni soluciones hasta la entrega. Los cambios de respuesta, preguntas en blanco y errores se revisan después. Marcar una duda ya contestada permite resolverla en segunda vuelta sin mostrar la elección previa. La entrega compara su efecto neto sobre diez y registra un solo resultado por pregunta. Se puede practicar sin penalización, con un cuarto o un tercio por fallo. El usuario debe contrastar el baremo con su convocatoria. |
| Pausar y continuar | Borrador, navegación y control del tiempo | Guardar y salir conserva el orden, selecciones, seguridad y tiempos. Al volver se contrasta el catálogo y se vuelven a cargar las preguntas. Si cambian las opciones se rechaza la recuperación. Se confirma antes de sustituir otro bloque. Un bloque cronometrado vencido se corrige al abrirlo. |
| Estudiar y anotar preguntas | Subrayados, notas y aviso de posible errata | Se puede anotar en el banco, lectura, corrección inmediata y resultados. Se marcan concepto, plazo, excepción o duda. La consulta opcional de notas y subrayados v2 de la cuenta se limita a preguntas autorizadas. Las modificaciones del laboratorio son locales. La marca privada de errata no abre una incidencia real. |
| Manual y recursos | Manual, repaso, cuaderno, soluciones, errores, glosario y esquema cuando existe | El lector mantiene índice, posición, búsqueda, glosario, esquemas, notas y práctica vinculada. Ante una versión distinta del manual se pide reabrir el tema. El título oficial y la redacción de la pregunta no se abrevian dentro del material original. |
| Audio y memoria | Reproductor, avance guardado y memoria legislativa por permiso | Se prueba la pausa automática del audio antes de contestar, la persistencia separada, los olvidos de tarjetas a diez minutos y la secuencia de 1, 3, 7 y 14 días. Los permisos se revalidan al recuperar el foco. |
| Psicotécnicos | Relojes, jeroglíficos, velocímetros, figuras, dominós, tablas, lógica y gráficos | Acceso rápido y series avanzadas. Bloques mixtos de 8, 16, 40 o 160, tres niveles, pistas, contrarreloj, repaso de pendientes y reanudación. El historial de series avanzadas es local y alimenta el resumen de aptitudes. |
| Competencias | Lectura, criterio profesional y reflexión privada | Series avanzadas → Competencias. Estilo de trabajo admite 16, 40, 80 o 160 afirmaciones. Las respuestas privadas se descartan al salir, sin puntuación, borrador ni historial de rendimiento. |
| Análisis | Evolución, fallos recuperados, hábitos, cobertura, simulación y revisión de decisiones | Mi progreso ofrece comparación con el periodo anterior, racha, tiempos cuando constan y resultados por confianza. Se puede variar el porcentaje de acierto, los blancos, la penalización y el objetivo en el simulador. |

## Qué queda fuera del laboratorio de alumno

| Área | Continuidad y comprobación pendiente |
|---|---|
| Autenticación y rol restringido | La aplicación clásica mantiene acceso normal, recuperación, menú por perfil y visor restringido. El laboratorio requiere acceso válido a Administrativo C1 y rechaza el rol de visor. Se vuelve a verificar la cuenta al iniciar un bloque. |
| Catálogos distintos de Administrativo C1 | Continúan en la clásica los selectores de otras oposiciones, leyes generales por artículo o bloque, preguntas oficiales de convocatorias previas y material particular. Un enunciado privado o pendiente de revisión nunca se rellena con una pregunta inventada. |
| Material y edición | Se conservan en su entorno los bancos privados, revisión de explicaciones, publicación y control de erratas. Queda probar el circuito completo de envío y resolución en una base de ensayo antes de activar escrituras. |
| Cuenta y persistencia | Las anotaciones históricas v2 y el historial permitido se consultan con permisos de usuario. Para probar sincronización entre dispositivos, migración de subrayados antiguos, borradores y resolución de conflictos se requiere almacenamiento de ensayo. El laboratorio no replica la cuenta ni hace cambios en las tablas de alumnado. |
| Navegación, idiomas e instalación | La rama conserva el sitio instalable, caché y opciones de idioma en la aplicación clásica. El piloto utiliza castellano y requiere conexión. Quedan la paridad de textos en euskera y las pruebas de instalación, conexión intermitente y recuperación en dispositivos físicos. |
| Servicios protegidos | Conservar el acceso real a GOLD, IA y administración en su entorno evita generar consumos o registros del piloto en cuentas reales. Validar cada bandera y rol con datos de ensayo antes de reemplazar navegación o activar esos servicios. |
| Evidencia de preparación | El plan cuenta actividad observada. La lectura y la escucha orientan la práctica. La validez de una prueba de oposición requiere el banco definitivo, distribución de ejercicios, tiempos y penalización de la convocatoria. |

## Cómo se evalúa el aprendizaje

1. **Evocación antes de reconocer.** En Entrenar se puede activar Recordar sin pistas. El alumno formula la respuesta, revela opciones y contesta. El sistema solo puntúa la elección corregible.
2. **Seguridad declarada.** Indicar Con seguridad, Con dudas o Al azar es voluntario. Un fallo con alta seguridad gana prioridad de revisión y otra pregunta de su apartado cuando la hay. Un acierto con duda, al azar o con apoyo interrumpe la progresión hacia dominio. No se asigna confianza a respuestas sin declaración.
3. **Corrección explicada.** El alumno puede indicar por qué falló y anotar con sus palabras la regla o la excepción aplicable. La repetición inmediata ayuda a corregir, pero no satisface el intervalo de consolidación.
4. **Transferencia diferida.** La comprobación de Mi progreso utiliza una pregunta diferente del mismo tema y apartado, sin intento previo registrado. Deben haber transcurrido al menos 24 horas desde el último fallo no vacío del grupo y debe tratarse de otra sesión. Se registra una observación por oportunidad. Una omisión o un acierto con dudas no suma al numerador. Escasez de variantes y cambios de historial afectan a la medida.
5. **Agenda y carga.** El ritmo se adapta a la mediana de tiempos recientes válidos y un margen de corrección. Los fallos y dudas se reabren a los diez minutos. Los aciertos sin duda avanzan con separaciones de 1, 3, 7, 14 y 30 días. La guía combina preguntas nuevas, repaso y variaciones del mismo apartado dentro del tiempo y límites disponibles.
6. **Decisiones de examen.** Tras entregar se pueden revisar las dudas, el coste de cambiar una respuesta correcta y el efecto de dejar preguntas en blanco. La nota simulada es el resultado de los parámetros elegidos. No se ofrece probabilidad de plaza.

### Fundamento y límites

- [Agarwal, Nunes y Blunt, 2021](https://eric.ed.gov/?id=EJ1319572). Revisión de investigación aplicada sobre recuperación activa.
- [Butler, Karpicke y Roediger, 2008](https://pubmed.ncbi.nlm.nih.gov/18605878/). Corrección y retención tras aciertos con baja confianza.
- [Butterfield y Metcalfe, 2001](https://pubmed.ncbi.nlm.nih.gov/11713883/). Corrección de errores cometidos con elevada confianza.
- [Brunmair y Richter, 2019](https://pubmed.ncbi.nlm.nih.gov/31556629/). La utilidad de alternar contenidos depende del material y la similitud entre categorías.

Las investigaciones motivan la elección de actividades. Los intervalos, umbrales, pesos y métricas concretas son decisiones de diseño que requieren validación en C1. Compartir un apartado es una aproximación al uso de la misma regla. La medición mejora cuando un editor confirma las parejas de preguntas.

## Prueba de aceptación antes de decidir un cambio de versión

| Prueba | Criterio observable |
|---|---|
| Acceso y aislamiento | Una cuenta sin asignación no recibe el catálogo. Una pérdida de permiso bloquea el recurso. No se escriben intentos ni anotaciones de prueba en las tablas de alumnado. Los borradores no contienen enunciados, claves correctas ni credenciales. |
| Cambio de versión | Los nombres breves conservan el enunciado buscable. Los filtros y preferencias admiten los datos de 3.4. Los datos locales de una cuenta no se muestran a otra. |
| Flujo libre y guiado | Elegir apartado, rango y preguntas recientes. Guardar a mitad, volver a identificarse, terminar, repetir fallos y comprobar el nuevo itinerario. Una pista nunca debe producir dominio por sí sola. |
| Material y lectura | Abrir el manual, leer, marcar, reanudar, escuchar, pausar al practicar, recuperar una tarjeta y pasar a un test. Leer todos los casos sin puntuar y cambiar de supuesto sin perder el contexto. |
| Examen | Confirmar penalización y duración con las bases. Validar que la solución aparece al entregar, que un plazo vencido no admite más respuestas y que la nota coincide con el cálculo manual. |
| Equipo y accesibilidad | Revisar tamaños desde 320 a 3440 px, navegación por teclado, zoom, lectura, audio en segundo plano e interrupciones. Repetir en teléfonos físicos y conexión de datos. |
| Material definitivo | Revisar enlaces de cada apartado, variantes, claves, explicaciones, fuentes, posibles anulaciones, plazos y cobertura real de audio. Verificar los enunciados completos con el equipo editorial. |
| Eficacia y sesgos | Reservar preguntas inéditas equivalentes, con distribución por materia y dificultad. Comparar práctica libre y guiada con la misma duración y una prueba común inicial y final. Medir a 7 y 21 días nota neta, aciertos sin dudas en casos nuevos, errores seguros, blancos y minutos. Registrar participación, abandonos y tamaño de muestra. Solo interpretar diferencias con datos suficientes. |

### Controles reproducibles

En un entorno de ensayo con las variables de la cuenta simulada de Playwright se ejecutan los siguientes controles.

```sh
npx tsc --noEmit
npm run lint
npm test
VERCEL_ENV=preview npx playwright test e2e/playwright/labC1.spec.ts
VERCEL_ENV=production npm run build
```

La prueba de navegador simula acceso, progreso, audio y documentos. Sus volúmenes verifican el comportamiento de la interfaz y nunca se publican como existencias definitivas. Una compilación local con destino de producción debe excluir `laboratorio-c1.html` y `demo-c1.html`. La revisión de la rama y el piloto con alumnos autorizados son pasos independientes. Este inventario no autoriza el despliegue en producción.

Los ficheros de referencia son [la definición de vistas](../src/features/authenticatedShell/shellTypes.ts), [la navegación](../src/features/kuantia3/Workspace.tsx), [el laboratorio](../src/features/labC1/App.tsx), [la práctica libre](../src/features/labC1/free.ts), [la planificación](../src/features/labC1/route.ts), [las medidas de aprendizaje](../src/features/labC1/insights.ts) y [los recorridos de aceptación](../e2e/playwright/labC1.spec.ts).
