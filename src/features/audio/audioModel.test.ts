import { describe, expect, it } from 'vitest';
import { audioTime,boundPosition,mergeAudioProgress,resumePosition } from './audioModel';
const p={episode_id:'a',position_seconds:120,completed:false,updated_at:'2026-12-02T10:00:00.000Z'};
describe('Kuantia Audio playback model',()=>{
  it('formats time including hours',()=>{expect(audioTime(1321)).toBe('22:01');expect(audioTime(3661)).toBe('1:01:01');expect(audioTime(NaN)).toBe('0:00');});
  it('clamps seeks and resumes without invalid values',()=>{expect(boundPosition(-15,120)).toBe(0);expect(boundPosition(150,120)).toBe(120);expect(resumePosition(p,1321)).toBe(120);expect(resumePosition({...p,completed:true},1321)).toBe(0);});
  it('prefers latest local or server progress',()=>{expect(mergeAudioProgress(p,{...p,position_seconds:30,updated_at:'2026-12-02T10:01:00.000Z'})?.position_seconds).toBe(30);expect(mergeAudioProgress(p,undefined)).toEqual(p);});
});
