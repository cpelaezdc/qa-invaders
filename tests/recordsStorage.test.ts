import { describe, expect, it } from 'vitest';
import {
  HIGH_SCORES_STORAGE_KEY,
  MAX_HIGH_SCORE_ENTRIES,
  addHighScore,
  createMemoryStorage,
  formatDateDDMMYYYY,
  isHighScore,
  loadHighScores,
  loadPlayerStats,
  recordGameStats,
} from '../src/storage/recordsStorage';

describe('Persistent Records & Study Statistics Storage (SPEC_05)', () => {
  describe('AC-27: DD-MM-YYYY Date Formatting', () => {
    it('formats local calendar dates with zero-padded day, month, and four-digit year', () => {
      expect(formatDateDDMMYYYY(new Date(2026, 0, 5))).toBe('05-01-2026');
      expect(formatDateDDMMYYYY(new Date(2026, 8, 9))).toBe('09-09-2026');
      expect(formatDateDDMMYYYY(new Date(2026, 11, 15))).toBe('15-12-2026');
    });
  });

  describe('AC-28: Top 20 Persistence, Sorting & Cap', () => {
    it('persists entries across reads, normalizes names, sorts descending, caps at 20, and evicts the 21st lowest score', () => {
      const storage = createMemoryStorage();
      const fixedDate = new Date(2026, 11, 15);

      // Insert 20 scores: 100, 200, ..., 2000
      for (let i = 1; i <= MAX_HIGH_SCORE_ENTRIES; i += 1) {
        addHighScore({ name: `pilot-${i}`, score: i * 100 }, fixedDate, storage);
      }

      const initialTop20 = loadHighScores(storage);
      expect(initialTop20).toHaveLength(20);
      expect(initialTop20[0].score).toBe(2000);
      expect(initialTop20[0].name).toBe('PILOT-20');
      expect(initialTop20[0].date).toBe('15-12-2026');
      expect(initialTop20[19].score).toBe(100);

      // Insert a 21st higher score with blank name -> defaults to 'PLAYER', evicts 100
      const updated = addHighScore({ name: '   ', score: 1550 }, fixedDate, storage);
      expect(updated).toHaveLength(20);
      expect(updated.some((entry) => entry.name === 'PLAYER' && entry.score === 1550)).toBe(
        true
      );
      expect(updated[19].score).toBe(200);
      expect(updated.some((entry) => entry.score === 100)).toBe(false);

      // Verify descending sort invariant
      for (let i = 1; i < updated.length; i += 1) {
        expect(updated[i - 1].score).toBeGreaterThanOrEqual(updated[i].score);
      }

      // Name truncation at 12 chars
      const longNameResult = addHighScore(
        { name: '  abcdefghijklmnop  ', score: 9999 },
        fixedDate,
        storage
      );
      expect(longNameResult[0].name).toBe('ABCDEFGHIJKL');
      expect(longNameResult[0].score).toBe(9999);
    });

    it('returns an empty list safely when storage contains corrupted JSON', () => {
      const storage = createMemoryStorage();
      storage.setItem(HIGH_SCORES_STORAGE_KEY, '{not-valid-json');
      expect(loadHighScores(storage)).toEqual([]);
    });
  });

  describe('AC-29: High Score Qualification Check', () => {
    it('returns false for non-positive scores, true when fewer than 20 entries exist, and checks the 20th score when full', () => {
      expect(isHighScore(0, [])).toBe(false);
      expect(isHighScore(-100, [])).toBe(false);
      expect(isHighScore(100, [])).toBe(true);

      const storage = createMemoryStorage();
      for (let i = 1; i <= 20; i += 1) {
        addHighScore({ name: `P${i}`, score: i * 100 }, new Date(2026, 0, 1), storage);
      }
      const fullTable = loadHighScores(storage);
      expect(fullTable).toHaveLength(20);
      expect(fullTable[19].score).toBe(100);

      expect(isHighScore(100, fullTable)).toBe(false);
      expect(isHighScore(50, fullTable)).toBe(false);
      expect(isHighScore(101, fullTable)).toBe(true);
    });
  });

  describe('AC-30: Cumulative Study Statistics & Chapter Tracking', () => {
    it('accumulates run totals, bests, and per-chapter attempted/correct counts across multiple runs', () => {
      const storage = createMemoryStorage();

      const emptyStats = loadPlayerStats(storage);
      expect(emptyStats.gamesPlayed).toBe(0);
      expect(emptyStats.chapterStats[1]).toEqual({ attempted: 0, correct: 0 });
      expect(emptyStats.chapterStats[6]).toEqual({ attempted: 0, correct: 0 });

      recordGameStats(
        {
          score: 800,
          questionsCleared: 4,
          totalShots: 10,
          correctHits: 6,
          maxComboReached: 3,
          chapterResults: [
            { chapter: 1, correct: true },
            { chapter: 1, correct: false },
            { chapter: 4, correct: true },
          ],
        },
        storage
      );

      const afterRun2 = recordGameStats(
        {
          score: 1500,
          questionsCleared: 7,
          totalShots: 12,
          correctHits: 9,
          maxComboReached: 5,
          chapterResults: [
            { chapter: 1, correct: true },
            { chapter: 6, correct: true },
            { chapter: 6, correct: false },
          ],
        },
        storage
      );

      expect(afterRun2.gamesPlayed).toBe(2);
      expect(afterRun2.totalQuestionsCleared).toBe(11);
      expect(afterRun2.totalShots).toBe(22);
      expect(afterRun2.totalCorrectHits).toBe(15);
      expect(afterRun2.bestScore).toBe(1500);
      expect(afterRun2.bestCombo).toBe(5);
      expect(afterRun2.chapterStats[1]).toEqual({ attempted: 3, correct: 2 });
      expect(afterRun2.chapterStats[4]).toEqual({ attempted: 1, correct: 1 });
      expect(afterRun2.chapterStats[6]).toEqual({ attempted: 2, correct: 1 });

      // Persists across fresh load
      const reloaded = loadPlayerStats(storage);
      expect(reloaded).toEqual(afterRun2);
    });
  });
});
