import {buildGoldKnowledgeProfile,summarizeGoldKnowledge,type GoldKnowledgeSummary} from './goldKnowledgeProfile';
import type {GoldEligible,GoldSectionChoice,GoldTopicChoice} from './goldCoachPlan';
import type {ScoredActivity} from './c1CaseProgress';

export type GoldMapCounts=GoldKnowledgeSummary&{
 /** Review timing is independent of evidence status; this subset is deferred by the server. */
 reviewDeferred:number;
 availableDifficulty:number;
 linkedQuestions:number;
 answeredQuestions:number;
};
export type GoldMapRule={anchor:string;title:string;counts:GoldMapCounts};
export type GoldMapSection={epigraph:string;title:string;counts:GoldMapCounts;rules:GoldMapRule[]};
export type GoldKnowledgeMap={
 overall:GoldMapCounts;
 topics:Array<GoldTopicChoice&{counts:GoldMapCounts}>;
 detail?:{topicNumber:number;sections:GoldMapSection[];unmappedQuestions:number};
};

/** One canonical family profile for the entire authorized curriculum. The map
 * projects it into topics, epigraphs and rules without inventing separate
 * mastery states. Families shared by rules are counted once at each parent.
 * Local question evidence is shown separately from the family-wide status. */
export function buildGoldKnowledgeMap(
 metadata:readonly GoldEligible[],activity:readonly ScoredActivity[],now:number,
 deferredFocusIds:ReadonlySet<string>,catalog:readonly GoldTopicChoice[],
 selectedTopic?:number,sections?:readonly GoldSectionChoice[]
):GoldKnowledgeMap{
 const pool=[...new Map(metadata.filter(q=>q.id&&q.family&&q.direct&&!q.reserved&&!q.inCase&&!q.assessment).map(q=>[q.id,q])).values()];
 const profile=buildGoldKnowledgeProfile(pool,activity,now);
 const byFamily=new Map(profile.map(f=>[f.family,f]));
 const answered=new Set(profile.flatMap(f=>{const unseen=new Set(f.unansweredIds);return f.questionIds.filter(id=>!unseen.has(id));}));
 const deferred=new Set(pool.filter(q=>deferredFocusIds.has(q.id)).map(q=>q.family));
 const summarize=(questions:readonly GoldEligible[]):GoldMapCounts=>{
   const families=[...new Set(questions.map(q=>q.family))].map(f=>byFamily.get(f)!);
   const ids=new Set(questions.map(q=>q.id));
   return {...summarizeGoldKnowledge(families,deferred),
    reviewDeferred:families.filter(f=>f.reviewDue&&deferred.has(f.family)).length,
    availableDifficulty:families.filter(f=>f.status==='difficulty'&&!deferred.has(f.family)).length,
    linkedQuestions:ids.size,answeredQuestions:[...ids].filter(id=>answered.has(id)).length};
 };
 const byTopic=new Map<number,GoldEligible[]>();
 for(const q of pool){const qs=byTopic.get(q.topicNumber)??[];qs.push(q);byTopic.set(q.topicNumber,qs);}
 const topics=[...new Map(catalog.map(t=>[t.topicNumber,t])).values()].sort((a,b)=>a.topicNumber-b.topicNumber)
   .map(t=>({...t,counts:summarize(byTopic.get(t.topicNumber)??[])}));
 let detail:GoldKnowledgeMap['detail'];
 if(selectedTopic!==undefined&&sections!==undefined){
   const qs=byTopic.get(selectedTopic)??[];
   const byAnchor=new Map<string,GoldEligible[]>();
   for(const q of qs){if(!q.manualAnchor)continue;const group=byAnchor.get(q.manualAnchor)??[];group.push(q);byAnchor.set(q.manualAnchor,group);}
   const mapped=new Set<string>();
   detail={topicNumber:selectedTopic,sections:sections.map(s=>{
     const rules=s.knowledge.map(k=>{
       mapped.add(k.anchor);
       return {...k,counts:summarize(byAnchor.get(k.anchor)??[])};
     });
     const anchors=new Set(s.knowledge.map(k=>k.anchor));
     return {epigraph:s.epigraph,title:s.title,counts:summarize(qs.filter(q=>q.manualAnchor&&anchors.has(q.manualAnchor))),rules};
   }),unmappedQuestions:0};
   detail.unmappedQuestions=qs.filter(q=>!q.manualAnchor||!mapped.has(q.manualAnchor)).length;
 }
 return {overall:summarize(pool),topics,...(detail?{detail}:{})};
}

export type GoldMapFilter='all'|'difficulty'|'review'|'unseen'|'initial'|'needsConfirmation'|'variedSpaced';
export function matchesGoldMapFilter(c:GoldMapCounts,filter:GoldMapFilter):boolean{
 return filter==='all'||(filter==='review'?c.reviewDue+c.reviewDeferred>0:c[filter]>0);
}
/** Descriptive priorities, never a promise to skip the existing guided route. */
export function goldMapReason(c:GoldMapCounts):string{
 if(!c.total)return 'Sin material GOLD disponible.';
 if(c.availableDifficulty)return 'Hay errores pendientes de corregir.';
 if(c.reviewDue)return 'Hay repasos programados pendientes.';
 if(c.answeredQuestions===0&&c.unseen<c.total)return 'Aún no hay respuestas evaluables en este ámbito; parte de la evidencia procede de reglas relacionadas.';
 if(c.unseen)return 'Quedan conocimientos sin respuestas evaluables.';
 if(c.needsConfirmation)return 'Falta comprobar la retención con evidencia variada y espaciada.';
 if(c.initial)return 'Faltan comprobaciones independientes.';
 if(c.reviewDeferred||c.deferred)return 'Hay comprobaciones aplazadas; se respetará su fecha.';
 return 'Las evidencias actuales son favorables; sigue el plan de repasos.';
}
