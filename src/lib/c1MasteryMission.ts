import type { ScoredActivity } from './c1CaseProgress';
const DAY = 86400000;
const RETRY = 10*60000;
export type MasteryMission<T> = {total:number;mastered:number;fresh:number;reinforce:number;waiting:number;due:number;batch:T[]};
export function buildC1MasteryMission<T extends {id:string}>(questions:T[],activity:ScoredActivity[],now=Date.now(),limit=20):MasteryMission<T> {
  const pool = [...new Map(questions.map(q=>[q.id,q])).values()];
  const ids = new Set(pool.map(q=>q.id));
  const byQuestion = new Map<string,Map<string,ScoredActivity>>();
  for(const e of activity) {
    const ts=Date.parse(e.answeredAt);
    if(!ids.has(e.questionId)||!e.sessionId||!Number.isFinite(ts)||ts>now)continue;
    const sessions=byQuestion.get(e.questionId)??new Map<string,ScoredActivity>();
    const old=sessions.get(e.sessionId);
    if(!old||ts>=Date.parse(old.answeredAt))sessions.set(e.sessionId,e);
    byQuestion.set(e.questionId,sessions);
  }
  const state:MasteryMission<T>={total:pool.length,mastered:0,fresh:0,reinforce:0,waiting:0,due:0,batch:[]};
  const fresh:T[]=[],weak:T[]=[],due:T[]=[];
  for(const q of pool) {
    const events=[...(byQuestion.get(q.id)?.values()??[])].sort((a,b)=>Date.parse(a.answeredAt)-Date.parse(b.answeredAt));
    if(!events.length){state.fresh++;fresh.push(q);continue;}
    let firstCorrect:number|null=null,mastered=false;
    for(const e of events){
      const ts=Date.parse(e.answeredAt);
      if(!e.isCorrect){firstCorrect=null;mastered=false;}
      else if(firstCorrect===null)firstCorrect=ts;
      else if(ts-firstCorrect>=DAY)mastered=true;
    }
    if(mastered){state.mastered++;continue;}
    const last=events[events.length-1];
    if(!last.isCorrect){
      state.reinforce++;
      if(now-Date.parse(last.answeredAt)>=RETRY)weak.push(q);
      continue;
    }
    if(firstCorrect!==null&&now-firstCorrect>=DAY){state.due++;due.push(q);}
    else state.waiting++;
  }
  // Finish due retrieval and repair failures without forcing immediate repetition.
  // Reserve space for new material whenever the pool permits.
  const n=Math.max(0,Math.trunc(limit));
  const review=[...due,...weak];
  const takeReview=Math.min(review.length,Math.ceil(n*0.6));
  const takeFresh=Math.min(fresh.length,n-takeReview);
  state.batch=[...review.slice(0,takeReview),...fresh.slice(0,takeFresh),...review.slice(takeReview,takeReview+Math.max(0,n-takeReview-takeFresh))];
  return state;
}

export type MasteryTopicInput = {id:string;topic_number:number;title:string;questionIds:string[]};
export type MasteryTopic = {id:string;number:number|null;title:string;total:number;mastered:number;fresh:number;reinforce:number;waiting:number;due:number;ready:number};
export function buildC1MasteryMap<T extends {id:string}>(questions:T[],activity:ScoredActivity[],topics:MasteryTopicInput[],now=Date.now()):MasteryTopic[] {
  const pool=new Map(questions.map(q=>[q.id,q]));
  const assigned=new Set<string>();
  const summarize=(id:string,number:number|null,title:string,ids:string[]):MasteryTopic=>{
    const selected=[...new Set(ids)].flatMap(qid=>{
      const q=pool.get(qid);
      if(!q||assigned.has(qid))return [];
      assigned.add(qid);return [q];
    });
    const state=buildC1MasteryMission(selected,activity,now,selected.length);
    return {id,number,title,total:state.total,mastered:state.mastered,fresh:state.fresh,reinforce:state.reinforce,waiting:state.waiting,due:state.due,ready:state.batch.length};
  };
  const rows=[...topics].sort((a,b)=>a.topic_number-b.topic_number).map(t=>summarize(t.id,t.topic_number,t.title,t.questionIds));
  const unmatched=[...pool.keys()].filter(id=>!assigned.has(id));
  if(unmatched.length)rows.push(summarize('unassigned',null,'Sin asignación oficial comprobada',unmatched));
  return rows;
}
export function recommendC1MasteryTopic(rows:MasteryTopic[]):MasteryTopic|null {
  return [...rows].filter(r=>r.number!==null&&r.ready>0&&r.total>0).sort((a,b)=>
    (b.due+b.reinforce)/b.total-(a.due+a.reinforce)/a.total ||
    a.mastered/a.total-b.mastered/b.total ||
    (a.number??0)-(b.number??0))[0]??null;
}
