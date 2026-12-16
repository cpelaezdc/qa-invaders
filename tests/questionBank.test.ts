import { describe, expect, it } from 'vitest';
import questionBankRaw from '../src/data/istqb-k1-questions.json';
import type { IstqbChapter, IstqbQuestion } from '../src/domain/types';

const VALID_CHAPTERS: readonly IstqbChapter[] = [1, 2, 3, 4, 5, 6];

describe('ISTQB CTFL v4.0 K1 Question Bank (SPEC_02 — AC-08)', () => {
  const questions = questionBankRaw as IstqbQuestion[];

  it('contains at least 24 valid K1 questions', () => {
    expect(Array.isArray(questions)).toBe(true);
    expect(questions.length).toBeGreaterThanOrEqual(24);
  });

  it('covers all 6 ISTQB CTFL v4.0 syllabus chapters (1 through 6)', () => {
    const representedChapters = new Set(questions.map((q) => q.chapter));
    for (const chapter of VALID_CHAPTERS) {
      expect(representedChapters.has(chapter)).toBe(true);
    }
  });

  it('has unique non-empty ids, K1 cognitive level, non-empty prompts, valid correctTerms, and at least 3 explained distractors per question', () => {
    const seenIds = new Set<string>();

    for (const question of questions) {
      expect(typeof question.id).toBe('string');
      expect(question.id.trim().length).toBeGreaterThan(0);
      expect(seenIds.has(question.id)).toBe(false);
      seenIds.add(question.id);

      expect(VALID_CHAPTERS).toContain(question.chapter);
      expect(question.kLevel).toBe('K1');

      expect(typeof question.prompt).toBe('string');
      expect(question.prompt.trim().length).toBeGreaterThan(0);

      expect(Array.isArray(question.correctTerms)).toBe(true);
      expect(question.correctTerms.length).toBeGreaterThanOrEqual(1);
      expect(question.correctTerms.length).toBeLessThanOrEqual(2);

      const normalizedTerms = new Set<string>();
      for (const term of question.correctTerms) {
        expect(typeof term).toBe('string');
        expect(term.trim().length).toBeGreaterThan(0);
        const key = term.trim().toLowerCase();
        expect(normalizedTerms.has(key)).toBe(false);
        normalizedTerms.add(key);
      }

      expect(Array.isArray(question.distractors)).toBe(true);
      expect(question.distractors.length).toBeGreaterThanOrEqual(3);

      for (const distractor of question.distractors) {
        expect(typeof distractor.term).toBe('string');
        expect(distractor.term.trim().length).toBeGreaterThan(0);
        expect(typeof distractor.explanation).toBe('string');
        expect(distractor.explanation.trim().length).toBeGreaterThan(0);

        const key = distractor.term.trim().toLowerCase();
        expect(normalizedTerms.has(key)).toBe(false);
        normalizedTerms.add(key);
      }
    }
  });
});
