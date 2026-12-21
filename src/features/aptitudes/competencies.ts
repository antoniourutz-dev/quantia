import { question, type Ref, type Rng } from './model';
import { workStyle } from './workStyle';

export const reading = [
  ['Procuro dejar la bandeja al día.', 'Intención', 'Procuro expresa el esfuerzo por conseguirlo. No garantiza el resultado.'],
  ['Sé preparar un informe semanal.', 'Capacidad', 'Saber hacer algo expresa una habilidad, aunque no se use a diario.'],
  ['Disfruto comprobando listados.', 'Preferencia', 'Disfrutar describe el gusto por esa tarea.'],
  ['Normalmente consulto el calendario a primera hora.', 'Hábito', 'Normalmente indica una conducta frecuente.'],
  ['Mi equipo dice que explico bien los cambios.', 'Percepción externa', 'La valoración se atribuye al equipo.'],
  ['Esta mañana me siento menos paciente.', 'Estado puntual', 'La afirmación se limita a esta mañana.'],
  ['Resuelvo más solicitudes que el resto del turno.', 'Comparación', 'El referente es el resto del turno.'],
  ['Me gustaría atender al público.', 'Preferencia', 'El deseo no describe la función que ya desempeñas.'],
  ['Intento no interrumpir en las reuniones.', 'Intención', 'El verbo principal es intentar. La negación afecta a interrumpir.'],
  ['En las últimas dos semanas he hecho seis sustituciones.', 'Hecho acotado', 'Se indica una cantidad concreta en un periodo delimitado.'],
  ['Rara vez dejo una visita sin registrar.', 'Hábito', 'Rara vez indica una frecuencia baja, pero admite excepciones.'],
  ['Puedo resumir un aviso en lenguaje sencillo.', 'Capacidad', 'Puedo señala que dispones de ese recurso.'],
  ['En este momento me preocupa la cola de espera.', 'Estado puntual', 'La emoción está situada en el presente inmediato.'],
  ['Según mi responsable, ordeno bien los expedientes.', 'Percepción externa', 'La fuente de la opinión es otra persona.'],
  ['Reviso los formularios con más calma que antes.', 'Comparación', 'El contraste se realiza con una etapa anterior.'],
  ['Ayer entregué el resumen antes del cierre.', 'Hecho acotado', 'Es una acción concreta y fechada.'],
] as const;
export const situations = [
  ['Dos solicitudes son urgentes y solo podrás resolver una antes del cierre. Una tiene un plazo confirmado para hoy y la otra admite entrega mañana. ¿Cómo organizas el turno?',
    'Atender la que vence hoy y comunicar la previsión de la segunda.', 'Empezar por la más breve sin revisar el plazo.', 'Alternar entre ambas hasta el cierre aunque queden abiertas.', 'Dejar las dos a quien entre mañana.',
    'La fecha límite permite priorizar. Comunicar la previsión reduce la incertidumbre de la otra persona.'],
  ['Al hacer el relevo dejas una incidencia sin resolver que afecta a varias citas. ¿Qué información permite continuar sin repetir trabajo?',
    'Impacto, intentos realizados, responsable y siguiente comprobación.', 'Solo la lista de personas del turno anterior.', 'Una nota que diga que queda una incidencia abierta.', 'La hora a la que empezó la jornada.',
    'Un relevo útil identifica el alcance del problema y el siguiente paso verificable.'],
  ['Una compañera detecta que un total publicado en el tablero interno difiere del registro de origen. ¿Qué haces primero?',
    'Contrastar periodo, filtros y origen antes de corregir el total.', 'Reemplazar el dato por el mayor de los dos.', 'Promediar ambas cifras y cerrar la incidencia.', 'Esperar al siguiente informe sin contrastar el aviso.',
    'Los filtros o las fechas pueden explicar la diferencia. Conviene localizar la causa antes de modificar el resultado.'],
  ['Una persona repite la misma consulta tras leer dos veces un aviso. ¿Qué opción comprueba mejor si ha entendido el siguiente paso?',
    'Explicarlo con un ejemplo y pedirle que resuma qué hará a continuación.', 'Leerle el aviso más despacio y finalizar.', 'Entregar una copia del mismo texto.', 'Preguntar únicamente si sabe leer el impreso.',
    'Un ejemplo adapta la explicación. El resumen permite descubrir malentendidos.'],
  ['Se interrumpe el sistema de citas y se desconoce la hora de recuperación. ¿Qué comunicación es más útil?',
    'Indicar la incidencia, las alternativas confirmadas y cuándo se actualizará el aviso.', 'Prometer una recuperación en diez minutos.', 'Atribuir la caída a un proveedor sin confirmación.', 'No informar hasta conocer la causa técnica.',
    'Distingue hechos y previsiones. Un punto de actualización ayuda a organizar la espera.'],
  ['Te llegan dos versiones incompatibles de una plantilla para un envío conjunto. ¿Cómo reduces el riesgo de rehacer el envío?',
    'Confirmar la vigente con la unidad responsable y compartir una única referencia.', 'Usar la que tenga más páginas.', 'Enviar ambas y que cada persona elija.', 'Mezclar los campos que parezcan más recientes.',
    'Una referencia validada y común evita aplicar criterios distintos.'],
  ['Durante una reunión, dos personas discrepan sobre cuál de dos colas crece más. ¿Qué dato permite comparar su evolución?',
    'Entradas y salidas de cada cola en el mismo intervalo.', 'El tamaño actual de la primera cola.', 'El número total de puestos de la segunda unidad.', 'Las entradas de dos meses distintos sin las salidas.',
    'La variación neta es la diferencia entre entradas y salidas en periodos comparables.'],
  ['Al revisar un lote encuentras tres veces el mismo error de transcripción. ¿Qué acción reduce mejor su repetición?',
    'Identificar el paso común, corregir los afectados y añadir una comprobación.', 'Corregir solo el último expediente.', 'Cambiar el orden de los nombres de archivo.', 'Dar por terminado el control al identificar el patrón.',
    'Corregir los casos actuales y revisar la causa previene nuevas incidencias.'],
  ['Te encargan una guía para que una persona sustituta pueda realizar una tarea. ¿Cómo comprobarías su utilidad?',
    'Pedirle que resuelva un ejemplo siguiendo la guía y registrar sus dudas.', 'Contar el número de páginas.', 'Valorar únicamente el diseño de portada.', 'Comprobar si usa el mismo lenguaje que el manual interno.',
    'Una prueba con una persona nueva revela pasos omitidos o instrucciones ambiguas.'],
  ['Se acerca una entrega y falta una cifra de otra unidad. ¿Qué facilita que el equipo tome una decisión informada?',
    'Señalar el dato pendiente, pedir confirmación y preparar lo ya contrastado.', 'Introducir un cero sin indicarlo.', 'Copiar el dato del mes anterior sin advertirlo.', 'Detener todo el trabajo sin comunicar el motivo.',
    'Un dato ausente es distinto de un valor cero. Separarlo permite avanzar sin presentar estimaciones como hechos.'],
  ['La oficina quiere saber si una nueva agenda reduce la espera. ¿Qué comparación aporta mejor evidencia?',
    'Medir tiempos de espera antes y después en franjas con demanda similar.', 'Contar el número de colores de las agendas.', 'Comparar el primer lunes con una mañana sin citas.', 'Usar solo la opinión de quien diseñó la agenda.',
    'Una medida directa y condiciones similares hacen la comparación más informativa.'],
  ['Descubres que alguien está repitiendo el cotejo que acabas de terminar. ¿Qué paso evita más trabajo duplicado?',
    'Compartir el estado actualizado y acordar quién revisará lo que queda.', 'Terminar ambos cotejos sin avisar.', 'Cambiar tu copia de carpeta y dejar el estado sin actualizar.', 'Pedir una tercera revisión completa sin explicar el solapamiento.',
    'Un registro compartido de avance y un reparto explícito evitan la duplicación.'],
] as const;

export function competency({family,seed}: Ref, rng: Rng) {
  if(family==='reflection'){
    const group = workStyle[seed % workStyle.length];
    return {text:group[1+Math.floor(seed / workStyle.length)%10], topic:group[0], key:null,
      options:['Totalmente en desacuerdo','En desacuerdo','De acuerdo','Totalmente de acuerdo'],
      reason:'Piensa en una situación reciente que ayude a explicar tu respuesta.'};
  }
  if(family==='reading'){
    const [phrase,answer,reason] = reading[seed%reading.length];
    const other = [...new Set(reading.map(row=>row[1]))].filter(label=>label!==answer);
    const start = rng(other.length);
    return question(rng,'«'+phrase+'» ¿Qué expresa principalmente?',reason,[answer,...other.slice(start),...other.slice(0,start)]);
  }
  const [text,answer,b,c,d,reason] = situations[seed%situations.length];
  return question(rng,text,reason,[answer,b,c,d]);
}
