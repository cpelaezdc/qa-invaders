import {
  ENEMY_SPRITE_VARIANTS,
  LEVEL_BASE_TIME,
  LEVEL_SPEED_INCREMENT,
  LEVEL_TIME_DECREMENT,
  MIN_LEVEL_TIME,
} from '../domain/constants';
import type { GameState, IstqbQuestion } from '../domain/types';
import { selectNextQuestion, spawnQuestionWave } from './waveEngine';

/**
 * Computes the enemy speed multiplier for a given level.
 * Level 1 = 1.0x, Level 2 = 1.2x, Level 3 = 1.4x, etc.
 */
export function getLevelSpeedMultiplier(level: number): number {
  const normalizedLevel = Math.max(1, level);
  return 1 + (normalizedLevel - 1) * LEVEL_SPEED_INCREMENT;
}

/**
 * Computes the countdown timer duration (in seconds) for a given level,
 * decreasing by LEVEL_TIME_DECREMENT per level and clamped at MIN_LEVEL_TIME.
 */
export function getLevelDuration(level: number): number {
  const normalizedLevel = Math.max(1, level);
  return Math.max(
    MIN_LEVEL_TIME,
    LEVEL_BASE_TIME - (normalizedLevel - 1) * LEVEL_TIME_DECREMENT
  );
}

/**
 * Computes the cyclic enemy sprite variant index (0..ENEMY_SPRITE_VARIANTS - 1) for a level.
 */
export function getEnemySpriteVariant(level: number): number {
  const normalizedLevel = Math.max(1, level);
  return (normalizedLevel - 1) % ENEMY_SPRITE_VARIANTS;
}

/**
 * Selects the next unused ISTQB question, spawns a level-scaled enemy wave,
 * clears any active laser, and returns the updated GameState without mutating input state.
 */
export function startNextWave(
  state: GameState,
  bank: readonly IstqbQuestion[],
  rng: () => number = Math.random
): GameState {
  const { question, usedQuestionIds } = selectNextQuestion(
    bank,
    state.usedQuestionIds,
    rng
  );
  const speedMultiplier = getLevelSpeedMultiplier(state.level);
  const enemies = spawnQuestionWave(question, speedMultiplier, rng);

  return {
    ...state,
    currentQuestion: question,
    usedQuestionIds,
    enemies,
    laser: null,
    waveScore: 0,
  };
}
