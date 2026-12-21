// Only authentication and two existing STABLE, read-only RPCs may use POST.
// No broad REST, storage or function access, even if a future component tries to sync.
const post=new Set(['/auth/v1/token','/auth/v1/logout','/functions/v1/login-with-username',
  '/rest/v1/rpc/student_access_scope','/rest/v1/rpc/get_c1_personal_coach_bootstrap']);
const get=new Set(['/auth/v1/user','/rest/v1/preguntas','/rest/v1/study_topics',
  '/rest/v1/study_document_versions','/rest/v1/c1_aptitude_results']);
export function allowed(origin:string,url:URL,method:string){
  if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password)return false;
  if(url.pathname==='/auth/v1/logout'&&url.searchParams.get('scope')!=='local')return false;
  return method==='GET'?get.has(url.pathname):method==='POST'&&post.has(url.pathname);
}
