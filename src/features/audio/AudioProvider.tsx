import type { ComponentProps } from 'react';
import { AudioEngine } from './AudioEngine';
import * as api from './audioApi';

export { AudioLibraryPage, AudioTopicButton, useAudioNavigation } from './AudioEngine';
export function AudioProvider(props:Omit<ComponentProps<typeof AudioEngine>,'api'>) {
  return <AudioEngine {...props} api={api}/>;
}
