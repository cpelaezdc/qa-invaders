import { describe, expect, it } from 'vitest';
import {
  ARENA_WIDTH,
  BASE_ENEMY_SPEED_X,
  BASE_HIT_POINTS,
  ENEMY_HEIGHT,
  ENEMY_PATROL_MAX_Y,
  ENEMY_PATROL_MIN_Y,
  ENEMY_WIDTH,
  FEEDBACK_DURATION,
  INITIAL_COMBO,
  LASER_VERTICAL_HEIGHT,
  LASER_VERTICAL_WIDTH,
  MAX_COMBO,
} from '../src/domain/constants';
import type {
  EnemyShip,
  GameState,
  InputState,
  IstqbQuestion,
} from '../src/domain/types';
import { checkAABBCollision } from '../src/engine/collision';
import { createInitialState, updateEngine } from '../src/engine/coreEngine';
import { selectNextQuestion, spawnQuestionWave } from '../src/engine/waveEngine';

const IDLE_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
};

function createSampleQuestion(overrides: Partial<IstqbQuestion> = {}): IstqbQuestion {
  return {
    id: 'ch1-q1',
    chapter: 1,
    kLevel: 'K1',
    prompt: 'Which activity finds, analyzes, and fixes the cause of a failure?',
    correctTerms: ['Debugging'],
    distractors: [
      { term: 'Testing', explanation: 'Testing finds failures and defects, not fixes.' },
      { term: 'Validation', explanation: 'Validation checks if the system meets user needs.' },
      { term: 'Verification', explanation: 'Verification checks conformance to specifications.' },
      { term: 'Auditing', explanation: 'Auditing evaluates compliance with standards.' },
    ],
    ...overrides,
  };
}

function createEnemy(overrides: Partial<EnemyShip> = {}): EnemyShip {
  return {
    id: 'enemy-1',
    term: 'Verification',
    isCorrect: true,
    x: 200,
    y: 200,
    width: ENEMY_WIDTH,
    height: ENEMY_HEIGHT,
    vx: 0,
    vy: 0,
    active: true,
    ...overrides,
  };
}

function createDeterministicRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

