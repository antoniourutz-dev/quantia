import { question, shuffle, type Ref, type Rng } from './model';

function numbers(rng: Rng, value: number, step = 1, unit = '') {
  const alternatives = shuffle(rng,[-3,-2,-1,1,2,3].map(n=>value+step*n).filter(n=>n>0));
  return [value, ...alternatives.slice(0,3)].map(x => String(x) + unit);
}
export function tables({ level, seed }: Ref, rng: Rng) {
  const subject = ['Expedientes revisados', 'Consultas resueltas', 'Citas asignadas', 'Solicitudes registradas'][seed%4];
  const teams = shuffle(rng, ['Norte','Sur','Este','Oeste','Centro']).slice(0,3);
  const a = Array.from({length:3}, () => Array.from({length:3}, () => 10 + rng(level * 48)));
  const sum = (row:number[]) => row.reduce((total,x)=>total+x,0);
  const totals = a.map(sum);
  const columns = a[0].map((_,i)=>sum(a.map(row=>row[i])));
  const [x,y,z] = shuffle(rng,[0,1,2]);
  const [i,j,k] = shuffle(rng,[0,1,2]);
  const months = ['Ene','Feb','Mar'];
  const labels = ['Zona',...months,'Total'];
  const rows = a.map((row,m) => [teams[m],...row.map(String),String(totals[m])]);
  rows[x][i+1] = '?';
  if(level>1) rows[x][j+1] = '·';
  if(level>1) rows[y][i+1] = '·';
  if(level===3) rows[z][j+1] = '·';
  const base = level === 3 ? teams[z] + ' en ' + months[j] + ' = ' + totals[z] + ' − ' + a[z][i] + ' − ' + a[z][k] + ' = ' + a[z][j] + '. ' : '';
  const next = level > 1 ? teams[x] + ' en ' + months[j] + ' = ' + columns[j] + ' − ' + a[y][j] + ' − ' + a[z][j] + ' = ' + a[x][j] + '. ' : '';
  return question(rng,subject + '. ¿Qué valor ocupa la casilla de ' + teams[x] + ' en ' + months[i] + '?',
    base + next + 'Fila ' + teams[x] + ' = ' + totals[x] + ' − ' + a[x][j] + ' − ' + a[x][k] + ' = ' + a[x][i] + '.',
    numbers(rng,a[x][i], 1+rng(5)), {kind:'grid',rows:[labels,...rows,['Total',...columns.map(String),String(sum(totals))]]},
    'Los puntos también son datos ocultos. Empieza por ' + (level === 3 ? 'la fila ' + teams[z] : level === 2 ? 'la columna ' + months[j] : 'la fila ' + teams[x]) + '.');
}

export function charts({level,seed}:Ref,rng:Rng) {
  const labels = ['Enero','Febrero','Marzo','Abril'];
  const values = Array.from({length:4},()=> (5+rng(18))*10);
  const [a,b] = shuffle(rng,[0,1,2,3]).slice(0,2).sort((x,y)=>x-y);
  const diagram = {kind:'chart' as const,values,labels};
  const subject = ['Citas atendidas','Becas concedidas','Recursos tramitados','Llamadas recibidas'][seed%4] + '. ';
  if(level===1){
    const sum = values[a] + values[b];
    return question(rng, subject + '¿Cuánto suman los datos de ' + labels[a].toLowerCase() + ' y ' + labels[b].toLowerCase() + '?',
      values[a] + ' + ' + values[b] + ' = ' + sum + '.', numbers(rng,sum,10), diagram);
  }
  if(level===2){
    const total = values.reduce((x,y)=>x+y);
    return question(rng,subject + '¿Cuál es la media mensual del periodo?',
      '(' + values.join(' + ') + ') ÷ 4 = ' + (total/4).toLocaleString('es-ES') + '.',
      numbers(rng,total/4,5).map(x=>x.replace('.',',')), diagram);
  }
  const growth = (2+rng(9))*5;
  values[a]=(3+rng(8))*20;
  values[b]=values[a]*(100+growth)/100;
  return question(rng,subject + '¿Qué incremento porcentual hubo de ' + labels[a].toLowerCase() + ' a ' + labels[b].toLowerCase() + '?',
    '(' + values[b] + ' − ' + values[a] + ') ÷ ' + values[a] + ' × 100 = ' + growth + ' %.',
    numbers(rng,growth,5,' %'), diagram);
}

export function logic({ level }: Ref,rng:Rng) {
  const names = shuffle(rng,['Ane','Leire','Iker','Unai','Aitor','Nora','Miren','Alaia','Martín','Ander','Jon','Nerea']).slice(0,4);
  const [a,b,c,d] = names;
  const locations = shuffle(rng,['Registro','Archivo','Padrón','Información']);
  const p = ['primer','segundo','tercer','cuarto'];
  const order = names.map((name,i)=>name+' (' + locations[i]+')').join(' → ');
  const clues = level===1 ? [a+' abre el turno de atención.',d+' cierra el turno.',b+' atiende antes que '+c+'.'] :
    level===2 ? [b+' atiende justo después de '+a+'.',c+' atiende después de '+b+'.',d+' atiende después de '+c+'.'] :
      [a+' atiende dos puestos antes que '+c+'.',d+' atiende justo después de '+c+'.',b+' atiende antes que '+d+'.'];
  const target = level===1 ? 1+rng(2) : rng(4);
  const reason = level===1 ? 'Quedan dos huecos centrales, primero para '+b+' y luego para '+c+'. ' :
    level===2 ? 'La pareja '+a+' y '+b+' debe ir delante de '+c+' y de '+d+'. ' :
      'La distancia de dos puestos y el último turno consecutivo obligan a colocar a '+a+', '+c+' y '+d+' en los puestos 1, 3 y 4. Queda el 2 para '+b+'. ';
  if(level===3) {
    const links = locations.map((loc,i)=>names[i]+' trabaja en '+loc+'.').filter((_,j)=>j!==target);
    return question(rng,'Cuatro personas atienden por turnos, una por servicio. ¿Qué servicio ocupa el '+p[target]+' puesto?',
      reason + 'Asigna el único servicio libre. ' + order + '.',
      [locations[target],...locations], {kind:'clues',lines:shuffle(rng,[...clues,...links])});
  }
  return question(rng,'Hay cuatro turnos consecutivos, uno por persona. ¿Quién ocupa el '+p[target]+' puesto?',
    reason + 'Orden completo de atención. ' + names.join(' → ') + '.',
    [names[target],...names], {kind:'clues',lines:shuffle(rng,clues)});
}
