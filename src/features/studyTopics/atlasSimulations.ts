/** Educational examples, not an official calendar or legal deadline service. */
export type DeadlineUnit = 'business' | 'calendar' | 'months' | 'years';
export type DayStep = {date:string; state:'counted'|'excluded'|'nominal'|'rolled'; count?:number};
const dayMs=86400000;
const iso=(d:Date)=>d.toISOString().slice(0,10);
export function parseDate(value:string):Date {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Introduce una fecha válida (AAAA-MM-DD).');
  const d=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(d.getTime())||iso(d)!==value||d.getUTCFullYear()<1900||d.getUTCFullYear()>2090)throw new Error('Fecha fuera del intervalo didáctico 1900–2090.');
  return d;
}
const addDay=(d:Date,n=1)=>new Date(d.getTime()+n*dayMs);
export function parseHolidays(raw:string):string[] {
  const values=raw.split(/[\s,;]+/).filter(Boolean);
  if(values.length>100)throw new Error('Máximo de 100 festivos introducidos.');
  values.forEach(parseDate);
  return [...new Set(values)];
}
export function computeDeadline(start:string,amount:number,unit:DeadlineUnit,holidays:string[]=[]){
  const limit=unit==='months'?24:unit==='years'?5:60;
  if(!Number.isInteger(amount)||amount<1||amount>limit)throw new Error('Introduce una duración entera de 1 a '+limit+'.');
  const origin=parseDate(start), holidaySet=new Set(holidays.map(h=>iso(parseDate(h))));
  const unavailable=(d:Date)=>d.getUTCDay()===0||d.getUTCDay()===6||holidaySet.has(iso(d));
  const steps:DayStep[]=[];let nominal:Date;let clipped=false;
  if(unit==='months'||unit==='years'){
    const target=new Date(Date.UTC(origin.getUTCFullYear(),origin.getUTCMonth()+ (unit==='months'?amount:amount*12),1));
    const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
    clipped=origin.getUTCDate()>last;
    target.setUTCDate(Math.min(origin.getUTCDate(),last));nominal=target;
    steps.push({date:iso(nominal),state:'nominal'});
  }else{
    let cursor=origin,count=0;
    while(count<amount){
      cursor=addDay(cursor);const counted=unit==='calendar'||!unavailable(cursor);
      if(counted)count++;
      steps.push({date:iso(cursor),state:counted?'counted':'excluded',count:counted?count:undefined});
    }
    nominal=cursor;
  }
  let end=nominal;
  while(unavailable(end)){end=addDay(end);steps.push({date:iso(end),state:'rolled'});}
  return {start:iso(addDay(origin)),nominal:iso(nominal),end:iso(end),clipped,steps};
}
export type ProcedureMode='ordinary'|'pause'|'maxExtension'|'stepExtension'|'urgent'|'urgentException';
export function procedureExample(base:number,mode:ProcedureMode,delta:number){
  if(!Number.isInteger(base)||base<2||base>60||base%2!==0||!Number.isInteger(delta)||delta<0||delta>60)throw new Error('Usa un plazo par de 2 a 60 unidades y un ajuste entero de 0 a 60.');
  const cap=mode==='maxExtension'?base:mode==='stepExtension'?base/2:60;
  if((mode==='maxExtension'||mode==='stepExtension')&&delta>cap)throw new Error('El ajuste supera el límite de este supuesto.');
  const active=mode==='urgent'?base/2:mode==='maxExtension'||mode==='stepExtension'?base+delta:base;
  const paused=mode==='pause'?delta:0;
  return {active,paused,total:active+paused,cap};
}
