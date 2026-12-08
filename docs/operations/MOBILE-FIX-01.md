# MOBILE-FIX-01 — retorno del lector al temario

Base de investigación: `main` en `aad4861`. Trabajo del 8 de diciembre de 2026. No se autoriza ni se realiza publicación en producción.

## Evidencia del diagnóstico

- Una regresión con `history.back()` sin entrega de `popstate` falla con el código de la base: el botón interno no desmonta el lector. La misma prueba pasa con la corrección.
- Otra regresión hace scroll y desmonta antes del siguiente `requestAnimationFrame`. En la base no se guarda esa posición; con la corrección se persiste y se envía al guardado. Se comprueba también en Chromium y WebKit.
- WebKit permitió reproducir un retorno sin foco al control de apertura: tocar un botón no siempre lo convierte en `activeElement`. Ahora hay un destino explícito para ese caso.
- El CSS anterior decidía la visibilidad de todo el workspace según `:has(.q-reader-host:not(:empty))`. La regresión añade deliberadamente un nodo de texto residual al host después del cierre y verifica que catálogo y navegación siguen visibles con el nuevo estado.

Estas pruebas acreditan defectos y mecanismos de fallo reproducibles. No se dispone del teléfono afectado ni de una traza de su incidente: no se afirma haber confirmado que todos los casos reportados tengan una única causa.

## Cambios

El cierre interno limpia la ruta y el estado del lector de forma síncrona. No ejecuta `history.back()` ni depende de `popstate`. Al abrir se añade una entrada navegable; después del cierre explícito se reutiliza esa entrada, evitando acumular copias del catálogo. Atrás/Adelante del navegador siguen reconstruyendo el lector desde la ruta. El cierre interno transforma la entrada actual en catálogo: Adelante no deshace ese cierre explícito.

La biblioteca comunica si existe una superficie de lector a `AuthenticatedAppShell`. Los atributos `data-reader-active` y `hidden` controlan host, workspace y navegación móvil. El desmontaje libera ese estado. La carga inicial del catálogo se muestra en el workspace; no crea un portal oculto por falta de estado.

Un límite de errores dentro del portal mantiene visible la recuperación ante fallo del chunk o del render. Las esperas del catálogo, del chunk y del cuerpo guiado permiten cancelar la apertura. El catálogo conserva búsqueda y filtro, y restaura scroll y foco después de hacerse visible. La lógica existente de sesión, guardado de progreso, borrador pendiente y recuperación de lectura se conserva; el último scroll pendiente se captura antes de la descarga del lector.

No hay migraciones ni cambios en permisos, autenticación, tablas, funciones de guardado o service worker.

## Regresión reproducible

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm test
npm run test:e2e:h2
npm run lint
npm run build
npx playwright test e2e/playwright/mobile-reader.spec.ts
npm run test:e2e:browser
npm run test:e2e:gold-topic
```

`mobile-reader.spec.ts` usa la aplicación compilada con transporte de datos simulado, sesión aislada y respuestas de guardado inspeccionables. Comprueba cinco ciclos internos, historial sin crecimiento repetido, scroll/foco/filtro/sesión, nodo residual del portal, Atrás/Adelante tras salir a Estadísticas, recarga y enlace directo, último scroll, tema inexistente, fallo de cuerpo/chunk y resultados → teoría → resultados. Los recorridos normales exigen cero errores de página y consola; los fallos inducidos se comprueban por separado.

Matriz: Chromium escritorio (1280×800), Chromium móvil Pixel 7 (390×844 y 375×667) y WebKit con perfil iPhone 13. El proyecto WebKit se incorpora a CI para esta regresión.

La primera ejecución de CI detectó que WebKit en Linux rechazaba los argumentos de lanzamiento de Chromium heredados de la configuración común (`--disable-dev-shm-usage`). El proyecto WebKit los sobrescribe con una lista vacía. Ese fallo de infraestructura se distingue de los recorridos que sí se ejecutaron localmente.

La prueba PWA usa un origen seguro `pwa.localhost`, el bundle de producción y un service worker registrado y controlador de la página. Simula presentación standalone, recarga con el worker activo y cierra/reabre después de cortar la red y abortar también el transporte simulado. WebKit omite expresamente esa prueba de instalación; sus recorridos de navegación sí se ejecutan.

## Límites

- Los perfiles móviles son emulación: faltan una prueba en iPhone/iOS real, otra en Android real y la instalación desde sus menús nativos.
- El backend está simulado en las regresiones: el estado de sesión y las solicitudes/respuestas de progreso se inspeccionan, pero estas pruebas no certifican escritura en una cuenta real ni cambios de red del dispositivo reportado.
- PWA cubre un worker recién registrado y retorno al catálogo ya cargado; no certifica actualización desde cada versión antigua ni arranque completamente offline con datos nunca descargados.
- La preview usa la configuración del proyecto para preview y se informa aparte; las pruebas locales no se presentan como una validación autenticada de esa URL.

## Resultados de ejecución

| Comprobación local | Resultado |
| --- | --- |
| `npm test` | 136 archivos, 1.022 pruebas aprobadas |
| `npm run test:e2e:h2` | 4 archivos, 29 pruebas aprobadas |
| `npm run lint` | Sin errores ni avisos de ESLint |
| `npm run build` | TypeScript, Vite y generación del service worker correctos; también pasan los grupos de pruebas del prebuild |
| `npm run test:e2e:browser` | 69 aprobadas, 7 omitidas por las condiciones de sus proyectos |
| Regresión específica sobre la reutilización final del historial | 27 aprobadas, 1 omitida (instalación PWA en WebKit) |
| `npm run test:e2e:gold-topic` | 15 aprobadas |
| Regresión de componentes del lector/catálogo, incluida cancelación durante carga guiada | 32 aprobadas |

No son conteos sumables: varias ejecuciones cubren las mismas pruebas. Las siete omisiones de la suite general corresponden a casos condicionados por escritorio/móvil y a la instalación PWA de WebKit; los seis recorridos de navegación del lector sí se ejecutan en los cuatro perfiles.

La primera preview de la rama (`5035bcd`) terminó en `READY`. Se comprobó HTTP 200 para HTML, CSS con `data-reader-active` y manifiesto standalone. La URL y la validación del último commit se mantienen en la PR. No se inició sesión en una cuenta real ni se ejecutaron escrituras de usuario en esa preview.

Hay avisos previos del entorno de pruebas sobre opciones de Vite/esbuild, datos de Browserslist antiguos y métodos de scroll no implementados en JSDOM. No impiden las comprobaciones; la geometría y la navegación se verifican además en navegadores reales de automatización.
