# Verificación de la ruta guiada y el progreso

Ejecutar desde el repositorio:

```
node node_modules/vite/bin/vite.js --config checks/gold-guided-route/vite.config.mjs
node checks/gold-guided-route/verify.mjs
```

El fixture usa `buildGoldGuidedRoutePlan` y `GoldPilotCoach` reales, con preguntas,
historial y contratos de navegación sintéticos. Bloquea HTTPS externo. No hay
cuenta de alumno ni escrituras en base de datos.

Incluye 10 estados en 375×667, 390×844 y 1280×800: primera lectura, objetivo diario
superado, evidencia parcial, error pendiente, apartado inicialmente comprobado,
repaso anterior, espera por aplazamiento, título largo, manual no disponible y
carga. La comprobación de progreso abierto exige solo dos filas y ausencia de
reparto, familias, fases y afirmaciones de dominio. También se siguen los enlaces
simulados al mismo apartado y al siguiente exclusivamente tras su comprobación.

Los resultados se guardan en `evidence/results.json` y las capturas se generan
junto a ellos. El encabezado representa el espacio disponible, no toda la sesión
autenticada. La política y sus límites se documentan en `docs/gold-guided-route.md`.
