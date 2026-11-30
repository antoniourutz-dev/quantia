# KU-ESQ-002 · Ley 39/2015 — candidato editorial y visual
Fecha de contraste BOE: 30-11-2026; texto consolidado con última actualización 06-11-2024. Estado: borrador; cobertura parcial.

## Reutilización y alcance
- KUANTIA_L39_banco_v15.json, bloques L05 y L07, lecciones L03-03 (árbol del silencio) y L03-04 (cómputo), L39-U063–U078, L39-U001–U016; ampliación excepcional L39-U059–U062. No se crean nuevas identidades para las unidades de LAB, ni se afirma dominio validado.
- T30: manual 1.2 (draft), sección E07. Tres láminas de silencio, efectos y obligación de resolver (21.1–3, 24–25). Los apartados 21.4–6 quedan fuera de esta primera adaptación.
- T32: manual 1.2 (draft), E01 y E05, cuatro láminas de cómputo, registros, comparación temporal y causas de suspensión (22–23, 29–33).
- Fuente normativa: https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565 . Se usan anclajes y SHA recuperados en solo lectura de Oposik. No se modifica la BD.

## Integración
Los JSON T30_ESKEMA_v0.1.json y T32_ESKEMA_v0.1.json reutilizan el contrato 1.2.0 y sus componentes. La propiedad opcional timeline.simulation admite exclusivamente deadline_calendar o procedure_comparison. Los atlas anteriores no la necesitan. No se cambia arquitectura, auth ni persistencia. El modo reconstrucción sigue usando el cronograma existente, sin mostrar los simuladores de estudio.

Calendario: días hábiles/naturales, meses y años; festivos introducidos por el alumno; no calendario oficial automático, no horas, no cálculo real de registros electrónicos. Para plazos por horas y registro se incluyen reglas y ejemplos. El cronograma usa unidades abstractas pares, figuras separadas y presupuestos explícitos; no combina causas ni calcula fechas. El árbol parte de plazo efectivamente vencido y permite indicar que faltan datos; no resuelve normativa sectorial. En las fechas límite se conserva la interpretación de fecha a fecha del manual.

## Validación
Pruebas Vitest del contrato, cálculo y comparación temporal incorporadas. La publicación exige versión vigente del manual, revisión visual/funcional y procedimiento editorial existente. Los candidatos no se cargan automáticamente desde el repositorio: StudyTopicReader obtiene la versión registrada en Oposik. Conservar T01 y el resto de atlas.
