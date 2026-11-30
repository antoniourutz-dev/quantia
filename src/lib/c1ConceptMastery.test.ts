import {describe,it,expect} from 'vitest';
import {summarizeC1Concept,recommendC1Concept,selectC1ConceptMission} from './c1ConceptMastery';
import type {ScoredActivity} from './c1CaseProgress';
const now=Date.parse('2026-11-30T12:00:00Z');
const q=['a','b','c','d'].map(id=>({id}));
const e=(questionId:string,sessionId:string,isCorrect:boolean,answeredAt:string):ScoredActivity=>({questionId,sessionId,isCorrect,answeredAt});
const events=[e('a','1',true,'2026-11-25T12:00:00Z'),e('a','2',true,'2026-11-27T12:00:00Z'),e('b','1',false,'2026-11-29T12:00:00Z'),e('c','1',true,'2026-11-30T11:00:00Z'),e('z','1',true,'2026-11-25T12:00:00Z')];
describe('C1 concept mastery',()=>{
 it('shares the challenge definition and keeps concept counts exact',()=>{
 const s=summarizeC1Concept([...q,q[0]],events,now);
 expect(s).toMatchObject({total:4,mastered:1,reinforce:1,waiting:1,due:0,fresh:1,ready:2,percent:25});
 expect(s.readyIds).toEqual(['b','d']);
 });
 it('does not include consolidated or waiting questions in a focused mission',()=>{
 expect(selectC1ConceptMission(q,events,0,now).map(x=>x.id)).toEqual(['b','d']);
 expect(selectC1ConceptMission([q[0],q[2]],events,10,now)).toEqual([]);
 });
 it('preserves non-evaluable empty concepts and prioritizes actionable gaps',()=>{
 const rows=[{id:'empty',mastery:summarizeC1Concept([],events,now)},{id:'mastered',mastery:summarizeC1Concept([q[0]],events,now)},{id:'weak',mastery:summarizeC1Concept([q[1]],events,now)},{id:'new',mastery:summarizeC1Concept([q[3]],events,now)}];
 expect(rows[0].mastery.percent).toBeNull();
 expect(recommendC1Concept(rows)?.id).toBe('weak');
 });
 it('reopens a consolidated concept after a new failure',()=>{
 const s=summarizeC1Concept([q[0]],[...events,e('a','3',false,'2026-11-30T10:00:00Z')],now);
 expect(s).toMatchObject({mastered:0,reinforce:1,ready:1,percent:0});
 });
});
