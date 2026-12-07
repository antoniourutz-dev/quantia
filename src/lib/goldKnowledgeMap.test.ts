import {describe,it,expect} from 'vitest';
import {buildGoldKnowledgeMap,goldMapReason,matchesGoldMapFilter} from './goldKnowledgeMap';
import type {GoldEligible,GoldSectionChoice} from './goldCoachPlan';
import type {ScoredActivity} from './c1CaseProgress';

const now=Date.parse('2026-12-05T12:00:00Z'),day=86400000;
const q=(id:string,family:string,extra:Partial<GoldEligible>={}):GoldEligible=>({id,family,topicNumber:1,versionId:'v1',manualAnchor:'T01-E01-R001',historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false,...extra});
const a=(questionId:string,sessionId:string,days:number,isCorrect:boolean):ScoredActivity=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
const catalog=[{topicNumber:1,title:'Constitución'},{topicNumber:2,title:'Organización'}];
const sections:GoldSectionChoice[]=[{epigraph:'E01',title:'Derechos',knowledge:[{anchor:'T01-E01-R001',title:'Regla 1'},{anchor:'T01-E01-R002',title:'Regla 2'}]}];

describe('GL-TEMA-05 canonical knowledge map',()=>{
 it('partitions family evidence and counts due review independently; excludes reserved and invalid activity',()=>{
   const pool=[q('a','unseen'),q('b','wrong'),q('c','initial'),q('d','confirm'),q('e','confirm'),q('f','spaced',{operation:'reconocimiento'}),q('g','spaced',{operation:'aplicacion'}),q('h','reserved',{reserved:true}),q('i','assessment',{assessment:true})];
   const activity=[a('b','s1',4,false),a('c','s2',0,true),a('d','s3',3,true),a('e','s3',3,true),a('f','s4',7,true),a('g','s5',4,true),a('a','future',-1,true),a('h','s6',3,true),a('i','s6',3,true)];
   const map=buildGoldKnowledgeMap(pool,activity,now,new Set(['b']),catalog);
   expect(map.overall).toMatchObject({total:5,unseen:1,difficulty:1,initial:1,needsConfirmation:1,variedSpaced:1,reviewDue:2,reviewDeferred:1,availableDifficulty:0,linkedQuestions:7,answeredQuestions:6});
   expect(map.topics[1].counts.total).toBe(0);
   expect(matchesGoldMapFilter(map.overall,'review')).toBe(true);
   expect(goldMapReason(map.topics[1].counts)).toBe('Sin material GOLD disponible.');
 });
 it('does not count a shared family twice at parent level and retains local evidence counts',()=>{
   const pool=[q('a','shared',{operation:'reconocimiento'}),q('b','shared',{operation:'aplicacion',manualAnchor:'T01-E01-R002'}),q('c','other',{manualAnchor:'T01-E01-R002'}),q('d','outside',{topicNumber:2,manualAnchor:'T02-E01-R001',versionId:'v2'}),q('e','unmapped',{manualAnchor:'T01-E01-R009'})];
   const activity=[a('a','s1',5,true),a('d','s2',3,false)];
   const general=buildGoldKnowledgeMap(pool,activity,now,new Set(),catalog);
   const detail=buildGoldKnowledgeMap(pool,activity,now,new Set(),catalog,1,sections);
   expect(detail.overall).toEqual(general.overall);
   const s=detail.detail!.sections[0];
   expect(s.counts).toMatchObject({total:2,initial:1,unseen:1,linkedQuestions:3,answeredQuestions:1});
   expect(s.rules[0].counts).toMatchObject({total:1,initial:1,answeredQuestions:1});
   expect(s.rules[1].counts).toMatchObject({total:2,initial:1,unseen:1,answeredQuestions:0});
   expect(goldMapReason({...s.rules[1].counts,reviewDue:0})).toContain('reglas relacionadas');
   expect(detail.detail!.unmappedQuestions).toBe(1);expect(detail.topics[1].counts.difficulty).toBe(1);
 });
 it('never promotes repeated or redundant successes to independent spaced evidence and reopens errors',()=>{
   const pool=[q('a','one',{redundancyGroup:'same',operation:'reconocimiento'}),q('b','one',{redundancyGroup:'same',operation:'aplicacion'})];
   const activity=[a('a','s1',6,true),a('b','s2',3,true),a('a','s3',1,true)];
   expect(buildGoldKnowledgeMap(pool,activity,now,new Set(),catalog).overall).toMatchObject({initial:1,variedSpaced:0});
   expect(buildGoldKnowledgeMap(pool,[...activity,a('b','s4',0,false)],now,new Set(),catalog).overall).toMatchObject({difficulty:1,initial:0,variedSpaced:0});
 });
});
