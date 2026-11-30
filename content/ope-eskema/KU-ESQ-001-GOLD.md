# KUANTIA ESKEMA GOLD — referencia candidata 0.1

Fecha: 2026-11-30. Orden KU-ESQ-001. Estado: candidato, no publicado.

## Referencia ejecutable

- Base: fixture T01_ESKEMA_v0.6.json (coincide con el JSON publicado en BD al recuperar el original).
- Candidato: src/features/studyTopics/fixtures/T01_ESKEMA_v0.7.json. Manual T01 v1.5, 11 láminas, cobertura parcial. Se conservan identidades, reglas, referencias y mapa maestro. 44 → 48 actividades de recuperación.
- Delta: T01-ESK-001 garantías; 002 suspensión; 003 principios administrativos; 008 libertades públicas (árbol del art. 21).
- Motor existente: StudyAtlas/AtlasAdvanced, contrato 1.2.0. Selector de enfoque en matrices anchas, resultado terminal oculto hasta revelación en reconstrucción, estilos semánticos neutros.
- Revisión aislada: dev/ku-esq-001-preview, nunca fusionar esa rama en main: sustituye el punto de entrada solo para demostrar fixtures sin conectar BD. El selector compara contenidos sobre el mismo motor actualizado.

## Criterios de aceptación reutilizables

1. Fidelidad: norma oficial y artículo/apartado exactos, fecha de contraste, manual y huella fuente; no perder condiciones, sujetos, excepciones, plazos ni efectos. Separar síntesis de literalidad.
2. Representación: elegir matriz para contrastes, árbol para condiciones y consecuencias, cronograma para tiempo, jerarquía o mapa para relaciones; no imponer una plantilla. Una finalidad de aprendizaje por bloque.
3. Diseño: lectura progresiva, jerarquía tipográfica y espaciado, color semántico (un resultado jurídico no implica éxito), controles táctiles accesibles, contraste y navegación por teclado. Comprobar escritorio y móvil antes de aprobar.
4. Interacción: solo si aporta aprendizaje; enfoque ajustable sin perder la identidad de celdas, recorrido reversible, revelar respuesta a petición. No confundir reconocimiento con recuperación autónoma.
5. Reutilización: mantener ids y anclajes, aprovechar componentes existentes y validar con parseStudyAtlas. No añadir motores ni esquemas de datos paralelos.
6. Verificación: comparar original/candidato, ejecutar build y regresiones, revisar rutas y extremos, contrastar fuente oficial y probar visualmente. Mantener cobertura parcial cuando proceda.
7. Publicación: conservar original, rama separada, revisión humana y comprobaciones imprescindibles; no actualizar producción sin autorización. No inferir eficacia pedagógica a partir de compilación o autoevaluación.

## Situación

Comprobación estructural de identidades, fuentes, reglas, mapa maestro, matrices y árboles realizada. Pruebas React/Vitest añadidas; ejecución independiente y revisión visual aún pendientes en el momento de documentar este delta. La fila T01 publicada tiene JSON interno status=draft: registrar discrepancia sin mutar BD. Ley 39/2015: recuperar los candidatos experimentales de KUANTIA LAB, reutilizar unidades y anclajes del manual cuando estén acreditados, y llevar silencio/plazos al contrato existente sin duplicar motor. Fuente CE: https://www.boe.es/buscar/act.php?id=BOE-A-1978-31229 ; Ley 39/2015: https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565 .
