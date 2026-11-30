import { getSafeSupabaseSession, supabase } from './supabaseClient';
import { getPendingQuestionActivity } from './questionActivity';
import { getCaseQuestions, getPracticalCases, type PracticalCase } from './practicalCases';
import { getQuestionSnapshotFromTables } from './quantia/questionQueries';
import { summarizeC1Cases, summarizeC1Theory, type ScoredActivity } from './c1CaseProgress';

// Fresh, owner-scoped, paginated read; merge pending events by event ID so
// offline activity and already-synced rows cannot inflate the score.
async function loadScoredActivity(curriculum: string, userId: string): Promise<ScoredActivity[]> {
  if (curriculum !== 'gv_adm_c1_2026' || !userId || (await getSafeSupabaseSession())?.user.id !== userId) throw new Error('Contexto de estudio no válido.');
  const events = new Map<string, ScoredActivity>();
  for (let offset = 0; ; offset += 500) {
    const {data,error} = await supabase.from('user_question_activity').select('event_id,session_id,question_id,answered_at,is_correct').eq('user_id',userId).eq('curriculum',curriculum).eq('surface','test').order('event_id').range(offset,offset+499);
    if (error) throw error;
    const page = data ?? [];
    for (const row of page) {
      if (typeof row.is_correct !== 'boolean' || !row.answered_at) continue;
      events.set(String(row.event_id),{sessionId:String(row.session_id),questionId:String(row.question_id),answeredAt:String(row.answered_at),isCorrect:row.is_correct});
    }
    if (page.length < 500) break;
  }
  for (const a of getPendingQuestionActivity({userId,curriculum})) {
    if (a.surface !== 'test' || typeof a.isCorrect !== 'boolean' || !a.answeredAt) continue;
    const old = events.get(a.eventId);
    if (!old || Date.parse(a.answeredAt) >= Date.parse(old.answeredAt)) events.set(a.eventId,{sessionId:a.sessionId,questionId:a.questionId,answeredAt:a.answeredAt,isCorrect:a.isCorrect});
  }
  if ((await getSafeSupabaseSession())?.user.id !== userId) throw new Error('El usuario activo ha cambiado.');
  return [...events.values()];
}
export async function loadC1ConceptActivity(userId:string) {
  return loadScoredActivity('gv_adm_c1_2026',userId);
}
export async function loadC1CaseProgress(curriculum:string,userId:string,cases:PracticalCase[]) {
  if (cases.some(c=>c.curriculum_key!==curriculum)) throw new Error('Caso de otro currículo.');
  const [links,activity] = await Promise.all([getCaseQuestions(cases.map(c=>c.id)),loadScoredActivity(curriculum,userId)]);
  return summarizeC1Cases(cases.flatMap(c=>{
    const ids = links.filter(l=>l.case_id===c.id).map(l=>String(l.question_id));
    if (!ids.length || (c.practical_case_questions?.[0] && c.practical_case_questions[0].count!==ids.length)) return [];
    return [{id:c.id,title:c.title,caseNumber:c.case_number,questionIds:ids}];
  }),activity);
}
export async function loadC1TheoryProgress(curriculum:string,userId:string) {
  const [questions,activity] = await Promise.all([getQuestionSnapshotFromTables({curriculum,maxQuestions:5000,questionScope:'all'}),loadScoredActivity(curriculum,userId)]);
  return summarizeC1Theory(questions.map(q=>q.id),activity);
}

export async function loadC1MasteryMission(curriculum:string,userId:string) {
  const { buildC1MasteryMission,buildC1MasteryMap,recommendC1MasteryTopic } = await import('./c1MasteryMission');
  const { loadC1Topics }=await import('./c1TopicPractice');
  const [questions,activity,topics] = await Promise.all([getQuestionSnapshotFromTables({curriculum,maxQuestions:5000,questionScope:'all'}),loadScoredActivity(curriculum,userId),loadC1Topics()]);
  const eligible=questions.filter(q=>q.correctAnswer!==null);
  const now=Date.now();
  const mission=buildC1MasteryMission(eligible,activity,now);
  const map=buildC1MasteryMap(eligible,activity,topics.map(t=>({id:t.id,topic_number:t.topic_number,title:t.title,questionIds:t.questions.map(q=>q.id)})),now);
  const recommendation=recommendC1MasteryTopic(map);
  let practical: {total:number;completed:number;strong:number;recommended:PracticalCase|null;reason:string|null;unavailable:boolean};
  try {
    const cases=await getPracticalCases(curriculum);
    const links=await getCaseQuestions(cases.map(c=>c.id));
    const rows=summarizeC1Cases(cases.flatMap(c=>{const ids=links.filter(l=>l.case_id===c.id).map(l=>String(l.question_id));return ids.length&&(!c.practical_case_questions?.[0]||c.practical_case_questions[0].count===ids.length)?[{id:c.id,title:c.title,caseNumber:c.case_number,questionIds:ids}]:[];}),activity,now);
    const next=rows[0];
    practical={total:rows.length,completed:rows.filter(r=>r.completeAttempts>0).length,strong:rows.filter(r=>r.latestCompleteScore!==null&&r.latestCompleteScore>=0.8).length,recommended:cases.find(c=>c.id===next?.id)??null,reason:next?.reason??null,unavailable:rows.length!==cases.length};
  } catch {practical={total:0,completed:0,strong:0,recommended:null,reason:null,unavailable:true};}
  return {...mission,map,recommendation,practical};
}

