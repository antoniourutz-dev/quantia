# Limpieza local de Kuantia Audio

El gestor procesa M4A/AAC y MP3 en el dispositivo mediante FFmpeg.wasm de un solo hilo. Los paquetes quedan fijados en package-lock.json. No se envían originales ni datos de inspección a servicios externos. La primera limpieza descarga el motor desde los assets del propio despliegue (aprox. 32 MB); se carga bajo demanda. No se precarga el WASM en la PWA.

Se remultiplexa solo la primera pista de audio con copia de flujo, sin etiquetas heredadas, capítulos ni carátulas. Se verifican el formato, una sola pista, duración, lista cerrada de etiquetas técnicas y huella SHA-256 de los paquetes de audio antes/después. Si cualquier comprobación falla no se registra ni se sube el original. Los archivos se guardan como borrador, publicación editorial manual. El archivo original en el equipo no cambia. El control no detecta información personal pronunciada en el audio, ni esteganografía en el propio flujo comprimido.

La verificación es del cliente administrativo, no una atestación del servidor. Los permisos actuales de Storage siguen aplicándose; un administrador con acceso directo a Supabase puede eludir la interfaz. No se modifica la base de datos en esta iteración. El retry de borradores exige coincidencia con el tamaño resultante de la limpieza; borradores antiguos incompatibles necesitan nueva versión.

## Licencias de terceros
@ffmpeg/ffmpeg 0.12.15 y @ffmpeg/types 0.12.4: MIT.
@ffmpeg/core 0.12.10: GPL-2.0-or-later, fuente y scripts de compilación upstream https://github.com/ffmpegwasm/ffmpeg.wasm/tree/71aa99d y releases https://github.com/ffmpegwasm/ffmpeg.wasm/releases .
Antes de distribución pública, comprobar las obligaciones de redistribución, avisos y disponibilidad del código fuente correspondiente de todos los componentes del core.

## Validación
Comprobar el motor en Chromium real bajo la CSP de Vercel, cargar un M4A de NotebookLM y un MP3 etiquetado, comprobar resultado, subir un borrador real y escuchar antes de publicar. No usar la carga de un archivo original como alternativa cuando falla la limpieza.
