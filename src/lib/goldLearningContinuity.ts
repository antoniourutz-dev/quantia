import type {GoldJourney} from './goldJourneyApi';
import type {GoldManualTarget} from './goldCoachPlan';
import {readGoldStudySelection,saveGoldStudySelection,isGoldStudySelection,type GoldStudySelection} from './goldStudyScope';
export type GoldSurface='coach'|'manual'|'practice'|'results';
/**
 * One controller per authenticated shell, curriculum and question-origin preference.
 * Never caches question text, answers, tokens or access rights. A snapshot is
 * presentation-only until the destination obtains a fresh authorized RPC result.
 */
export class GoldLearningContinuity {
 private current:GoldJourney|null=null;
 private studyPreference:{userId:string;selection:GoldStudySelection}|null=null;
 studySelection(userId:string):GoldStudySelection{return this.studyPreference?.userId===userId?{...this.studyPreference.selection}:readGoldStudySelection(userId);}
 studyTopic(userId:string){return this.studySelection(userId).topicNumber;}
 selectStudySelection(userId:string,selection:GoldStudySelection){
   if(!userId||!isGoldStudySelection(selection))return false;
   this.studyPreference={userId,selection:{...selection}};return saveGoldStudySelection(userId,selection);
 }
 selectStudyTopic(userId:string,topicNumber:number|null){return this.selectStudySelection(userId,{topicNumber});}
 private revision=0;
 private reviewed:GoldManualTarget|null=null;
 private modules=new Map<GoldSurface,Promise<void>>();
 snapshot(){return this.current;}
 generation(){return this.revision;}
 remember(j:GoldJourney|null,generation=this.revision){
   if(generation!==this.revision)return null;
   const previous=this.current;
   this.current=j&&previous&&previous.manual_version_id===j.manual_version_id&&
    previous.manual_anchor===j.manual_anchor&&previous.family===j.family&&
    !j.objective_label&&previous.objective_label?{...j,objective_label:previous.objective_label}:j;
   return this.current;
 }
 recordReviewed(target:GoldManualTarget){this.reviewed={...target};}
 wasReviewed(target:GoldManualTarget){return this.reviewed?.versionId===target.versionId&&this.reviewed.anchor===target.anchor&&this.reviewed.topicNumber===target.topicNumber;}
 clear(){this.current=null;this.reviewed=null;this.revision++;}
 /** Only loads UI code, not protected material. Failed imports may be retried. */
 prepare(surface:GoldSurface,load:()=>Promise<unknown>):Promise<void>{
   const existing=this.modules.get(surface);if(existing)return existing;
   const pending=Promise.resolve().then(load).then(()=>undefined).catch(error=>{
     if(this.modules.get(surface)===pending)this.modules.delete(surface);
     throw error;
   });
   this.modules.set(surface,pending);return pending;
 }
}
