import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

type Row = {id:string;statement:string;options:string[];correct:string;original:string|null;originalEditorial:string|null;revision:string;
  content:Record<string,unknown>};
export default function EditorialReviewPanel(){
  const [rows,setRows]=useState<Row[]>([]);
  const [after,setAfter]=useState(0);
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;setBusy(true);setError('');
    void supabase.rpc('qa_editorial_review_list',{p_after:after}).then(({data,error})=>{
      if(!active)return;setBusy(false);
      if(error){setError('No se pudo acceder al catálogo editorial.');setRows([]);return;}
      setRows(Array.isArray(data)?data:[]);
    });
    return()=>{active=false;};
  },[after,refresh]);
  const decide=async(row:Row,action:'approve'|'withdraw')=>{
    if(!window.confirm(action==='approve'?'¿Confirmas que has revisado la clave, las alternativas y las fuentes?':'¿Retirar esta explicación del catálogo aprobado?'))return;
    setBusy(true);setError('');
    try{
      const {data,error}=await supabase.rpc('qa_editorial_review_decide',{p_id:Number(row.id),p_revision:row.revision,p_action:action});
      if(error||data!==true){setError('No se guardó: revisión modificada, incompleta o acceso denegado.');return;}
      setRefresh(x=>x+1);
    }finally{setBusy(false);}
  };
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">Revisión editorial · Administrativo C1 GV</h2>
    <p>La aprobación no modifica el enunciado, las opciones ni la clave. Solo revisa el contenido didáctico.</p>
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">Cargando…</p>}
    {rows.map(row=><article key={row.id} className="rounded-xl border p-4 space-y-2">
      <p className="font-semibold">#{row.id} · {String(row.content.status)}</p><p>{row.statement}</p>
      <ol className="list-decimal pl-5">{row.options.map((o,i)=><li key={i}>{o}</li>)}</ol>
      <p>Clave original: {row.correct}</p><p>Explicación original: {row.original}</p><p>Editorial original: {row.originalEditorial}</p>
      {['explanation_neutral','conceptual_clarification','practical_example','diagram','calculation','source_reference','source_urls','source_url'].map(key=>
       <p key={key}><strong>{key}: </strong>{typeof row.content[key]==='string'?String(row.content[key]):JSON.stringify(row.content[key]??null)}</p>)}
      <button className="rounded border px-3 py-2" disabled={busy} onClick={()=>void decide(row,row.content.status==='approved'?'withdraw':'approve')}>
       {row.content.status==='approved'?'Retirar':'Aprobar'}</button>
    </article>)}
    <div className="flex gap-3"><button disabled={busy||after===0} onClick={()=>setAfter(0)}>Primera página</button>
    <button disabled={busy||rows.length<20} onClick={()=>setAfter(Number(rows[rows.length-1].id))}>Siguiente página</button></div>
  </section>;
}
