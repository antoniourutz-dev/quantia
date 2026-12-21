import { mod, question, shuffle, timeLabel, type Ref, type Rng } from './model';

const alphabet = ['●', '▲', '■', '◆', '★', '✚', '♥', '☀', '☂', '♣', '☾', '♠', '⌂', '◉', '◎', '▣', '△', '◇', '✿', '▧'];
const wordSets = [
  ['CASA','DATO','RUTA','SALA'], ['TASA','PAGO','PLAN','BASE'], ['MESA','LUNA','CITA','PASA'],
  ['SELLO','PLAZO','DATOS','TASAS'], ['CORREO','TIEMPO','LISTAS','PUESTO'], ['FIRMA','CAJAS','FICHA','PAPEL'],
  ['FOLIO','LAPIZ','LIBRO','FAROL'], ['PILAS','PLAZA','PASOS','MAPAS'], ['NOTAS','TOMAR','MARCA','TRAMA'],
];
export function symbols({ level, seed }: Ref, rng: Rng) {
  const words = shuffle(rng, wordSets[3 * (level - 1) + seed % 3]).slice(0, level === 1 ? 3 : 4);
  const letters = [...new Set(words.join(''))];
  const icons = shuffle(rng, alphabet);
  const draw = (letter: string) => icons[letters.indexOf(letter)];
  // Include all mappings as an unordered list, then prove the target is unambiguous.
  const groups = words.map(word => [...word].map(draw).join(''));
  const valid = new Map<string, Set<string>>(letters.map(x => [x, new Set<string>()]));
  function visit(i: number, left: string[], known: Map<string, string>) {
    if (i === words.length) {
      known.forEach((v, k) => valid.get(k)!.add(v));
      return;
    }
    for (const group of left) {
      const map = new Map(known);
      if ([...words[i]].every((letter, j) => {
        if (map.has(letter)) return map.get(letter) === group[j];
        if ([...map.values()].includes(group[j])) return false;
        map.set(letter, group[j]);
        return true;
      })) visit(i + 1, left.filter(s => s !== group), map);
    }
  }
  visit(0, groups, new Map());
  const targets = letters.filter(x => valid.get(x)?.size === 1);
  const target = targets[rng(targets.length)];
  const word = words.find(w => w.includes(target))!;
  const reverse = level > 1 && rng(2) === 0;
  const forms = shuffle(rng, groups);
  const choices = [target, ...shuffle(rng, letters.filter(x => x !== target))];
  const match = groups[words.indexOf(word)];
  const order = words.map((w, j) => w + ' → ' + groups[j]).join(' · ');
  return question(rng, reverse ? '¿Qué letra representa ' + draw(target) + '?' : '¿Qué símbolo corresponde a la letra ' + target + '?',
    order + '. En la posición ' + (word.indexOf(target) + 1) + ' de ' + word + ' y de ' + match + ' coinciden ' + target + ' y ' + draw(target) + '.',
    reverse ? choices : choices.map(draw), { kind: 'symbols', words, forms },
    'Cada letra tiene un símbolo distinto. Las listas están desordenadas. Busca una repetición dentro de una palabra o entre varias.');
}

