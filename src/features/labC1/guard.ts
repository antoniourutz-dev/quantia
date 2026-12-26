// Authentication, read-only feature/scope RPCs and a single audio playback URL.
export const audioObject=/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(?:m4a|mp3)$/;
// No broad REST, storage or function access, even if a future component tries to sync.
const post=new Set(['/auth/v1/token','/auth/v1/logout','/functions/v1/login-with-username',
  '/rest/v1/rpc/kuantia_feature_enabled','/rest/v1/rpc/student_access_scope','/rest/v1/rpc/get_c1_personal_coach_bootstrap']);
const get=new Set(['/auth/v1/user','/rest/v1/preguntas','/rest/v1/study_topics',
  '/rest/v1/user_study_annotations','/rest/v1/user_study_progress',
  '/rest/v1/study_audio_topic_links','/rest/v1/user_audio_progress','/rest/v1/study_document_versions','/rest/v1/c1_aptitude_results']);
export function allowed(origin:string,url:URL,method:string){
  if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password)return false;
  if(url.pathname==='/auth/v1/logout'&&url.searchParams.get('scope')!=='local')return false;
  if(url.pathname==='/rest/v1/user_notes'||url.pathname==='/rest/v1/user_highlights_v2'){
    const query=url.searchParams;
    const cols=url.pathname.endsWith('/user_notes')?'question_id,content':'question_id,content_type,answer_index,spans';
    return method==='GET'&&query.get('select')===cols&&/^eq\.[\w-]+$/.test(query.get('user_id')??'')&&
      /^in\.\(\d+(,\d+){0,119}\)$/.test(query.get('question_id')??'')&&query.getAll('question_id').length===1&&query.getAll('user_id').length===1;
  }
  const prefix='/storage/v1/object/sign/kuantia-audio/';
  if(method==='POST'&&url.pathname.startsWith(prefix))return !url.search&&audioObject.test(url.pathname.slice(prefix.length));
  return method==='GET'?get.has(url.pathname):method==='POST'&&post.has(url.pathname);
}
