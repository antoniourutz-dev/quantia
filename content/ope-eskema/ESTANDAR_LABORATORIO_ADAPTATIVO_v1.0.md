# OPE ESKEMA — Estándar de laboratorio adaptativo v1.0 (candidato)
Fecha: 2026-12-01. Aplicación inicial EV-11 T12. Requisitos permanentes para futuras capacidades, sin autorización de publicación ni ampliación automática a 34 temas.

## Evidencia, identidad y separación
- Identidad curricular, tema, documento/versión de manual, atlas/versión, ancla jurídica, concepto (subidentidad del elemento), actividad/versión y tipo de evidencia.
- Reconocimiento, explicación autoevaluada, respuesta objetiva, transferencia, recuperación diferida: registros separados. No producir porcentaje global de dominio a partir de visitas o aciertos inmediatos.
- Distinguir primer intento, práctica repetida, variante no utilizada en historial, y corrección asistida. Una variante conocida nunca es prueba inédita.
- Respuestas personales no calificadas automáticamente sin rúbrica y validación. No inferir rendimiento de la apertura de una lámina.

## Requisitos
| ID | Función | Aceptación |
|---|---|---|
| AP-01 | Adaptación | Prioridad por error específico y repaso debido; seleccionar refuerzo según regla/elemento; pasar de reconocimiento a aplicación compleja. No confundir error histórico acumulado con riesgo actual: calibrar recencia y éxito posterior antes de producción. |
| AP-02 | Memoria | Intervalos iniciales sucesivos 1,3,7,14 días; fallo reinicia a 1 día; anticipar práctica no alarga intervalo. Distinguir variantes usadas/no usadas; evidencia diferida por fecha real, zona horaria Europe/Madrid o usuario. Probar reloj simulado, vencidos, reinicio, idempotencia y recarga; no medir eficacia con reloj simulado. |
| AP-03 | Complejidad | Varios problemas coexistentes, al menos un elemento compatible; evaluar localización y fundamento por separado; contar omisiones, falsa alarma y regla errónea. Evitar conclusión global de conformidad. |
| AP-04 | Transferencia | Escena diferente y coordenadas nuevas, no solo reflejar imagen; variar hechos y exigencias; banco reservado de variantes. Pruebas posteriores sin ayudas, no memorizar orden de opciones o punto. No tratar respuesta de selección como prueba de justificación libre. |
| AP-05 | Banco | Reutilizar puente de StudyTopicReader onPracticeRule → onPracticeSection, con ancla, source.version_id, source.version, limit:10, mode:'ready'. Solo atlas/manual publicados y fuente actual. Respetar RLS; resolver cobertura real por regla, no inventar IDs ni asignar preguntas por coincidencia superficial. Si no existen preguntas elegibles, ofrecer refuerzo editorial y registrar hueco. |
| AP-06 | Persistencia | Prototipo: historial local, borrado explícito y exportación sin datos personales. Producción: usuario + identidades/versiones y eventos idempotentes, RLS de propietario, invalidación de reglas modificadas, migración explícita de evidencia válida. No exponer claves ni sincronizar prototipo sin consentimiento. |
| AP-07 | Evaluación | Reservar conjunto de transferencia y variantes diferidas, medición por elemento y primer intento. Piloto con opositores: comparar baseline y prueba posterior, incluir errores por falsa alarma, esfuerzo y facilidad de uso. No proclamar eficacia hasta obtener evidencia. |

## Mapeo T12 (manual v1.4, versión 301d43a9-e791-48a6-a8b6-6474f8742f14)
Pantalla R009; teclado, mesa, asiento, reposapiés, soporte documental R010; ventana R011. R010 agrupa cinco conceptos: la selección por ancla no acredita cobertura de cada uno. Preservar subidentidad y validar pertinencia de preguntas antes de recomendar.
## Entrega de laboratorio v0.3
Extensión autónoma HTML sobre v0.2: 14 variantes de repaso (dos por concepto), 3 supuestos múltiples en dos disposiciones gráficas, historial local, exportación de plan con anclas y versión. No sincroniza banco ni progreso de Kuantia. No supone nueva verificación de vigencia. Banco real por regla requiere integración y pruebas de acceso/cobertura. Prototipo y diseño no son aprobación final del estándar; producción continúa condicionada a aceptación Motor 2 T09, revisión EV-11 y pruebas con sesión real.