export async function loadC1PersonalCoach(userId:string,minutes:number,examNear=false) {
  const curriculum='gv_adm_c1_2026';
  const [{buildC1TodayPlan},{loadC1Topics},{groupC1TopicQuestions},{constitutionManualLinks},{listStudyTopics,listStudyProgress}]=await Promise.all([
    import('./c1PersonalCoach'),import('./c1TopicPractice'),import('./c1TopicSections'),import('../features/studyTopics/manualPracticeBridge'),import('../features/studyTopics/studyTopicsApi')
  ]);
  const [questions,activity,topics]=await Promise.all([getQuestionSnapshotFromTables({curriculum,maxQuestions:5000,questionScope:'all'}),loadScoredActivity(curriculum,userId),loadC1Topics()]);
  let unreadConstitution=false;
  try{
    const catalog=await listStudyTopics(curriculum);
    const manual=catalog.find(t=>t.topicNumber===1)?.documents.find(d=>d.kind==='manual');
    if(manual?.current?.version==='1.5'&&manual.current.status==='published'){
      const progress=await listStudyProgress([manual.id]);
      unreadConstitution=!progress.some(p=>p.documentId===manual.id&&p.versionId===manual.current?.id&&(p.progress>0||p.completedAt));
    }
  }catch{ /* reading not verified: do not infer it */ }
  const concepts=topics.flatMap(t=>groupC1TopicQuestions(t.topic_number,t.questions).filter(g=>g.id!=='unclassified'&&!g.id.startsWith('editorial:')).map(g=>({
    id:t.id+':'+g.id,topicNumber:t.topic_number,title:g.title,questions:g.questions,studyAnchor:t.topic_number===1&&unreadConstitution?constitutionManualLinks[g.id]:undefined
  })));
  let cases:import('./c1PersonalCoach').CoachCase[]=[];
  let practicalUnavailable=false;
  try{
    const catalog=await getPracticalCases(curriculum);
    if(catalog.length){
      const [links,available]=await Promise.all([getCaseQuestions(catalog.map(c=>c.id)),getQuestionSnapshotFromTables({curriculum,maxQuestions:5000,questionScope:'all',contentKind:'practical'})]);
      const ids=new Set(available.filter(q=>q.correctAnswer!==null).map(q=>q.id));
      const complete=catalog.flatMap(c=>{
        const questionIds=links.filter(l=>l.case_id===c.id).sort((a,b)=>a.position-b.position).map(l=>String(l.question_id));
        return questionIds.length&&questionIds.every(id=>ids.has(id))&&(!c.practical_case_questions?.[0]||c.practical_case_questions[0].count===questionIds.length)?[{id:c.id,title:c.title,caseNumber:c.case_number,questionIds}]:[];
      });
      const progress=summarizeC1Cases(complete,activity);
      cases=progress.flatMap(p=>{const c=catalog.find(x=>x.id===p.id);const input=complete.find(x=>x.id===p.id);return c&&input?[{case:c,progress:p,questionIds:input.questionIds}]:[];});
      practicalUnavailable=complete.length!==catalog.length;
    }
  }catch{practicalUnavailable=true;}
  if((await getSafeSupabaseSession())?.user.id!==userId)throw Error('El usuario activo ha cambiado.');
  const plan=buildC1TodayPlan({questions,concepts,cases,activity,minutes,examNear,practicalUnavailable});
  if(import.meta.env.VITE_C1_INVALIDITY_PILOT!=='true'||examNear)return plan;
  const {selectInvalidityFocus}=await import('./c1InvalidityPilot');
  const topicIds=new Set(topics.filter(t=>t.topic_number===30).flatMap(t=>t.questions.map(q=>q.id)));
  const pilotFocus=selectInvalidityFocus(questions.filter(q=>topicIds.has(q.id)),activity);
  if((await getSafeSupabaseSession())?.user.id!==userId)throw Error('El usuario activo ha cambiado.');
  return {...plan,pilotFocus};
}
