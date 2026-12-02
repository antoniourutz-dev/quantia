export type Episode = {
  id: string;
  title: string;
  object_path: string;
  duration_seconds: number;
  version: number;
  episode_number: number;
  topicId: string;
  topicNumber: number;
  topicTitle: string;
};

export type AudioProgress = {
  episode_id: string;
  position_seconds: number;
  completed: boolean;
  updated_at: string;
};

export const audioTime = (seconds: number) => {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const h = Math.floor(value / 3600);
  const m = Math.floor(value / 60) % 60;
  const s = String(value % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s;
};

export const boundPosition = (position: number, duration: number) =>
  Number.isFinite(position) && Number.isFinite(duration) ? Math.max(0, Math.min(position, Math.max(0, duration))) : 0;

export const mergeAudioProgress = (a: AudioProgress | undefined, b: AudioProgress | undefined) => {
  if (!a) return b;
  if (!b) return a;
  return a.updated_at >= b.updated_at ? a : b;
};

export const resumePosition = (p: AudioProgress | undefined, duration: number) =>
  !p || p.completed || p.position_seconds >= duration - 1 ? 0 : boundPosition(p.position_seconds, duration);
