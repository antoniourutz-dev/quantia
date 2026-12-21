# Entrenamiento de Administrativo C1

## Qué entra en el historial

El acceso sigue los identificadores de Administrativo C1 de Gobierno Vasco y las asignaciones del alumno. El banco oficial, los simulacros teóricos y GOLD conservan sus propios cálculos.

El navegador genera las preguntas de aptitud desde una semilla y una dificultad. El servidor recibe una fila por ejercicio puntuable al terminar el bloque. La clave de usuario, sesión y posición evita duplicados si se reintenta una entrega. No se envían textos, elecciones ni puntuaciones de estilo de trabajo. El historial sirve para orientar la práctica y no certifica resultados.

Los borradores de ejercicios puntuables son locales y se separan por cuenta. El límite temporal sigue corriendo fuera del módulo. Al volver a abrir un bloque caducado se contabilizan las omisiones. La cola de sincronización se vuelve a intentar al recuperar la conexión o abrir el módulo. La vista de progreso toma los últimos 400 ejercicios. El repaso conserva únicamente el resultado más reciente de cada combinación de familia, semilla y nivel dentro de esa ventana.

## Criterios de contenido

Los ocho tipos de aptitud admiten tres grados de dificultad. El bloque de 160 conserva las proporciones del cuaderno de entrenamiento. Las duraciones son orientativas. Los ejercicios de lectura y criterio son originales, con una justificación didáctica. Las afirmaciones de estilo de trabajo se usan para reflexión personal, sin baremos ni respuestas correctas.

Para modificar un generador ya publicado, conservar la reproducción de las semillas anteriores o versionar el formato antes de cambiar sus reglas. Mantener el cuestionario personal fuera del almacenamiento local, los eventos de actividad y el historial de Supabase.

## Comprobación

- Ejecutar `npx vitest run src/features/aptitudes` para comprobar los generadores, la distribución, las sumas de las tablas y la exclusión de la reflexión privada.
- Ejecutar `npx playwright test e2e/playwright/aptitudes.spec.ts` con las cuentas simuladas del proyecto. Probar reanudación, caducidad, privacidad y cambio de oposición.
- Revisar la lectura de las figuras en móvil. El botón de ampliación presenta tres símbolos por línea y mantiene el orden de izquierda a derecha.
- En Supabase, comprobar que la migración `20261221080149_c1_aptitude_results.sql` está registrada antes de activar la sincronización en otro entorno.
