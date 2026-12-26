import { loadC1TopicQuestions } from '../../lib/c1TopicPractice';
import { manualPanel } from './ManualPracticeView';

export default manualPanel(loadC1TopicQuestions,uid=>import('../../lib/c1TrainingProgressApi').then(api=>api.loadC1ConceptActivity(uid)));
