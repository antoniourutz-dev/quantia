import type { StudyAtlasData } from '../studyTopics/atlas';
import type { ActivityRef, ConceptRef } from './learningEngine';

export type ConceptDefinition={id:string;sheetId:string;anchor:string;label:string};
export type BoundConcept={ref:ConceptRef;label:string;article:string};
/** An explicit editorial binding, not guessed from a table cell or question text. */
export function bindConcept(atlas:StudyAtlasData,def:ConceptDefinition):BoundConcept{
 const sheet=atlas.sheets.find(s=>s.id===def.sheetId);
 const rule=sheet?.rules.find(r=>r.anchor===def.anchor);
 if(!rule||!def.id.trim()||!def.label.trim())throw Error('Missing explicit rule binding');
 return {ref:{curriculum:atlas.curriculum_key,topic:atlas.topic_code,manualVersionId:atlas.source.version_id,atlasVersion:atlas.atlas_version,anchor:rule.anchor,conceptId:def.id},label:def.label,article:rule.article};
}
export type PracticeSelection={anchor:string;title:string;versionId:string;version:string;limit:number;mode:'ready'};
/** Matches the existing reader bridge. The caller must pass actual row status,
 * not the informational status inside the JSON. Access still enforced by RLS.
 * This is a rule-level request, NOT evidence of concept-level bank coverage. */
export function bankSelection(atlas:StudyAtlasData,concept:BoundConcept,context:{atlasRowStatus:string;currentManualId:string;currentManualVersionId:string;manualRowStatus:string}):PracticeSelection|null{
 const r=concept.ref;
 if(context.atlasRowStatus!=='published'||context.manualRowStatus!=='published'||context.currentManualId!==atlas.source.document_id||context.currentManualVersionId!==atlas.source.version_id||r.manualVersionId!==atlas.source.version_id||r.atlasVersion!==atlas.atlas_version||r.curriculum!==atlas.curriculum_key||r.topic!==atlas.topic_code||!atlas.sheets.some(s=>s.rules.some(x=>x.anchor===r.anchor&&x.article===concept.article)))return null;
 return {anchor:r.anchor,title:'Art. '+concept.article,versionId:atlas.source.version_id,version:atlas.source.version,limit:10,mode:'ready'};
}
export type CaseTarget={id:string;concept:ConceptRef;violation:boolean;expectedRuleId?:string};
export type CaseAnswer={targetId:string;ruleId:string};
/** Grade only the authored scenario conditions. Does not determine general legal conformity. */
export function gradeMultiCase(targets:readonly CaseTarget[],answers:readonly CaseAnswer[]){
 if(targets.length<3||targets.filter(t=>t.violation).length<2||!targets.some(t=>!t.violation))throw Error('Require multiple violations and at least one compatible element');
 const ids=new Set(targets.map(t=>t.id)),answerMap=new Map(answers.map(a=>[a.targetId,a.ruleId]));
 if(ids.size!==targets.length||answerMap.size!==answers.length||answers.some(a=>!ids.has(a.targetId)||!a.ruleId.trim())||targets.some(t=>t.violation&&!t.expectedRuleId?.trim()))throw Error('Invalid authored case or selection');
 const outcomes=targets.map(t=>{
  const selected=answerMap.get(t.id);
  const kind=t.violation?(selected===undefined?'omitted':selected===t.expectedRuleId?'correct':'wrong-rule'):(selected===undefined?'correct-rejection':'false-alarm');
  return {targetId:t.id,concept:t.concept,kind,localizationCorrect:t.violation?selected!==undefined:selected===undefined,ruleCorrect:t.violation?selected===t.expectedRuleId:null};
 });
 const count=(kind:string)=>outcomes.filter(o=>o.kind===kind).length;
 return {outcomes,detected:count('correct')+count('wrong-rule'),correctRules:count('correct'),omitted:count('omitted'),falseAlarms:count('false-alarm'),wrongRules:count('wrong-rule'),correctRejections:count('correct-rejection')};
}
/** Activity identity must remain stable within a concept and version. */
export function activityFor(concept:BoundConcept,definition:Omit<ActivityRef,'concept'>):ActivityRef{
 return {...definition,concept:concept.ref};
}
