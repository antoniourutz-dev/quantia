import { describe, expect, it } from 'vitest';
import {
  extractTopicNumberFromLabel,
  resolveQuestionTopicLabelForStudyTopic,
} from './topicBridge';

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
