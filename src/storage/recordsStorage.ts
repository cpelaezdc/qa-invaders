import type { IstqbChapter } from '../domain/types';

export const HIGH_SCORES_STORAGE_KEY = 'qa_invaders_top20_records_v1';
export const PLAYER_STATS_STORAGE_KEY = 'qa_invaders_player_stats_v1';
export const MAX_HIGH_SCORE_ENTRIES = 20;
export const MAX_PLAYER_NAME_LENGTH = 12;

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface HighScoreEntry {
  id: string;
  name: string;
  score: number;
  date: string;
}

export interface ChapterStat {
  attempted: number;
  correct: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  totalQuestionsCleared: number;
  totalShots: number;
  totalCorrectHits: number;
  bestScore: number;
  bestCombo: number;
  chapterStats: Record<IstqbChapter, ChapterStat>;
}

export interface GameRunSummary {
  score: number;
  questionsCleared: number;
  totalShots: number;
  correctHits: number;
  maxComboReached: number;
  chapterResults: Array<{ chapter: IstqbChapter; correct: boolean }>;
}

const ISTQB_CHAPTERS: readonly IstqbChapter[] = [1, 2, 3, 4, 5, 6];

/**
 * Creates an isolated in-memory StorageAdapter for deterministic unit tests and headless fallback.
 */
export function createMemoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
  };
}

const fallbackMemoryStorage = createMemoryStorage();

function resolveStorage(storage?: StorageAdapter): StorageAdapter {
  if (storage) {
    return storage;
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Fall back to in-memory storage if localStorage is blocked or unavailable.
  }

  return fallbackMemoryStorage;
}

/**
 * Formats a Date into zero-padded local calendar format DD-MM-YYYY.
 */
export function formatDateDDMMYYYY(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());
  return `${day}-${month}-${year}`;
}

function normalizePlayerName(rawName: string): string {
  const normalized = rawName.trim().toUpperCase().slice(0, MAX_PLAYER_NAME_LENGTH);
  return normalized.length > 0 ? normalized : 'PLAYER';
}

function isValidHighScoreEntry(value: unknown): value is HighScoreEntry {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.score === 'number' &&
    Number.isFinite(candidate.score) &&
    candidate.score >= 0 &&
    typeof candidate.date === 'string'
  );
}

/**
 * Returns true when score > 0 and either fewer than 20 entries exist or score beats the 20th entry.
 */
export function isHighScore(
  score: number,
  records: readonly HighScoreEntry[]
): boolean {
  if (!Number.isFinite(score) || score <= 0) {
    return false;
  }

  if (records.length < MAX_HIGH_SCORE_ENTRIES) {
    return true;
  }

  const sorted = [...records].sort((a, b) => b.score - a.score);
  const cutoffEntry = sorted[MAX_HIGH_SCORE_ENTRIES - 1];
  return score > cutoffEntry.score;
}

/**
 * Loads, validates, and returns the Top 20 high score records sorted descending by score.
 */
export function loadHighScores(storage?: StorageAdapter): HighScoreEntry[] {
  const adapter = resolveStorage(storage);
  const raw = adapter.getItem(HIGH_SCORES_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(isValidHighScoreEntry)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_HIGH_SCORE_ENTRIES);
  } catch {
    return [];
  }
}

/**
 * Adds a new high score entry, sorts descending, caps to Top 20, persists, and returns the updated list.
 */
export function addHighScore(
  input: { name: string; score: number },
  now: Date = new Date(),
  storage?: StorageAdapter
): HighScoreEntry[] {
  const adapter = resolveStorage(storage);
  const existing = loadHighScores(adapter);

  const newEntry: HighScoreEntry = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    name: normalizePlayerName(input.name),
    score: Math.max(0, Math.floor(input.score)),
    date: formatDateDDMMYYYY(now),
  };

  const updated = [...existing, newEntry]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_HIGH_SCORE_ENTRIES);

  adapter.setItem(HIGH_SCORES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export function createEmptyPlayerStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    totalQuestionsCleared: 0,
    totalShots: 0,
    totalCorrectHits: 0,
    bestScore: 0,
    bestCombo: 0,
    chapterStats: {
      1: { attempted: 0, correct: 0 },
      2: { attempted: 0, correct: 0 },
      3: { attempted: 0, correct: 0 },
      4: { attempted: 0, correct: 0 },
      5: { attempted: 0, correct: 0 },
      6: { attempted: 0, correct: 0 },
    },
  };
}

function readSafeNonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

/**
 * Loads and validates cumulative player study statistics from storage.
 */
export function loadPlayerStats(storage?: StorageAdapter): PlayerStats {
  const adapter = resolveStorage(storage);
  const raw = adapter.getItem(PLAYER_STATS_STORAGE_KEY);
  if (!raw) {
    return createEmptyPlayerStats();
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return createEmptyPlayerStats();
    }

    const data = parsed as Record<string, unknown>;
    const rawChapters =
      typeof data.chapterStats === 'object' && data.chapterStats !== null
        ? (data.chapterStats as Record<string, unknown>)
        : {};

    const chapterStats = createEmptyPlayerStats().chapterStats;
    for (const chapter of ISTQB_CHAPTERS) {
      const entry = rawChapters[String(chapter)];
      if (typeof entry === 'object' && entry !== null) {
        const chapterObj = entry as Record<string, unknown>;
        chapterStats[chapter] = {
          attempted: readSafeNonNegativeNumber(chapterObj.attempted),
          correct: readSafeNonNegativeNumber(chapterObj.correct),
        };
      }
    }

    return {
      gamesPlayed: readSafeNonNegativeNumber(data.gamesPlayed),
      totalQuestionsCleared: readSafeNonNegativeNumber(data.totalQuestionsCleared),
      totalShots: readSafeNonNegativeNumber(data.totalShots),
      totalCorrectHits: readSafeNonNegativeNumber(data.totalCorrectHits),
      bestScore: readSafeNonNegativeNumber(data.bestScore),
      bestCombo: readSafeNonNegativeNumber(data.bestCombo),
      chapterStats,
    };
  } catch {
    return createEmptyPlayerStats();
  }
}

/**
 * Accumulates a completed game run summary into persisted PlayerStats and returns the updated stats.
 */
export function recordGameStats(
  summary: GameRunSummary,
  storage?: StorageAdapter
): PlayerStats {
  const adapter = resolveStorage(storage);
  const previous = loadPlayerStats(adapter);

  const chapterStats: Record<IstqbChapter, ChapterStat> = {
    1: { ...previous.chapterStats[1] },
    2: { ...previous.chapterStats[2] },
    3: { ...previous.chapterStats[3] },
    4: { ...previous.chapterStats[4] },
    5: { ...previous.chapterStats[5] },
    6: { ...previous.chapterStats[6] },
  };

  for (const item of summary.chapterResults) {
    const stat = chapterStats[item.chapter];
    if (stat) {
      stat.attempted += 1;
      if (item.correct) {
        stat.correct += 1;
      }
    }
  }

  const updated: PlayerStats = {
    gamesPlayed: previous.gamesPlayed + 1,
    totalQuestionsCleared: previous.totalQuestionsCleared + summary.questionsCleared,
    totalShots: previous.totalShots + summary.totalShots,
    totalCorrectHits: previous.totalCorrectHits + summary.correctHits,
    bestScore: Math.max(previous.bestScore, summary.score),
    bestCombo: Math.max(previous.bestCombo, summary.maxComboReached),
    chapterStats,
  };

  adapter.setItem(PLAYER_STATS_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}
