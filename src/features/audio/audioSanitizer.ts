import { FFmpeg } from '@ffmpeg/ffmpeg';
import coreAsset from '@ffmpeg/core?url';
import wasmAsset from '@ffmpeg/core/wasm?url';
import { audioExtension, MAX_AUDIO_BYTES } from './adminAudioModel';

type Extension = 'm4a'|'mp3';
type Tags = Record<string,string>;
type Probe = { format?: { format_name?: string; duration?: string; tags?: Tags }; streams?: { codec_type?:string; codec_name?:string; tags?:Tags }[]; chapters?: unknown[] };
export type SanitizedAudio = Readonly<{ file:File; duration:number; extension:Extension; mime:string; sha256:string }>;
const verified = new WeakSet<SanitizedAudio>();
export const isVerifiedAudio = (value:SanitizedAudio) => verified.has(value);
const decoder = new TextDecoder();
const MAX_RUNTIME = 150_000;
const ownURL = (path:string) => {
  const url = new URL(path,window.location.href);
  if(url.origin!==window.location.origin)throw new Error('El motor de limpieza debe estar alojado en Kuantia.');
  return url.href;
};
function tagsAllowed(tags:Tags|undefined,scope:'format'|'stream',extension:Extension) {
  const allowed:Record<string,RegExp> = extension==='mp3' ? {} : scope==='format'
    ? {major_brand:/^M4A $/,minor_version:/^\d{1,8}$/,compatible_brands:/^M4A (?:isom|iso2|mp41|mp42|M4A )+$/}
    : {language:/^und$/,handler_name:/^SoundHandler$/,vendor_id:/^\[0\]\[0\]\[0\]\[0\]$/};
  return Object.entries(tags??{}).every(([key,value])=>Object.prototype.hasOwnProperty.call(allowed,key)&&allowed[key].test(value));
}
function verifyProbe(probe:Probe,extension:Extension) {
  const streams=probe.streams??[];
  const validFormat=extension==='m4a'?probe.format?.format_name?.split(',').includes('m4a'):probe.format?.format_name==='mp3';
  const duration=Number(probe.format?.duration);
  if(!validFormat||streams.length!==1||streams[0].codec_type!=='audio'||streams[0].codec_name!==(extension==='m4a'?'aac':'mp3')||(probe.chapters??[]).length||!Number.isFinite(duration)||duration<=0)throw new Error('El resultado no es un audio compatible de una sola pista.');
  if(!tagsAllowed(probe.format?.tags,'format',extension)||!tagsAllowed(streams[0].tags,'stream',extension))throw new Error('El resultado contiene etiquetas no autorizadas. No se subirá.');
  return duration;
}
async function readText(ff:FFmpeg,name:string) {
  const result=await ff.readFile(name);
  if(typeof result==='string')return result;
  return decoder.decode(result);
}
async function streamHash(ff:FFmpeg,input:string,output:string) {
  const status=await ff.exec(['-v','error','-i',input,'-map','0:a:0','-c:a','copy','-f','streamhash','-hash','sha256',output],45_000);
  if(status!==0)throw new Error('No se pudo verificar la integridad del audio.');
  const hash=(await readText(ff,output)).trim().match(/^0,a,SHA256=([0-9a-f]{64})$/i)?.[1];
  if(!hash)throw new Error('La comprobación de integridad no produjo una huella válida.');
  return hash.toLowerCase();
}
async function probe(ff:FFmpeg,input:string,output:string):Promise<Probe>{
  // core 0.12.10 may return -1 even when ffprobe successfully writes its report (#817).
  // A fresh, complete report is mandatory; neither a timeout nor invalid JSON is accepted.
  const code=await ff.ffprobe(['-v','error','-show_format','-show_streams','-show_chapters','-of','json',input,'-o',output],30_000);
  if(code!==0&&code!==-1)throw new Error('No se pudo inspeccionar el archivo de audio (código '+code+').');
  try {
    const report=JSON.parse(await readText(ff,output)) as Probe;
    if(!report||typeof report.format?.format_name!=='string'||!Number.isFinite(Number(report.format.duration))||Number(report.format.duration)<=0||!Array.isArray(report.streams)||!report.streams.length||!Array.isArray(report.chapters))throw new Error('Informe incompleto');
    return report;
  }catch{
    throw new Error('El motor no produjo un informe de audio válido (código '+code+'). No se subirá el archivo.');
  }
}
export async function sanitizeAudio(original:File,progress:(stage:string)=>void=()=>{}):Promise<SanitizedAudio>{
  const extension=audioExtension(original.name);
  if((extension!=='m4a'&&extension!=='mp3')||original.size<=0||original.size>MAX_AUDIO_BYTES)throw new Error('Selecciona un M4A o MP3 de hasta 50 MB.');
  if(typeof WebAssembly==='undefined'||typeof Worker==='undefined')throw new Error('Este navegador no permite la limpieza local. Usa un navegador actualizado.');
  const ff=new FFmpeg();
  let timer:number|undefined;
  const task=async():Promise<SanitizedAudio>=>{
    progress('Cargando motor de limpieza local…');
    await ff.load({coreURL:ownURL(coreAsset),wasmURL:ownURL(wasmAsset)});
    const input='original.'+extension,output='clean.'+extension;
    progress('Inspeccionando el audio original…');
    await ff.writeFile(input,new Uint8Array(await original.arrayBuffer()));
    const before=await probe(ff,input,'before.json');
    const first=before.streams?.find(s=>s.codec_type==='audio');
    if(first?.codec_name!==(extension==='m4a'?'aac':'mp3'))throw new Error('Solo se admite M4A con AAC o MP3 real; no se recodifica el archivo.');
    const beforeDuration=Number(before.format?.duration);
    if(!Number.isFinite(beforeDuration)||beforeDuration<=0)throw new Error('Duración original no válida.');
    const originalHash=await streamHash(ff,input,'before.sha256');
    progress('Eliminando etiquetas y pistas adicionales sin recodificar…');
    const args=['-v','error','-i',input,'-map','0:a:0','-c:a','copy','-map_metadata','-1','-map_metadata:s:a','-1','-map_chapters','-1','-fflags','+bitexact','-flags:a','+bitexact'];
    if(extension==='m4a')args.push('-movflags','+faststart','-metadata:s:a:0','handler_name=SoundHandler','-metadata:s:a:0','language=und');
    else args.push('-id3v2_version','0','-write_id3v1','0');
    args.push(output);
    if(await ff.exec(args,60_000)!==0)throw new Error('No se pudo limpiar el audio. El archivo original no se subirá.');
    progress('Verificando etiquetas, duración e integridad SHA-256…');
    const after=await probe(ff,output,'after.json');
    const duration=verifyProbe(after,extension);
    if(Math.abs(duration-beforeDuration)>1)throw new Error('La duración cambió durante la limpieza. No se subirá.');
    const sha256=await streamHash(ff,output,'after.sha256');
    if(sha256!==originalHash)throw new Error('El contenido de la pista de audio ha cambiado. No se subirá.');
    const bytes=await ff.readFile(output);
    if(typeof bytes==='string'||!bytes.length||bytes.length>MAX_AUDIO_BYTES)throw new Error('El resultado limpio no tiene un tamaño válido.');
    const mime=extension==='m4a'?'audio/mp4':'audio/mpeg';
    const copy=new Uint8Array(bytes.length);copy.set(bytes);
    const file=new File([copy.buffer],'audio.'+extension,{type:mime,lastModified:0});
    const result=Object.freeze({file,duration:Math.ceil(duration),extension,mime,sha256});
    verified.add(result);
    return result;
  };
  try{
    return await Promise.race([task(),new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(new Error('La limpieza superó el tiempo máximo. No se ha subido ningún archivo.')),MAX_RUNTIME);})]);
  }finally{
    if(timer!==undefined)clearTimeout(timer);
    ff.terminate();
  }
}