describe('ISTQB Wave System & Engine Extensions (SPEC_02)', () => {
  describe('AC-09: Non-Sequential Randomized Selection', () => {
    const miniBank: IstqbQuestion[] = [
      createSampleQuestion({ id: 'q-1' }),
      createSampleQuestion({ id: 'q-2' }),
      createSampleQuestion({ id: 'q-3' }),
      createSampleQuestion({ id: 'q-4' }),
    ];

    it('never repeats a question id already in usedQuestionIds until the entire bank is exhausted', () => {
      const rng = createDeterministicRng([0.75, 0.25, 0.5, 0.0]);
      let usedIds: string[] = [];
      const drawnIds: string[] = [];

      for (let i = 0; i < miniBank.length; i += 1) {
        const result = selectNextQuestion(miniBank, usedIds, rng);
        expect(usedIds).not.toContain(result.question.id);
        drawnIds.push(result.question.id);
        usedIds = result.usedQuestionIds;
      }

      expect(new Set(drawnIds).size).toBe(miniBank.length);
      expect(usedIds).toHaveLength(miniBank.length);
    });

    it('recycles the pool cleanly once all questions in the bank have been used', () => {
      const allUsedIds = miniBank.map((q) => q.id);
      const rng = createDeterministicRng([0.6]);

      const result = selectNextQuestion(miniBank, allUsedIds, rng);

      expect(miniBank.map((q) => q.id)).toContain(result.question.id);
      expect(result.usedQuestionIds).toEqual([result.question.id]);
    });
  });

  describe('AC-10: Wave Generation', () => {
    it('spawns non-overlapping enemy ships inside arena bounds with all correctTerms, up to 4 distractors, and scaled non-zero patrol velocities', () => {
      const multiTargetQuestion = createSampleQuestion({
        id: 'ch4-multi',
        chapter: 4,
        correctTerms: ['Equivalence Partitioning', 'Boundary Value Analysis'],
        distractors: [
          { term: 'Statement Testing', explanation: 'White-box technique.' },
          { term: 'Branch Testing', explanation: 'White-box technique.' },
          { term: 'Error Guessing', explanation: 'Experience-based technique.' },
          { term: 'Exploratory Testing', explanation: 'Experience-based technique.' },
          { term: 'Checklist-Based Testing', explanation: 'Experience-based technique.' },
        ],
      });

      const speedMultiplier = 1.5;
      const rng = createDeterministicRng([0.15, 0.85, 0.45, 0.65, 0.25, 0.75]);
      const wave = spawnQuestionWave(multiTargetQuestion, speedMultiplier, rng);

      const correctShips = wave.filter((ship) => ship.isCorrect);
      const distractorShips = wave.filter((ship) => !ship.isCorrect);

      expect(correctShips).toHaveLength(2);
      expect(correctShips.map((s) => s.term).sort()).toEqual(
        [...multiTargetQuestion.correctTerms].sort()
      );
      expect(distractorShips.length).toBeGreaterThanOrEqual(3);
      expect(distractorShips.length).toBeLessThanOrEqual(4);

      const seenIds = new Set<string>();
      for (const ship of wave) {
        expect(ship.active).toBe(true);
        expect(ship.width).toBe(ENEMY_WIDTH);
        expect(ship.height).toBe(ENEMY_HEIGHT);
        expect(seenIds.has(ship.id)).toBe(false);
        seenIds.add(ship.id);

        expect(ship.x).toBeGreaterThanOrEqual(40);
        expect(ship.x).toBeLessThanOrEqual(ARENA_WIDTH - 40 - ENEMY_WIDTH);
        expect(ship.y).toBeGreaterThanOrEqual(80);
        expect(ship.y).toBeLessThanOrEqual(240);

        expect(Math.abs(ship.vx)).toBeCloseTo(BASE_ENEMY_SPEED_X * speedMultiplier);

        if (!ship.isCorrect) {
          expect(ship.explanation).toBeTruthy();
        }
      }

      // Verify pairwise non-overlapping bounds
      for (let i = 0; i < wave.length; i += 1) {
        for (let j = i + 1; j < wave.length; j += 1) {
          expect(checkAABBCollision(wave[i], wave[j])).toBe(false);
        }
      }
    });
  });

  describe('AC-11: Enemy Patrol Boundary Reflection', () => {
    it('reflects enemies cleanly off left and right arena edges without escaping', () => {
      const initial = createInitialState();
      const leftBoundEnemy = createEnemy({
        id: 'left-bounce',
        x: 5,
        y: 150,
        vx: -100,
        vy: 0,
      });
      const rightBoundEnemy = createEnemy({
        id: 'right-bounce',
        x: ARENA_WIDTH - ENEMY_WIDTH - 5,
        y: 150,
        vx: 100,
        vy: 0,
      });

      const result = updateEngine(
        { ...initial, enemies: [leftBoundEnemy, rightBoundEnemy] },
        IDLE_INPUT,
        0.2
      );

      expect(result.state.enemies[0].x).toBe(0);
      expect(result.state.enemies[0].vx).toBe(100);

      expect(result.state.enemies[1].x).toBe(ARENA_WIDTH - ENEMY_WIDTH);
      expect(result.state.enemies[1].vx).toBe(-100);
    });

    it('reflects enemies cleanly off vertical patrol limits ENEMY_PATROL_MIN_Y and ENEMY_PATROL_MAX_Y', () => {
      const initial = createInitialState();
      const topBoundEnemy = createEnemy({
        id: 'top-bounce',
        x: 200,
        y: ENEMY_PATROL_MIN_Y + 5,
        vx: 0,
        vy: -100,
      });
      const bottomBoundEnemy = createEnemy({
        id: 'bottom-bounce',
        x: 400,
        y: ENEMY_PATROL_MAX_Y - ENEMY_HEIGHT - 5,
        vx: 0,
        vy: 100,
      });

      const result = updateEngine(
        { ...initial, enemies: [topBoundEnemy, bottomBoundEnemy] },
        IDLE_INPUT,
        0.2
      );

      expect(result.state.enemies[0].y).toBe(ENEMY_PATROL_MIN_Y);
      expect(result.state.enemies[0].vy).toBe(100);

      expect(result.state.enemies[1].y).toBe(ENEMY_PATROL_MAX_Y - ENEMY_HEIGHT);
      expect(result.state.enemies[1].vy).toBe(-100);
    });
  });

  describe('AC-12: Combo & Score Progression', () => {
    it('multiplies points by combo (100, 200, 300, 400, 500), caps combo at 5, and tracks shots and correct hits', () => {
      let state = createInitialState();
      expect(state.score).toBe(0);
      expect(state.combo).toBe(INITIAL_COMBO);
      expect(state.totalShots).toBe(0);
      expect(state.correctHits).toBe(0);

      // Firing a laser increments totalShots
      const fired = updateEngine(state, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(fired.state.totalShots).toBe(1);

      const expectedDeltas = [100, 200, 300, 400, 500, 500];
      let expectedScore = 0;

      for (let i = 0; i < expectedDeltas.length; i += 1) {
        const enemy = createEnemy({
          id: `correct-${i}`,
          isCorrect: true,
          x: 382,
          y: 300,
        });
        const readyState: GameState = {
          ...state,
          enemies: [enemy],
          laser: {
            x: 392,
            y: 340,
            width: LASER_VERTICAL_WIDTH,
            height: LASER_VERTICAL_HEIGHT,
            direction: 'UP',
            active: true,
          },
        };

        const result = updateEngine(readyState, IDLE_INPUT, 0.05);
        expectedScore += expectedDeltas[i];

        expect(result.state.score).toBe(expectedScore);
        expect(result.state.correctHits).toBe(i + 1);
        expect(result.state.combo).toBe(Math.min(MAX_COMBO, i + 2));

        state = result.state;
      }

      expect(state.combo).toBe(MAX_COMBO);
      expect(BASE_HIT_POINTS).toBe(100);
    });

    it('resets combo to 1 on HIT_INCORRECT and on PLAYER_COLLISION', () => {
      const initial = createInitialState();

      // Test reset on HIT_INCORRECT
      const incorrectHitState: GameState = {
        ...initial,
        combo: 4,
        enemies: [
          createEnemy({
            id: 'wrong-combo',
            term: 'Exhaustive Testing',
            isCorrect: false,
            explanation: 'Testing everything is impossible.',
            x: 382,
            y: 300,
          }),
        ],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterIncorrect = updateEngine(incorrectHitState, IDLE_INPUT, 0.05);
      expect(afterIncorrect.state.combo).toBe(INITIAL_COMBO);

      // Test reset on PLAYER_COLLISION
      const collisionState: GameState = {
        ...initial,
        combo: 5,
        enemies: [
          createEnemy({
            id: 'ram-combo',
            isCorrect: false,
            x: initial.player.x,
            y: initial.player.y,
          }),
        ],
      };

      const afterCollision = updateEngine(collisionState, IDLE_INPUT, 0.016);
      expect(afterCollision.state.combo).toBe(INITIAL_COMBO);
    });
  });

  describe('AC-13: Wave Completion', () => {
    it('deactivates remaining distractors, increments questionsAnswered, and emits WAVE_CLEARED with total wave score once the last correct enemy is destroyed', () => {
      const question = createSampleQuestion({
        id: 'ch2-wave-test',
        correctTerms: ['Confirmation Testing', 'Regression Testing'],
      });

      const initial = createInitialState();
      const waveState: GameState = {
        ...initial,
        currentQuestion: question,
        enemies: [
          createEnemy({
            id: 'correct-1',
            term: 'Confirmation Testing',
            isCorrect: true,
            x: 382,
            y: 300,
          }),
          createEnemy({
            id: 'correct-2',
            term: 'Regression Testing',
            isCorrect: true,
            x: 150,
            y: 200,
          }),
          createEnemy({
            id: 'distractor-1',
            term: 'Static Analysis',
            isCorrect: false,
            x: 550,
            y: 200,
          }),
        ],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      // Destroy first of two correct enemies: wave should NOT clear yet
      const afterFirstHit = updateEngine(waveState, IDLE_INPUT, 0.05);
      expect(afterFirstHit.state.score).toBe(100);
      expect(afterFirstHit.state.combo).toBe(2);
      expect(afterFirstHit.state.questionsAnswered).toBe(0);
      expect(afterFirstHit.state.enemies[2].active).toBe(true);
      expect(afterFirstHit.events.some((e) => e.type === 'WAVE_CLEARED')).toBe(false);

      // Destroy second (last) correct enemy: wave clears with total wave score (100 + 200 = 300)
      const secondShotState: GameState = {
        ...afterFirstHit.state,
        laser: {
          x: 160,
          y: 240,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterSecondHit = updateEngine(secondShotState, IDLE_INPUT, 0.05);
      expect(afterSecondHit.state.score).toBe(300);
      expect(afterSecondHit.state.questionsAnswered).toBe(1);
      expect(afterSecondHit.state.enemies[2].active).toBe(false);
      expect(afterSecondHit.events).toContainEqual({
        type: 'WAVE_CLEARED',
        questionId: 'ch2-wave-test',
        scoreAwarded: 300,
      });
    });
  });

  describe('AC-14: Tactical Feedback Timer', () => {
    it('sets feedbackMessage and feedbackTimer on HIT_INCORRECT, emits FEEDBACK_TRIGGERED, and clears after 2.0s', () => {
      const initial = createInitialState();
      const distractor = createEnemy({
        id: 'wrong-feedback',
        term: 'Debugging',
        isCorrect: false,
        explanation: 'Debugging fixes defects; testing finds failures.',
        x: 382,
        y: 300,
      });

      const stateWithLaser: GameState = {
        ...initial,
        enemies: [distractor],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const expectedMessage =
        'WRONG: Debugging — Debugging fixes defects; testing finds failures.';

      const hitResult = updateEngine(stateWithLaser, IDLE_INPUT, 0.05);
      expect(hitResult.state.feedbackMessage).toBe(expectedMessage);
      expect(hitResult.state.feedbackTimer).toBe(FEEDBACK_DURATION);
      expect(hitResult.events).toContainEqual({
        type: 'FEEDBACK_TRIGGERED',
        message: expectedMessage,
      });

      // After 1.0s, feedback is still visible
      const halfway = updateEngine(hitResult.state, IDLE_INPUT, 1.0);
      expect(halfway.state.feedbackTimer).toBeCloseTo(1.0);
      expect(halfway.state.feedbackMessage).toBe(expectedMessage);

      // After another 1.0s (2.0s total), feedback clears to null
      const expired = updateEngine(halfway.state, IDLE_INPUT, 1.0);
      expect(expired.state.feedbackTimer).toBe(0);
      expect(expired.state.feedbackMessage).toBeNull();
    });

    it('formats feedbackMessage without explanation when explanation is omitted', () => {
      const initial = createInitialState();
      const distractor = createEnemy({
        id: 'wrong-no-explanation',
        term: 'Audit',
        isCorrect: false,
        x: 382,
        y: 300,
      });

      const stateWithLaser: GameState = {
        ...initial,
        enemies: [distractor],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const hitResult = updateEngine(stateWithLaser, IDLE_INPUT, 0.05);
      expect(hitResult.state.feedbackMessage).toBe('WRONG: Audit');
      expect(hitResult.events).toContainEqual({
        type: 'FEEDBACK_TRIGGERED',
        message: 'WRONG: Audit',
      });
    });
  });
});
