import { loadC1TopicQuestions } from '../../lib/c1TopicPractice';
import { inlinePanel } from './InlinePracticeView';

export { manualPracticeBoundaries } from './InlinePracticeView';
export default inlinePanel(loadC1TopicQuestions);
