import { describe, expect, it } from 'vitest';
import {
  extractTopicNumberFromLabel,
  resolveQuestionTopicLabelForStudyTopic,
  findPublishedManualTopicNumber,
} from './topicBridge';
import type { StudyTopicSummary } from './types';

describe('topicBridge', () => {
  it('extracts topic numbers from Spanish and Basque labels without false positives on laws', () => {
    expect(extractTopicNumberFromLabel('Tema 12 · Procedimiento administrativo')).toBe(12);
    expect(extractTopicNumberFromLabel('Temas 16 y 21 · Instalaciones')).toBe(16);
    expect(extractTopicNumberFromLabel('Gai 4 · Araubide juridikoa')).toBe(4);
    expect(extractTopicNumberFromLabel('7. Contratos del sector público')).toBe(7);
    expect(extractTopicNumberFromLabel('Ley 39/2015 del Procedimiento')).toBeNull();
    expect(extractTopicNumberFromLabel('Constitución Española')).toBeNull();
    expect(extractTopicNumberFromLabel('')).toBeNull();
  });

  it('matches a StudyTopicSummary to the best question bank topic label', () => {
    const available = [
      'Tema 1 · Constitución Española de 1978',
      'Tema 12 · Procedimiento Administrativo Común',
      'Seguridad y Salud en el Trabajo',
    ];

    expect(
      resolveQuestionTopicLabelForStudyTopic(
        { topicNumber: 12, title: 'El procedimiento administrativo común' },
        available,
      ),
    ).toBe('Tema 12 · Procedimiento Administrativo Común');

    expect(
      resolveQuestionTopicLabelForStudyTopic(
        { topicNumber: 99, title: 'Prevención, Seguridad y Salud en el Trabajo' },
        available,
      ),
    ).toBe('Seguridad y Salud en el Trabajo');
  });
});


describe('published manual links from results', () => {
  const topic = (number: number, status: 'published' | 'draft' = 'published', title = 'Procedimiento administrativo'): StudyTopicSummary => ({
    id: String(number), code: String(number), topicNumber: number, title, status,
    documents: [{id: 'manual-'+number, kind: 'manual', title: 'Manual', sortOrder: 1, current: {id:'version-'+number,version:'1',versionDate:null,status,wordCount:100,normativeNote:null,sourcesNote:null}}],
  });
  it('only links a unique published manual from a single topic number or exact title', () => {
    const topics = [topic(12), topic(21, 'draft'), topic(16, 'published', 'Contratos')];
    expect(findPublishedManualTopicNumber(topics, 'Tema 12 · Procedimiento administrativo')).toBe(12);
    expect(findPublishedManualTopicNumber(topics, 'Contratos')).toBe(16);
    expect(findPublishedManualTopicNumber(topics, 'Tema 21')).toBeNull();
    expect(findPublishedManualTopicNumber(topics, 'Temas 12 y 16')).toBeNull();
    expect(findPublishedManualTopicNumber(topics, 'Ley 39/2015')).toBeNull();
    expect(findPublishedManualTopicNumber([...topics, topic(12)], 'Tema 12')).toBeNull();
  });
});
