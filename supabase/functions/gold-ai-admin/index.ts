import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';
import { executeTutor, MODEL, type TutorResult, type TutorFailureReason } from '../gold-ai/core.ts';

const origins=['https://kuantia.vercel.app'];
const diagnostic:Record<TutorFailureReason,string>={
 response_incomplete:'Respuesta incompleta del proveedor.',
 response_structure:'Formato de respuesta inesperado.',
 response_refused:'El proveedor no entregó una explicación.',
 invalid_json:'Respuesta no interpretable.',
 insufficient_evidence:'El modelo no encontró fundamento suficiente para este error.',
 invalid_fields:'La explicación no cumple los requisitos de formato o extensión.',
 invalid_reference:'Referencia a un fragmento no disponible.',
 usage_unverified:'Consumo no conciliado: se conserva la reserva.',
 transport_unknown:'Error de comunicación; el consumo puede haberse producido.',
 context_unavailable:'Contexto o fuentes no disponibles.',
 reservation_unavailable:'Presupuesto o intento de esta versión no disponible.',
 settlement_failed:'No se pudo contabilizar la respuesta.',
 source_changed:'El documento o pregunta cambió durante la solicitud.',
};
Deno.serve(async(req:Request)=>{
 const pre=corsPreflightResponse(req,origins);if(pre)return pre;
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{
   ...buildCorsHeaders(req,origins),'content-type':'application/json','cache-control':'no-store'}});
 if(req.method!=='POST')return reply({status:'invalid'},405);
 const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
 const url=Deno.env.get('SUPABASE_URL'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!token||!url||!serviceKey)return reply({status:'forbidden'},401);
 try{
   const raw=await req.text();if(new TextEncoder().encode(raw).length>1024)return reply({status:'invalid'},400);
   const body=JSON.parse(raw);
   if(!body||typeof body!=='object'||Array.isArray(body))return reply({status:'invalid'},400);
   const action=body.action;
   if(!['status','validate','activate','stop','expand','contract'].includes(action)||
      Object.keys(body).length!==(action==='validate'||action==='activate'||action==='expand'?2:1)||
      (action==='validate'&&(typeof body.questionId!=='string'||!/^[1-9]\d{0,14}$/.test(body.questionId)))||
      (action==='activate'&&body.confirmReviewed!==true)||
      (action==='expand'&&body.confirmExpansion!==true))return reply({status:'invalid'},400);
   const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
   const auth=await service.auth.getUser(token);const actor=auth.data.user?.id;
   if(auth.error||!actor)return reply({status:'forbidden'},401);
   const authorized=async()=>{
      const u=await service.auth.getUser(token);
      if(u.error||u.data.user?.id!==actor)return false;
      const fresh=await service.auth.admin.getUserById(actor);const user=fresh.data.user;
      if(fresh.error||!user||user.is_anonymous||(user.banned_until&&Date.parse(user.banned_until)>Date.now()))return false;
      const role=await service.rpc('gold_ai_admin_owner',{p_actor:actor});
      return !role.error&&role.data===true;
   };
   if(!(await authorized()))return reply({status:'forbidden'},403);
   const key=Deno.env.get('GOLD_AI_OPENAI_KEY')?.trim();
   const modelReady=!!key&&Deno.env.get('GOLD_AI_MODEL')===MODEL&&Deno.env.get('GOLD_AI_ENABLED')!=='false';
   const snapshot=async(message?:string)=>{
      if(!(await authorized()))return reply({status:'forbidden'},403);
      const s=await service.rpc('gold_ai_admin_status',{p_actor:actor});
      if(s.error||!s.data)return reply({status:'unavailable'},503);
      const coverage=await service.rpc('gold_ai_admin_coverage',{p_actor:actor});
      if(coverage.error||!coverage.data)return reply({status:'unavailable'},503);
      return reply({status:'ok',configured:modelReady,model:MODEL,...s.data,coverage:coverage.data,message});
   };
   if(action==='status')return await snapshot();
   if(action==='stop'){
      const r=await service.rpc('gold_ai_admin_stop',{p_actor:actor});
      return await snapshot(!r.error&&r.data===true?'Motor detenido.':'No se ha podido detener.');
   }
   if(action==='contract'){
     const r=await service.rpc('gold_ai_admin_set_expansion',{p_actor:actor,p_enabled:false});
     return await snapshot(!r.error&&r.data===true?'Cobertura ampliada detenida.':'No se ha podido confirmar el cambio.');
   }
   if(!modelReady)return await snapshot('Comprueba la clave, el modelo y el interruptor de emergencia.');
   if(action==='expand'){
     const r=await service.rpc('gold_ai_admin_set_expansion',{p_actor:actor,p_enabled:true});
     return await snapshot(!r.error&&r.data===true?'Cobertura documental de C1 habilitada.':'Activa primero el piloto y comprueba la cobertura.');
   }
   if(action==='activate'){
      const r=await service.rpc('gold_ai_admin_activate',{p_actor:actor});
      return await snapshot(!r.error&&r.data===true?'Piloto habilitado.':'No se cumplen todavía las condiciones de activación.');
   }
   let reserved:string|null=null;
   const questionId=body.questionId as string;
   // Same core/prompt/cost guard used by learners, but with fixed candidate data,
   // no student history, and a distinct validation ledger purpose.
   const result: TutorResult=await executeTutor(crypto.randomUUID(),{
     authorize:authorized,
     context:async()=>{
       const r=await service.rpc('gold_ai_admin_context',{p_actor:actor,p_question_id:questionId});
       if(r.error)throw new Error('context unavailable');return r.data;
     },
     reserve:async(_,ctx)=>{
       const r=await service.rpc('gold_ai_admin_reserve_v2',{p_actor:actor,p_question_id:questionId,
         p_revision:ctx.questionRevision,p_version:ctx.versionId});
       reserved=!r.error&&typeof r.data==='string'?r.data:null;return reserved;
     },
     generate:async(request)=>{
       const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',
         headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(request),
         signal:AbortSignal.timeout(20000),redirect:'error'});
       if(!r.ok)throw new Error('provider unavailable');return await r.json();
     },
     finalize:async(id,s)=>{
       const r=await service.rpc('gold_ai_pilot_finalize',{p_request_id:id,p_state:s.state,
         p_input_tokens:s.usage?.input??null,p_output_tokens:s.usage?.output??null});
       return !r.error&&r.data===true;
     }
   });
   if(result.status!=='ok'){
     const reason=result.reason;
     // Only a fixed categorical code, never the source, provider payload or credentials.
     if(reason)console.warn('gold_ai_validation:'+reason);
     return await snapshot((reason?diagnostic[reason]:'Solicitud no disponible.')+' No se ha mostrado ninguna explicación. Si hubo tokens facturados, se contabilizan. No hay reintento automático.');
   }
   if(!reserved)return await snapshot('No se ha podido confirmar la reserva.');
   if(!(await authorized()))return reply({status:'forbidden'},403);
   const saved=await service.rpc('gold_ai_admin_save',{p_actor:actor,p_request:reserved,p_lesson:result});
   return await snapshot(!saved.error&&saved.data===true?'Ejemplo recibido. Revisa su contenido antes de activar.':'No se ha podido guardar el ejemplo.');
 }catch{return reply({status:'unavailable'},503);}
});
