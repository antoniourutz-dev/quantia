# OPE ESKEMA — registro acumulativo de necesidades gráficas y pedagógicas v0.1
2026-11-30 · evidencia: T08 y T09; inspección estática de main/src/features/studyTopics/atlas.ts, StudyAtlas.tsx y AtlasAdvanced.tsx. No son resultados de pruebas de usuario ni compromisos de implementación. Mantener compatibilidad con los atlas existentes y separar código y contenidos.

| ID | Necesidad observada | Cambio propuesto | Aceptación verificable | Prioridad |
|---|---|---|---|---|
| EV-01 | El contrato no distingue tipo de contenido/ejercicio ni vigencia; todas las láminas muestran Estudiar, Reconstruir y Practicar de memoria. T08 D19 documental; T09 redacciones fechadas. | Metadatos de alcance normativo, fecha efectiva/fin, reserva, histórico/documental y elegibilidad de actividad. Advertencia siempre visible, incluso en modo de memoria. | T08 D19 no entra en evaluación de derecho vigente; T09 permite estudiar ambas redacciones y ninguna pregunta descontextualizada; versiones previas conservadas. | P0 |
| EV-02 | El cronograma representa eventos como lista numerada; no duración proporcional ni vías paralelas. T09 permisos 6+11+3 frente 6+22+6 y redacción anterior. | Bandas segmentadas con cantidad/unidad y ventanas de disfrute explícitas; comparar dos o cuatro series. | Totales 20/34 y 19/32 comprobados; barras proporcionales con leyenda textual, accesibles; no hacer coincidir duración de disfrute con ventana de edad. | P1 |
| EV-03 | Tabla de sanciones permite texto, pero no intervalos comparativos ni fronteras. | Visualizador de intervalos discretos con extremos inclusivos y unidades originales; no convertir año en 365 días para cálculo jurídico. | 30/31 días y 2 años/2 años+1 día distinguibles; lectura textual alternativa. | P1 |
| EV-04 | Cronograma lineal no distingue relojes con disparadores independientes. | Múltiples relojes por origen y condición de parada/interrupción; no calendario automático sin reglas completas de cómputo. | Comisión/cese, firmeza, cumplimiento y ejecución separados; ejemplo ficticio con hipótesis visibles. | P1 |
| EV-05 | Mapa competencial es listado de pares filtrable, no grafo de relaciones global; mapa conceptual árbol de tarjetas. | Grafo dirigido con nodos únicos, aristas etiquetadas, foco, expansión y alternativa accesible. Matriz de coordenadas para pares ordinales T08 escrito/oral. | Mostrar red completa y filtrar sin perder relación; no sugerir subordinación por posición; tabla equivalente. | P2 |
| EV-06 | Reconstrucción revela encabezados, primera columna y etiquetas de nodos de resultado. | Máscaras semánticas configurables, reconstrucción libre y por relaciones, sin pistas involuntarias; feedback tras intento. | Para T09 el usuario reconstruye causas, plazos y consecuencias; etiqueta de resultado no revela solución antes de comprobar. | P1 |
| EV-07 | Recall solo pregunta/respuesta, autoevaluación sí/no y estado local sin persistencia. | Diferenciar explicar, reconstruir, aplicar; rúbrica de elementos esenciales; persistencia por usuario/versión/regla, revisión diferida e ítems inéditos reservados. | Reanudar sesión, medir recuperación sin pistas, al día siguiente y a 7 días; transferencias inéditas separadas del entrenamiento; no presentar autoevaluación como nota. | P1 |
| EV-08 | Catálogos largos se agrupan en celdas densas sin localizar cada letra como entidad. | Catálogo navegable por familia y ordinal, filtros, agrupación reversible, modo reconstrucción por entradas. | T09 29+25+10 localizadores, búsqueda individual, ningún ordinal perdido; consulta oficial accesible. | P2 |

## Revisión editorial del T09
| Lámina | Formato elegido | Mejora concreta o límite |
|---|---|---|
| 01 | árbol de vínculo y matriz de ámbito | Separa clase, modalidad y puesto directivo. |
| 02 | matriz y árbol | Contrasta ordinal y plazo de ambas leyes; identifica causa antes de cifra. |
| 03 | árbol de excepciones | Separa nuevo nombramiento y permanencia excepcional. |
| 04 | matriz y árbol de autoridades | Distingue eventual, laboral y dirección; reconstrucción lista cerrada. |
| 05 | familias y matrices | Evita mezclar 22 derechos individuales con seis colectivos; conserva ordinales. |
| 06 | árbol | Requisitos acumulativos, no derecho incondicionado. |
| 07 | matriz fechada | Duelo por parentesco/fecha y cuidado por causa; sin mezclar versiones. |
| 08 | matriz | Separa vacaciones y permisos, inicio 18 meses y vínculo laboral. |
| 09 | matriz de tramos y cronograma | Separa 20/34 y 19/32, transición; EV-02. |
| 10 | mapa de condiciones y matriz | Parental, violencia, cuidado y excepciones fechadas. |
| 11 | mapa normativo | Distingue principios y tipificación; remisión limitada. |
| 12 | matrices de catálogos y árbol | Obediencia, abstención y regalos por elementos. |
| 13 | matrices y árbol | Sujeto, garantías, penal, inducción y encubrimiento. |
| 14 | catálogo agrupado | 29 entradas; correspondencias no equivalencias literales; EV-08. |
| 15 | catálogo y escalera | 25+10 entradas; ausencias y sanciones previas necesarias; EV-08. |
| 16 | matriz de sanciones y mapa de graduación | Bandas exactas; EV-03. |
| 17 | matriz y cronograma | Tres orígenes independientes; EV-04. |
| 18 | matriz y flujo | 1/6/3 meses, órganos y garantías. |
| 19 | matriz y árbol | Cautelar frente a sanción, devolución frente a restitución. |
| 20 | caso integrador y variantes | Identificar vínculo/fecha, tipo, plazo y garantías; EV-07. |

## Decisión
No introducir componentes nuevos en este lote. Publicar contenido con el contrato 1.2.0 y reservas explícitas; T09 queda en borrador hasta consolidación. Priorizar EV-01 antes de desplegar evaluaciones formales de temas con reformas/reservas. EV-02 y EV-04 son los primeros pilotos visuales recomendados; probar con T09. EV-07 requiere diseño de evidencia y persistencia, no solo cambios CSS. Mantener estándar editorial v1.0, heredado de rama T08. Pendiente integración de ambos documentos a rama principal y pruebas reales.
