import { describe, expect, it } from 'vitest';
import {
  ARENA_WIDTH,
  BASE_ENEMY_SPEED_X,
  BONUS_SHIP_HEIGHT,
  BONUS_SHIP_POINTS,
  BONUS_SHIP_SPEED,
  BONUS_SHIP_WIDTH,
  BONUS_SHIP_Y,
  BONUS_SPAWN_INTERVAL,
  COMBO_TIME_BONUS,
  ENEMY_HEIGHT,
  ENEMY_WIDTH,
  INITIAL_LEVEL,
  LASER_VERTICAL_HEIGHT,
  LASER_VERTICAL_WIDTH,
  LEVEL_BASE_TIME,
  MAX_LEVEL_TIME,
  MAX_LIVES,
  MIN_LEVEL_TIME,
  QUESTIONS_PER_LEVEL,
  SECONDS_PER_100_POINTS,
} from '../src/domain/constants';
import type {
  BonusShip,
  EnemyShip,
  GameState,
  InputState,
  IstqbQuestion,
} from '../src/domain/types';
import { createInitialState, updateEngine } from '../src/engine/coreEngine';
import {
  getEnemySpriteVariant,
  getLevelDuration,
  getLevelSpeedMultiplier,
  startNextWave,
} from '../src/engine/levelEngine';

const IDLE_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
};

function createSampleQuestion(id = 'ch1-q1'): IstqbQuestion {
  return {
    id,
    chapter: 1,
    kLevel: 'K1',
    prompt: 'Which activity finds, analyzes, and fixes the cause of a failure?',
    correctTerms: ['Debugging'],
    distractors: [
      { term: 'Testing', explanation: 'Testing finds failures rather than fixing code.' },
      { term: 'Validation', explanation: 'Validation checks fitness for user needs.' },
      { term: 'Verification', explanation: 'Verification checks conformance to specs.' },
      { term: 'Auditing', explanation: 'Auditing checks compliance with standards.' },
    ],
  };
}