const signed = (value: number) => value > 0 ? '+' + value : String(value);
export function series({ family, level }: Ref, rng: Rng) {
  const count = level === 1 ? 5 : 6;
  const range = Array.from({ length: count }, (_, n) => n);
  const last = count - 1;
  const diagram = (values: string[]) => ({ kind: 'series' as const, values });
  if (family === 'clock') {
    const start = rng(144) * 5;
    const direction = level > 1 && rng(2) ? -1 : 1;
    const step = (1 + rng(level === 1 ? 5 : 12)) * 5 * direction;
    const change = level === 3 ? (1 + rng(3)) * 5 * direction : 0;
    const times = range.map(i => mod(start + step * i + change * i * (i - 1) / 2, 720));
    const answer = times[last];
    const jumps = range.slice(0, last).map(i => signed(step + i * change));
    const alternatives = shuffle(rng,[-60,-30,-15,-10,-5,5,10,15,30,60]).slice(0,3);
    return question(rng, '¿Qué hora marcará el siguiente reloj?',
      'Los saltos en minutos son ' + jumps.join(', ') + '. Desde las ' + timeLabel(times[last - 1]) + ' aplica ' + jumps[last - 1] + ' minutos para llegar a las ' + timeLabel(answer) + '.',
      [0, ...alternatives].map(n => String(mod(answer + n, 720))), diagram(times.slice(0, last).map(String)),
      change ? 'Calcula la diferencia entre dos saltos consecutivos.' : 'Encuentra el salto constante, también al pasar por las doce.');
  }
  const pair = (x: number, y: number) => x + '/' + y;
  if (family === 'gauge') {
    const a = 1 + rng(3);
    const b = 2 + rng(6);
    const step = 1 + rng(2);
    const back = level > 1 && rng(2);
    const alt = 3 - step;
    const analog = range.map(i => 10 * (a + (level === 3 ? Math.floor(i / 2) * 3 + i % 2 * step : i * step)));
    if (back) analog.reverse();
    const digital = range.map(i => b + (level === 1 ? 0 : (b - 1) * i) + (level === 3 ? i * (i - 1) / 2 : 0));
    const x = analog[last], y = digital[last];
    const otherX=x+(x>=20 && rng(2) ? -10 : 10);
    const otherY=y+(rng(2)?-1:1);
    return question(rng, '¿Qué esfera completa las dos series?',
      'Agujas en pasos de 10. ' + analog.join(' → ') + '. Pantallas digitales. ' + digital.join(' → ') + '. Se necesitan ' + x + ' y ' + y + ' a la vez.',
      [pair(x,y),pair(otherX,y),pair(x,otherY),pair(otherX,otherY)], diagram(range.slice(0,last).map(i => pair(analog[i],digital[i]))),
      level === 3 ? 'En la aguja alternan saltos de ' + step * 10 + ' y ' + alt * 10 + '. En la pantalla, el salto crece una unidad.' : undefined);
  }
  if (family === 'figures') {
    const offset = rng(3), side = rng(3), tone = rng(2), size = rng(2);
    const at = (i: number) => [(offset + i) % 3, (side + (level === 1 ? 0 : 2 * i)) % 3, (tone + i) % 2, (size + (level === 3 ? Math.floor(i/2) : 0)) % 2];
    const [l,r,c,s] = at(last);
    const arm = ['arriba','horizontal','abajo'];
    return question(rng,'¿Qué figura sigue en la serie?',
      'Desde tu punto de vista, el brazo izquierdo avanza por arriba, horizontal y abajo. El derecho ' +
      (level === 1 ? 'permanece fijo' : 'recorre el ciclo inverso') + '. El relleno alterna' +
      (level === 3 ? ' y el tamaño cambia cada dos figuras.' : '.') +
      ' Buscamos izquierda ' + arm[l] + ', derecha ' + arm[r] + ', figura ' + (c ? 'rellena' : 'hueca') + ' y ' + (s ? 'grande.' : 'pequeña.'),
      [[l,r,c,s],[(l+1)%3,r,c,s],[l,r,1-c,s],level === 3 ? [l,r,c,1-s] : [l,(r+1)%3,c,s]].map(z => z.join('/')),
      diagram(range.slice(0,last).map(i => at(i).join('/'))));
  }
  const a = rng(7), b = rng(7), dx = rng(3)+1, dy = level === 1 ? 0 : -(rng(3)+1);
  const top = (i: number) => mod(a + dx * i + (level === 3 ? i*(i-1)/2 : 0), 7);
  const bottom = (i: number) => mod(b + dy * i, 7);
  const x = top(last), y = bottom(last);
  const dxAlt = rng(2)?1:6, dyAlt = rng(2)?1:6;
  return question(rng, '¿Qué ficha viene a continuación?',
    'Arriba aplica ' + range.slice(0,last).map(i => signed(dx + (level === 3 ? i : 0))).join(', ') +
    '. Abajo ' + (dy ? 'resta ' + -dy : 'mantén el valor') + '. En el ciclo de 0 a 6 resulta ' + x + ' arriba y ' + y + ' abajo.',
    [pair(x,y), pair((x+dxAlt)%7,y),pair(x,(y+dyAlt)%7),pair((x+dxAlt)%7,(y+dyAlt)%7)], diagram(range.slice(0,last).map(i=>pair(top(i),bottom(i)))));
}
