import { describe,it,expect } from 'vitest';
import { computeDeadline, parseHolidays, procedureExample } from './atlasSimulationModel';
import { parseStudyAtlas } from './atlas';
import t30 from '../../../content/ope-eskema/T30_ESKEMA_v0.1.json';
import t32 from '../../../content/ope-eskema/T32_ESKEMA_v0.1.json';

describe('KU-ESQ-002 calendar',()=>{
 it('excludes the notification day and weekends',()=>expect(computeDeadline('2027-02-01',10,'business').end).toBe('2027-02-15'));
 it('excludes supplied holidays from both territories',()=>expect(computeDeadline('2027-02-01',10,'business',['2027-02-08']).end).toBe('2027-02-16'));
 it('rolls a natural-day deadline ending on Sunday',()=>expect(computeDeadline('2027-02-05',2,'calendar').end).toBe('2027-02-08'));
 it('uses the same ordinal day rather than counting business days',()=>expect(computeDeadline('2027-05-14',1,'months').end).toBe('2027-06-14'));
 it('clips a missing day in the target month',()=>expect(computeDeadline('2027-03-31',1,'months')).toMatchObject({nominal:'2027-04-30',end:'2027-04-30',clipped:true}));
 it('clips January to February and rolls to March',()=>expect(computeDeadline('2027-01-29',1,'months')).toMatchObject({nominal:'2027-02-28',end:'2027-03-01',clipped:true}));
 it('handles leap year',()=>expect(computeDeadline('2024-02-29',1,'years')).toMatchObject({nominal:'2025-02-28',clipped:true}));
 it('rejects invalid input',()=>{expect(()=>computeDeadline('2027-02-30',1,'months')).toThrow();expect(()=>computeDeadline('2027-02-01',0,'business')).toThrow();expect(()=>parseHolidays('foo')).toThrow()});
});
describe('KU-ESQ-002 procedure',()=>{
 it('separates pause from active duration',()=>expect(procedureExample(10,'pause',3)).toMatchObject({active:10,paused:3,total:13}));
 it('distinguishes exceptional maximum and ordinary step extension',()=>{expect(procedureExample(10,'maxExtension',10).total).toBe(20);expect(procedureExample(10,'stepExtension',5).total).toBe(15);expect(()=>procedureExample(10,'stepExtension',6)).toThrow()});
 it('distinguishes urgency from its exceptions',()=>{expect(procedureExample(10,'urgent',0).total).toBe(5);expect(procedureExample(10,'urgentException',0).total).toBe(10)});
});
describe('KU-ESQ-002 atlas payloads',()=>{
 for(const a of [t30,t32])it('accepts '+a.topic_code,()=>expect(parseStudyAtlas(a,{topicId:a.topic_id,topicCode:a.topic_code})).not.toBeNull());
 it('rejects unknown simulation names',()=>{const a=JSON.parse(JSON.stringify(t32));a.sheets[0].blocks[1].simulation='arbitrary';expect(parseStudyAtlas(a,{topicId:a.topic_id,topicCode:a.topic_code})).toBeNull()});
});