function createEnemy(overrides: Partial<EnemyShip> = {}): EnemyShip {
  return {
    id: 'enemy-1',
    term: 'Debugging',
    isCorrect: true,
    x: 382,
    y: 300,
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

describe('Level Progression, Countdown Timer & Bonus 1-UP Ship (SPEC_03)', () => {
  describe('AC-15: Level Scaling & Sprite Variant Rotation', () => {
    it('computes progressive speed multipliers across levels', () => {
      expect(getLevelSpeedMultiplier(1)).toBeCloseTo(1.0);
      expect(getLevelSpeedMultiplier(2)).toBeCloseTo(1.2);
      expect(getLevelSpeedMultiplier(3)).toBeCloseTo(1.4);
      expect(getLevelSpeedMultiplier(5)).toBeCloseTo(1.8);
      // Clamps levels below 1 to level 1
      expect(getLevelSpeedMultiplier(0)).toBeCloseTo(1.0);
    });

    it('computes decreasing level durations clamped at MIN_LEVEL_TIME (50s)', () => {
      expect(getLevelDuration(1)).toBe(LEVEL_BASE_TIME);
      expect(getLevelDuration(1)).toBe(90);
      expect(getLevelDuration(2)).toBe(88);
      expect(getLevelDuration(3)).toBe(86);
      expect(getLevelDuration(21)).toBe(MIN_LEVEL_TIME);
      expect(getLevelDuration(30)).toBe(MIN_LEVEL_TIME);
    });

    it('cycles enemy sprite variants 0..3 across levels', () => {
      expect(getEnemySpriteVariant(1)).toBe(0);
      expect(getEnemySpriteVariant(2)).toBe(1);
      expect(getEnemySpriteVariant(3)).toBe(2);
      expect(getEnemySpriteVariant(4)).toBe(3);
      expect(getEnemySpriteVariant(5)).toBe(0);
      expect(getEnemySpriteVariant(6)).toBe(1);
    });
  });

  describe('AC-16: Countdown Timer Expiration', () => {
    it('decrements levelTimer each tick and transitions to GAME_OVER when reaching 0', () => {
      const initial = createInitialState();
      expect(initial.level).toBe(INITIAL_LEVEL);
      expect(initial.levelTimer).toBe(LEVEL_BASE_TIME);

      const afterTick = updateEngine(initial, IDLE_INPUT, 5.0);
      expect(afterTick.state.status).toBe('PLAYING');
      expect(afterTick.state.levelTimer).toBeCloseTo(LEVEL_BASE_TIME - 5.0);
      expect(afterTick.events).not.toContainEqual({ type: 'GAME_OVER' });

      const nearlyExpired: GameState = {
        ...afterTick.state,
        levelTimer: 1.5,
      };
      const expired = updateEngine(nearlyExpired, IDLE_INPUT, 2.0);
      expect(expired.state.levelTimer).toBe(0);
      expect(expired.state.status).toBe('GAME_OVER');
      expect(expired.events).toContainEqual({ type: 'GAME_OVER' });
    });
  });

  describe('AC-17: 5-Question Level Advancement', () => {
    it('advances from level 1 to level 2 after clearing 5 waves, resets levelQuestionsCompleted, updates spriteVariant, resets timer to 88s, and emits LEVEL_UP', () => {
      let state = createInitialState();

      for (let i = 1; i <= QUESTIONS_PER_LEVEL; i += 1) {
        const question = createSampleQuestion(`q-${i}`);
        const waveState: GameState = {
          ...state,
          currentQuestion: question,
          enemies: [
            createEnemy({ id: `correct-${i}`, isCorrect: true, x: 382, y: 300 }),
            createEnemy({ id: `wrong-${i}`, isCorrect: false, x: 100, y: 150 }),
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

        const result = updateEngine(waveState, IDLE_INPUT, 0.05);
        state = result.state;

        if (i < QUESTIONS_PER_LEVEL) {
          expect(state.level).toBe(1);
          expect(state.levelQuestionsCompleted).toBe(i);
          expect(result.events.some((e) => e.type === 'LEVEL_UP')).toBe(false);
        } else {
          expect(state.level).toBe(2);
          expect(state.levelQuestionsCompleted).toBe(0);
          expect(state.enemySpriteVariant).toBe(1);
          expect(state.levelTimer).toBe(88);
          expect(result.events).toContainEqual({
            type: 'LEVEL_UP',
            newLevel: 2,
            spriteVariant: 1,
          });
        }
      }
    });
  });

  describe('AC-18: Combo Streak Time Bonus', () => {
    it('adds +2 seconds to levelTimer on WAVE_CLEARED when combo > 1 (in addition to points-to-time bonus) and clamps at MAX_LEVEL_TIME (120s)', () => {
      const initial = createInitialState();
      const question = createSampleQuestion('combo-bonus-q');

      // With combo = 3 (> 1), clearing wave awards 300 pts (+3.0s) + combo streak (+2.0s)
      const streakState: GameState = {
        ...initial,
        combo: 3,
        levelTimer: 50,
        currentQuestion: question,
        enemies: [createEnemy({ id: 'c1', isCorrect: true, x: 382, y: 300 })],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterStreakClear = updateEngine(streakState, IDLE_INPUT, 0.05);
      expect(afterStreakClear.state.levelTimer).toBeCloseTo(
        50 - 0.05 + 3 * SECONDS_PER_100_POINTS + COMBO_TIME_BONUS
      );

      // Near cap: must never exceed MAX_LEVEL_TIME (120s)
      const nearCapState: GameState = {
        ...initial,
        combo: 4,
        levelTimer: 119.5,
        currentQuestion: question,
        enemies: [createEnemy({ id: 'c2', isCorrect: true, x: 382, y: 300 })],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterCapClear = updateEngine(nearCapState, IDLE_INPUT, 0.05);
      expect(afterCapClear.state.levelTimer).toBe(MAX_LEVEL_TIME);

      // With combo = 1 (no streak), clearing wave adds only the +1.0s point bonus, not the +2s streak bonus
      const noStreakState: GameState = {
        ...initial,
        combo: 1,
        levelTimer: 50,
        currentQuestion: question,
        enemies: [createEnemy({ id: 'c3', isCorrect: true, x: 382, y: 300 })],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterNoStreakClear = updateEngine(noStreakState, IDLE_INPUT, 0.05);
      expect(afterNoStreakClear.state.levelTimer).toBeCloseTo(
        50 - 0.05 + 1 * SECONDS_PER_100_POINTS
      );
    });
  });

  describe('AC-19: 1-UP Bonus Ship Spawning & Arena Exit', () => {
    it('spawns a fast-moving BonusShip at y = 44 after 18s and clears it to null once it exits arena bounds', () => {
      const initial = createInitialState();
      expect(initial.bonusShip).toBeNull();
      expect(initial.bonusSpawnTimer).toBe(BONUS_SPAWN_INTERVAL);

      // Before 18s elapses, no bonus ship yet
      const after10s = updateEngine(initial, IDLE_INPUT, 10);
      expect(after10s.state.bonusShip).toBeNull();
      expect(after10s.state.bonusSpawnTimer).toBeCloseTo(8);

      // After remaining 8s elapses (18s total), bonus ship spawns
      const spawned = updateEngine(after10s.state, IDLE_INPUT, 8);
      expect(spawned.state.bonusShip).not.toBeNull();
      expect(spawned.state.bonusShip).toEqual({
        x: 0,
        y: BONUS_SHIP_Y,
        width: BONUS_SHIP_WIDTH,
        height: BONUS_SHIP_HEIGHT,
        vx: BONUS_SHIP_SPEED,
        active: true,
      });
      expect(spawned.state.bonusSpawnTimer).toBe(BONUS_SPAWN_INTERVAL);

      // Advance 1s: ship moves right by 260 px
      const midFlight = updateEngine(spawned.state, IDLE_INPUT, 1.0);
      expect(midFlight.state.bonusShip?.x).toBeCloseTo(BONUS_SHIP_SPEED);

      // Advance enough time to traverse past ARENA_WIDTH (800 px)
      const exited = updateEngine(midFlight.state, IDLE_INPUT, 3.0);
      expect(exited.state.bonusShip).toBeNull();

      // Also verify leftward exit (x + width < 0)
      const leftExitState: GameState = {
        ...initial,
        bonusShip: {
          x: 10,
          y: BONUS_SHIP_Y,
          width: BONUS_SHIP_WIDTH,
          height: BONUS_SHIP_HEIGHT,
          vx: -BONUS_SHIP_SPEED,
          active: true,
        },
      };
      const afterLeftExit = updateEngine(leftExitState, IDLE_INPUT, 1.0);
      expect(afterLeftExit.state.bonusShip).toBeNull();
    });
  });

  describe('AC-20: Shooting 1-UP Bonus Ship Grants Extra Life', () => {
    it('removes bonus ship and laser, adds +1 life capped at MAX_LIVES (5), awards 250 points without resetting combo, and emits EXTRA_LIFE_GAINED', () => {
      const initial = createInitialState();
      const bonusShip: BonusShip = {
        x: 384,
        y: BONUS_SHIP_Y,
        width: BONUS_SHIP_WIDTH,
        height: BONUS_SHIP_HEIGHT,
        vx: 0,
        active: true,
      };

      const stateWithBonus: GameState = {
        ...initial,
        combo: 4,
        score: 500,
        bonusShip,
        laser: {
          x: 392,
          y: BONUS_SHIP_Y + 30,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      // After 0.05s at 520 px/s, laser moves up 26px to y = 48, overlapping bonusShip [44..64]
      const hitResult = updateEngine(stateWithBonus, IDLE_INPUT, 0.05);
      expect(hitResult.state.laser?.active).toBe(false);
      expect(hitResult.state.bonusShip).toBeNull();
      expect(hitResult.state.player.lives).toBe(4);
      expect(hitResult.state.score).toBe(500 + BONUS_SHIP_POINTS);
      expect(hitResult.state.combo).toBe(4);
      expect(hitResult.events).toContainEqual({
        type: 'EXTRA_LIFE_GAINED',
        lives: 4,
        points: BONUS_SHIP_POINTS,
        timeBonus: 2.5,
      });
      expect(hitResult.events.some((e) => e.type === 'HIT_INCORRECT')).toBe(false);

      // Verify MAX_LIVES cap (5)
      const maxLivesState: GameState = {
        ...stateWithBonus,
        player: { ...initial.player, lives: MAX_LIVES },
      };
      const cappedResult = updateEngine(maxLivesState, IDLE_INPUT, 0.05);
      expect(cappedResult.state.player.lives).toBe(MAX_LIVES);
      expect(cappedResult.events).toContainEqual({
        type: 'EXTRA_LIFE_GAINED',
        lives: MAX_LIVES,
        points: BONUS_SHIP_POINTS,
        timeBonus: 2.5,
      });
    });
  });

  describe('AC-21: Wave Transition Helper', () => {
    it('selects an unused question, spawns level-scaled enemies, clears active laser, and updates GameState cleanly', () => {
      const bank: IstqbQuestion[] = [
        createSampleQuestion('q-a'),
        createSampleQuestion('q-b'),
        createSampleQuestion('q-c'),
      ];

      const initial = createInitialState();
      const level3State: GameState = {
        ...initial,
        level: 3,
        usedQuestionIds: ['q-a'],
        laser: {
          x: 392,
          y: 200,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const rng = createDeterministicRng([0.2, 0.7, 0.4, 0.8, 0.1, 0.6]);
      const nextState = startNextWave(level3State, bank, rng);

      expect(nextState.currentQuestion).not.toBeNull();
      expect(nextState.currentQuestion?.id).not.toBe('q-a');
      expect(nextState.usedQuestionIds).toContain('q-a');
      expect(nextState.usedQuestionIds).toContain(nextState.currentQuestion!.id);
      expect(nextState.laser).toBeNull();
      expect(nextState.enemies.length).toBeGreaterThanOrEqual(4);

      const expectedSpeed = BASE_ENEMY_SPEED_X * getLevelSpeedMultiplier(3);
      for (const enemy of nextState.enemies) {
        expect(Math.abs(enemy.vx)).toBeCloseTo(expectedSpeed);
        expect(enemy.x).toBeGreaterThanOrEqual(40);
        expect(enemy.x).toBeLessThanOrEqual(ARENA_WIDTH - 40 - ENEMY_WIDTH);
      }
    });
  });

  describe('AC-33: Updated Level Duration Curve (SPEC_03B)', () => {
    it('returns 90s for level 1, 88s for level 2, and clamps high levels at MIN_LEVEL_TIME (50s)', () => {
      expect(LEVEL_BASE_TIME).toBe(90);
      expect(MIN_LEVEL_TIME).toBe(50);
      expect(MAX_LEVEL_TIME).toBe(120);
      expect(SECONDS_PER_100_POINTS).toBe(1.0);

      expect(getLevelDuration(1)).toBe(90);
      expect(getLevelDuration(2)).toBe(88);
      expect(getLevelDuration(21)).toBe(50);
      expect(getLevelDuration(50)).toBe(50);
    });
  });

  describe('AC-34: Extra Seconds per Points Earned on Correct Hits (SPEC_03B)', () => {
    it('adds +1.0s for 100 pts, +3.0s for 300 pts (combo 3), emits timeBonus, and clamps at MAX_LEVEL_TIME (120s)', () => {
      const initial = createInitialState();
      const question = createSampleQuestion('pt-bonus-q');

      // 100 pts at combo 1 -> +1.0s (keep a second correct enemy alive so WAVE_CLEARED does not fire)
      const hit100State: GameState = {
        ...initial,
        combo: 1,
        levelTimer: 60,
        currentQuestion: question,
        enemies: [
          createEnemy({ id: 'c-1', isCorrect: true, x: 382, y: 300 }),
          createEnemy({ id: 'c-2', isCorrect: true, x: 100, y: 150 }),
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

      const after100 = updateEngine(hit100State, IDLE_INPUT, 0.05);
      expect(after100.state.levelTimer).toBeCloseTo(60 - 0.05 + 1.0);
      expect(after100.events).toContainEqual({
        type: 'HIT_CORRECT',
        enemyId: 'c-1',
        term: 'Debugging',
        timeBonus: 1.0,
      });

      // 300 pts at combo 3 -> +3.0s
      const hit300State: GameState = {
        ...hit100State,
        combo: 3,
        levelTimer: 70,
      };

      const after300 = updateEngine(hit300State, IDLE_INPUT, 0.05);
      expect(after300.state.levelTimer).toBeCloseTo(70 - 0.05 + 3.0);
      expect(after300.events).toContainEqual({
        type: 'HIT_CORRECT',
        enemyId: 'c-1',
        term: 'Debugging',
        timeBonus: 3.0,
      });

      // Clamped cleanly at MAX_LEVEL_TIME (120s)
      const nearMaxState: GameState = {
        ...hit100State,
        combo: 5,
        levelTimer: 118,
      };
      const afterMax = updateEngine(nearMaxState, IDLE_INPUT, 0.05);
      expect(afterMax.state.levelTimer).toBe(MAX_LEVEL_TIME);
    });
  });

  describe('AC-35: Extra Seconds on 1-UP Bonus Ship Points (SPEC_03B)', () => {
    it('adds +2.5s to levelTimer when shooting the 1-UP BonusShip (250 pts) and clamps at 120s', () => {
      const initial = createInitialState();
      const bonusShip: BonusShip = {
        x: 384,
        y: BONUS_SHIP_Y,
        width: BONUS_SHIP_WIDTH,
        height: BONUS_SHIP_HEIGHT,
        vx: 0,
        active: true,
      };

      const stateWithBonus: GameState = {
        ...initial,
        levelTimer: 75,
        bonusShip,
        laser: {
          x: 392,
          y: BONUS_SHIP_Y + 30,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const hitResult = updateEngine(stateWithBonus, IDLE_INPUT, 0.05);
      expect(hitResult.state.levelTimer).toBeCloseTo(75 - 0.05 + 2.5);
      expect(hitResult.state.player.lives).toBe(4);
      expect(hitResult.events).toContainEqual({
        type: 'EXTRA_LIFE_GAINED',
        lives: 4,
        points: BONUS_SHIP_POINTS,
        timeBonus: 2.5,
      });

      // Clamp at 120s
      const nearMaxBonusState: GameState = {
        ...stateWithBonus,
        levelTimer: 119,
      };
      const cappedResult = updateEngine(nearMaxBonusState, IDLE_INPUT, 0.05);
      expect(cappedResult.state.levelTimer).toBe(MAX_LEVEL_TIME);
    });
  });
});
