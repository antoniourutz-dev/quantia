import type { Question } from '../../types';
import { groupC1TopicStudySections } from '../../lib/c1TopicSections';
export type ManualPracticeSelection = {anchor:string;title:string;versionId:string;version:string;limit:number;mode?:'all'|'ready';groupId?:string};
type Rule={anchor:string;from:number;to:number;sub?:number};
const rule=(n:number,from:number,to=from,sub?:number):Rule=>({anchor:'T01-E01-R'+String(n).padStart(3,'0'),from,to,sub});
const ceRules:Rule[]=[
 rule(1,10),rule(2,11,13),rule(3,14),rule(4,15,19),rule(5,20,22),rule(6,23,26),rule(7,27,29),rule(8,30,38),rule(9,39,52),rule(10,53,53,1),rule(11,53,53,2),rule(12,53,53,3),rule(13,54),rule(14,55),
 {anchor:'T01-E02-R019',from:31,to:31,sub:1},
 {anchor:'T01-E03-R022',from:9,to:9,sub:3},
 {anchor:'T01-E03-R023',from:103,to:103,sub:1},
 {anchor:'T01-E03-R024',from:103,to:103,sub:3},
 {anchor:'T01-E03-R025',from:105,to:105},
 {anchor:'T01-E03-R026',from:106,to:106},
 {anchor:'T01-E03-R027',from:31,to:31,sub:2}
];
// Only the explicit single constitutional article (or a narrow range) is
// accepted. The current manual v1.5 anchors were checked against its published
// headings. Old numeric section keys cannot be interpreted as these anchors.
function parseCE(ref:string):{from:number;to:number;sub:number|null}|null {
 const cleaned=ref.trim().replace(/^(?:Constituci[oó]n(?:\s+Espa[nñ]ola)?|CE)\s*[:·]?\s*/i,'').replace(/^arts?\.?\s*/i,'').trim();
 const match=cleaned.match(/^(\d+)(?:\.(\d+))?(?:\.[a-z])?(?:\s*[-–]\s*(\d+))?$/i);
 if(!match)return null;
 const from=Number(match[1]),to=match[3]?Number(match[3]):from;
 if(to<from)return null;
 return {from,to,sub:match[2]?Number(match[2]):null};
}
export function questionsForManualSection(topicNumber:number,version:string,anchor:string,questions:Question[]):Question[]{
 if(!new RegExp('^T'+String(topicNumber).padStart(2,'0')+'-[A-Z0-9-]+$').test(anchor))return [];
 const rule=topicNumber===1&&version==='1.5'?ceRules.find(r=>r.anchor===anchor):undefined;
 return [...new Map(questions.filter(q=>{
   if(q.correctAnswer===null)return false;
   if(q.studySectionKey===anchor)return true;
   if(!rule)return false;
   const ref=parseCE(q.studyLawReference??'');
   return Boolean(ref&&ref.from>=rule.from&&ref.to<=rule.to&&(rule.sub===undefined||ref.sub===rule.sub));
 }).map(q=>[q.id,q])).values()];
}
export const constitutionManualLinks:Record<string,string>={
 'ce-personal':'T01-E01-R004','ce-expression':'T01-E01-R005','ce-participation':'T01-E01-R006',
 'ce-social':'T01-E01-R007','ce-duties':'T01-E01-R008','ce-principles':'T01-E01-R009','ce-suspension':'T01-E01-R014'
};

// Group practice is intentionally separate from an exact legal rule/anchor.
// A group may span several headings; only use it for an explicit group choice.
export function questionsForManualPractice(topicNumber:number,selection:ManualPracticeSelection,questions:Question[]):Question[]{
 if(!selection.groupId)return questionsForManualSection(topicNumber,selection.version,selection.anchor,questions);
 const group=groupC1TopicStudySections(topicNumber,questions).find(g=>g.id===selection.groupId&&g.id!=='unclassified'&&g.manualVersion===selection.version&&g.manualAnchor===selection.anchor);
 return group?.questions.filter(q=>q.correctAnswer!==null)??[];
}
