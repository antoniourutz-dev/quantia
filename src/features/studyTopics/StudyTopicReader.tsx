import { isC1TopicCurriculum } from '../../lib/c1TopicPractice';
import ReaderCore, { type ReaderProps } from './ReaderCore';
import InlineManualPractice from './InlineManualPractice';
import ManualPracticePanel from './ManualPracticePanel';
import * as api from './studyTopicsApi';

export type { ReaderLocation } from './ReaderCore';
type Props=Omit<ReaderProps,'api'|'compact'|'ManualPracticePanel'|'InlineManualPractice'>;

export default function StudyTopicReader(props:Props){
  return <ReaderCore {...props} api={api} compact={isC1TopicCurriculum(props.curriculum??'')}
    ManualPracticePanel={ManualPracticePanel} InlineManualPractice={InlineManualPractice}/>;
}
