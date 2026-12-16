import {
  ARENA_WIDTH,
  BASE_ENEMY_SPEED_X,
  ENEMY_HEIGHT,
  ENEMY_WIDTH,
} from '../domain/constants';
import type { EnemyShip, IstqbQuestion } from '../domain/types';

export interface QuestionSelectionResult {
  question: IstqbQuestion;
  usedQuestionIds: string[];
}

const WAVE_SPAWN_MARGIN_X = 40;
const WAVE_SPAWN_MIN_Y = 80;
const WAVE_SPAWN_MAX_Y = 240;
const MAX_WAVE_DISTRACTORS = 4;

function clampUnit(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1 - Number.EPSILON;
  return value;
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(clampUnit(rng()) * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Selects a random non-sequential question whose ID is not yet in usedQuestionIds.
 * Once the entire bank has been exhausted, resets the pool and selects from the full bank.
 */
export function selectNextQuestion(
  bank: readonly IstqbQuestion[],
  usedQuestionIds: readonly string[],
  rng: () => number = Math.random
): QuestionSelectionResult {
  if (bank.length === 0) {
    throw new Error('Question bank must contain at least one question.');
  }

  const usedSet = new Set(usedQuestionIds);
  const unusedQuestions = bank.filter((question) => !usedSet.has(question.id));
  const poolReset = unusedQuestions.length === 0;
  const pool = poolReset ? bank : unusedQuestions;

  const selectedIndex = Math.floor(clampUnit(rng()) * pool.length);
  const question = pool[selectedIndex];

  return {
    question,
    usedQuestionIds: poolReset ? [question.id] : [...usedQuestionIds, question.id],
  };
}

interface ShipBlueprint {
  term: string;
  isCorrect: boolean;
  explanation?: string;
}

/**
 * Spawns a wave of non-overlapping enemy ships for the given ISTQB question,
 * including all correctTerms and up to 4 distractors with non-zero patrol velocities.
 */
export function spawnQuestionWave(
  question: IstqbQuestion,
  speedMultiplier = 1,
  rng: () => number = Math.random
): EnemyShip[] {
  const selectedDistractors = shuffleArray(question.distractors, rng).slice(
    0,
    MAX_WAVE_DISTRACTORS
  );

  const blueprints: ShipBlueprint[] = [
    ...question.correctTerms.map((term) => ({
      term,
      isCorrect: true,
    })),
    ...selectedDistractors.map((distractor) => ({
      term: distractor.term,
      isCorrect: false,
      explanation: distractor.explanation,
    })),
  ];

  const shuffledBlueprints = shuffleArray(blueprints, rng);
  const minX = WAVE_SPAWN_MARGIN_X;
  const maxX = ARENA_WIDTH - WAVE_SPAWN_MARGIN_X - ENEMY_WIDTH;
  const count = shuffledBlueprints.length;
  const stepX = count > 1 ? (maxX - minX) / (count - 1) : 0;

  return shuffledBlueprints.map((blueprint, index) => {
    const x =
      count === 1
        ? Math.round((minX + maxX) / 2)
        : Math.round(minX + index * stepX);
    const y = Math.round(
      WAVE_SPAWN_MIN_Y + clampUnit(rng()) * (WAVE_SPAWN_MAX_Y - WAVE_SPAWN_MIN_Y)
    );
    const directionSign = rng() < 0.5 ? -1 : 1;
    const vx = directionSign * BASE_ENEMY_SPEED_X * speedMultiplier;

    const ship: EnemyShip = {
      id: `${question.id}-ship-${index}`,
      term: blueprint.term,
      isCorrect: blueprint.isCorrect,
      x,
      y,
      width: ENEMY_WIDTH,
      height: ENEMY_HEIGHT,
      vx,
      vy: 0,
      active: true,
    };

    if (blueprint.explanation !== undefined) {
      ship.explanation = blueprint.explanation;
    }

    return ship;
  });
}
