export const families = {
  clock: ['Relojes', 'Sigue los saltos de tiempo', 'Separa horas y minutos. Al pasar de las doce, vuelve al inicio de la esfera.', 35],
  symbols: ['Jeroglíficos', 'Relaciona palabras y símbolos', 'Localiza las letras repetidas y compara su posición en ambas listas.', 30],
  gauge: ['Velocímetros', 'Combina dos series', 'Observa primero las agujas y después las pantallas. Cada una tiene su propia regla.', 40],
  figures: ['Figuras', 'Detecta qué cambia', 'Aísla la posición de cada brazo, el tamaño y el relleno. Descarta opciones rasgo a rasgo.', 30],
  domino: ['Dominós', 'Completa una secuencia', 'Lee las mitades por separado. Tras seis puntos llega la cara blanca, que vale cero.', 35],
  table: ['Tablas', 'Reconstruye datos ausentes', 'Empieza por la suma con un solo hueco. Comprueba el resultado en el otro eje.', 75],
  logic: ['Lógica', 'Cruza pistas y descarta', 'Anota primero las posiciones fijas. Cada persona ocupa un único turno.', 70],
  graph: ['Gráficos', 'Interpreta y compara datos', 'Fíjate en las unidades. En una variación porcentual divide el cambio por la cantidad inicial.', 60],
  reading: ['Leer con precisión', 'Distingue intención, hábito y capacidad', 'Identifica el verbo y los matices de frecuencia antes de valorar el enunciado.', 30],
  situation: ['Criterio profesional', 'Resuelve situaciones de oficina', 'Identifica la prioridad y cuál de las actuaciones resuelve el problema descrito.', 50],
  reflection: ['Estilo de trabajo', 'Reflexiona sobre tu conducta habitual', 'Responde según lo que haces de forma habitual en el trabajo. No hay respuestas correctas.', 0],
} as const;

export type Family = keyof typeof families;
export const skills = Object.keys(families) as Family[];
export const aptitudes = skills.slice(0, 8);
export type Level = 1 | 2 | 3;
export type Ref = { family: Family; seed: number; level: Level };
export type Diagram =
  | { kind: 'series'; values: string[] }
  | { kind: 'symbols'; words: string[]; forms: string[] }
  | { kind: 'grid'; rows: string[][] }
  | { kind: 'chart'; values: number[]; labels: string[] }
  | { kind: 'clues'; lines: string[] };
export type Item = {
  text: string;
  diagram?: Diagram;
  options: string[];
  key: number | null;
  reason: string;
  hint?: string;
  topic?: string;
};
export function random(seed: number) {
  let state = seed >>> 0;
  return (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
}
export type Rng = ReturnType<typeof random>;
export function shuffle<T>(rng: Rng, items: readonly T[]) {
  const values = [...items];
  for (let n = values.length - 1; n > 0; n--) {
    const j = rng(n + 1);
    [values[n], values[j]] = [values[j], values[n]];
  }
  return values;
}
export function question(rng: Rng, text: string, reason: string, choices: string[], diagram?: Diagram, hint?: string): Item {
  const options = shuffle(rng, [...new Set(choices)].slice(0, 4));
  if (options.length !== 4) throw Error('Se necesitan cuatro opciones distintas');
  return { text, reason, options, key: options.indexOf(choices[0]), diagram, hint };
}
export function mod(i: number, base: number) { return ((i % base) + base) % base; }
export function timeLabel(minutes: number) {
  return String(Math.floor(minutes / 60) % 12 || 12) + ':' + String(minutes % 60).padStart(2, '0');
}
