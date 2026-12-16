import { describe, expect, it } from 'vitest';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ENEMY_HEIGHT,
  ENEMY_WIDTH,
  INITIAL_LIVES,
  INVULNERABILITY_DURATION,
  LASER_HORIZONTAL_HEIGHT,
  LASER_HORIZONTAL_WIDTH,
  LASER_SPEED,
  LASER_VERTICAL_HEIGHT,
  LASER_VERTICAL_WIDTH,
  PLAYER_HEIGHT,
  PLAYER_INITIAL_X,
  PLAYER_INITIAL_Y,
  PLAYER_SPEED,
  PLAYER_WIDTH,
} from '../src/domain/constants';
import type { EnemyShip, GameState, InputState } from '../src/domain/types';
import { createInitialState, updateEngine } from '../src/engine/coreEngine';

const IDLE_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
};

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

describe('Core Simulation Engine (SPEC_01_CORE_ENGINE)', () => {
  describe('AC-01: Initial State', () => {
    it('initializes player at (384, 520) facing UP with 3 lives, no laser, invulnerableTimer 0, and PLAYING status', () => {
      const state = createInitialState();

      expect(state.status).toBe('PLAYING');
      expect(state.laser).toBeNull();
      expect(state.enemies).toEqual([]);
      expect(state.player).toEqual({
        x: PLAYER_INITIAL_X,
        y: PLAYER_INITIAL_Y,
        width: PLAYER_WIDTH,
        height: PLAYER_HEIGHT,
        direction: 'UP',
        lives: INITIAL_LIVES,
        invulnerableTimer: 0,
      });
      expect(state.player.x).toBe(384);
      expect(state.player.y).toBe(520);
      expect(state.player.lives).toBe(3);
    });
  });

  describe('AC-02: 4-Directional Movement & Arena Bounds', () => {
    it('updates direction and moves by PLAYER_SPEED * deltaTime in all four cardinal directions', () => {
      const initial = createInitialState();

      const upResult = updateEngine(initial, { ...IDLE_INPUT, up: true }, 0.5);
      expect(upResult.state.player.direction).toBe('UP');
      expect(upResult.state.player.x).toBe(384);
      expect(upResult.state.player.y).toBeCloseTo(520 - PLAYER_SPEED * 0.5);

      const downResult = updateEngine(initial, { ...IDLE_INPUT, down: true }, 0.1);
      expect(downResult.state.player.direction).toBe('DOWN');
      expect(downResult.state.player.x).toBe(384);
      expect(downResult.state.player.y).toBeCloseTo(520 + PLAYER_SPEED * 0.1);

      const leftResult = updateEngine(initial, { ...IDLE_INPUT, left: true }, 0.5);
      expect(leftResult.state.player.direction).toBe('LEFT');
      expect(leftResult.state.player.x).toBeCloseTo(384 - PLAYER_SPEED * 0.5);
      expect(leftResult.state.player.y).toBe(520);

      const rightResult = updateEngine(initial, { ...IDLE_INPUT, right: true }, 0.5);
      expect(rightResult.state.player.direction).toBe('RIGHT');
      expect(rightResult.state.player.x).toBeCloseTo(384 + PLAYER_SPEED * 0.5);
      expect(rightResult.state.player.y).toBe(520);
    });

    it('clamps player coordinates strictly within [0, ARENA_WIDTH - width] and [0, ARENA_HEIGHT - height]', () => {
      const initial = createInitialState();

      const topClamped = updateEngine(
        { ...initial, player: { ...initial.player, y: 10 } },
        { ...IDLE_INPUT, up: true },
        1.0
      );
      expect(topClamped.state.player.y).toBe(0);

      const bottomClamped = updateEngine(
        { ...initial, player: { ...initial.player, y: ARENA_HEIGHT - PLAYER_HEIGHT - 10 } },
        { ...IDLE_INPUT, down: true },
        1.0
      );
      expect(bottomClamped.state.player.y).toBe(ARENA_HEIGHT - PLAYER_HEIGHT);

      const leftClamped = updateEngine(
        { ...initial, player: { ...initial.player, x: 10 } },
        { ...IDLE_INPUT, left: true },
        1.0
      );
      expect(leftClamped.state.player.x).toBe(0);

      const rightClamped = updateEngine(
        { ...initial, player: { ...initial.player, x: ARENA_WIDTH - PLAYER_WIDTH - 10 } },
        { ...IDLE_INPUT, right: true },
        1.0
      );
      expect(rightClamped.state.player.x).toBe(ARENA_WIDTH - PLAYER_WIDTH);
    });
  });

  describe('AC-03: 4-Directional Wide-Hitbox Laser Firing', () => {
    it('spawns a 16x28 laser centered on the ship when firing UP or DOWN and emits LASER_FIRED', () => {
      const initial = createInitialState();

      const upFire = updateEngine(initial, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(upFire.events).toContainEqual({ type: 'LASER_FIRED' });
      expect(upFire.state.laser).toEqual({
        x: 384 + PLAYER_WIDTH / 2 - LASER_VERTICAL_WIDTH / 2,
        y: 520 + PLAYER_HEIGHT / 2 - LASER_VERTICAL_HEIGHT / 2,
        width: 16,
        height: 28,
        direction: 'UP',
        active: true,
      });

      const facingDown: GameState = {
        ...initial,
        player: { ...initial.player, direction: 'DOWN' },
      };
      const downFire = updateEngine(facingDown, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(downFire.events).toContainEqual({ type: 'LASER_FIRED' });
      expect(downFire.state.laser?.width).toBe(16);
      expect(downFire.state.laser?.height).toBe(28);
      expect(downFire.state.laser?.direction).toBe('DOWN');
    });

    it('spawns a 28x16 laser centered on the ship when firing LEFT or RIGHT and emits LASER_FIRED', () => {
      const initial = createInitialState();

      const facingLeft: GameState = {
        ...initial,
        player: { ...initial.player, direction: 'LEFT' },
      };
      const leftFire = updateEngine(facingLeft, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(leftFire.events).toContainEqual({ type: 'LASER_FIRED' });
      expect(leftFire.state.laser).toEqual({
        x: 384 + PLAYER_WIDTH / 2 - LASER_HORIZONTAL_WIDTH / 2,
        y: 520 + PLAYER_HEIGHT / 2 - LASER_HORIZONTAL_HEIGHT / 2,
        width: 28,
        height: 16,
        direction: 'LEFT',
        active: true,
      });

      const facingRight: GameState = {
        ...initial,
        player: { ...initial.player, direction: 'RIGHT' },
      };
      const rightFire = updateEngine(facingRight, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(rightFire.events).toContainEqual({ type: 'LASER_FIRED' });
      expect(rightFire.state.laser?.width).toBe(28);
      expect(rightFire.state.laser?.height).toBe(16);
      expect(rightFire.state.laser?.direction).toBe('RIGHT');
    });

    it('does not spawn a second laser while one is active and advances the active laser at LASER_SPEED', () => {
      const initial = createInitialState();
      const firstTick = updateEngine(initial, { ...IDLE_INPUT, fire: true }, 0.016);
      const spawnedY = firstTick.state.laser!.y;

      const secondTick = updateEngine(firstTick.state, { ...IDLE_INPUT, fire: true }, 0.1);
      expect(secondTick.events).not.toContainEqual({ type: 'LASER_FIRED' });
      expect(secondTick.state.laser?.active).toBe(true);
      expect(secondTick.state.laser?.y).toBeCloseTo(spawnedY - LASER_SPEED * 0.1);
    });

    it('deactivates the laser once it exits the arena bounds completely', () => {
      const initial = createInitialState();
      const nearTopEdge: GameState = {
        ...initial,
        laser: {
          x: 392,
          y: 5,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const afterExit = updateEngine(nearTopEdge, IDLE_INPUT, 0.1);
      expect(afterExit.state.laser?.active).toBe(false);

      const refire = updateEngine(afterExit.state, { ...IDLE_INPUT, fire: true }, 0.016);
      expect(refire.events).toContainEqual({ type: 'LASER_FIRED' });
      expect(refire.state.laser?.active).toBe(true);
    });
  });

  describe('AC-04: Hitting a Correct Answer Enemy', () => {
    it('deactivates both laser and enemy, preserves player lives, and emits HIT_CORRECT', () => {
      const initial = createInitialState();
      const enemy = createEnemy({
        id: 'correct-1',
        term: 'Equivalence Partitioning',
        isCorrect: true,
        x: 382,
        y: 300,
      });

      const stateWithLaser: GameState = {
        ...initial,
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

      // After 0.05s at 520 px/s, laser moves up 26px to y = 314, overlapping enemy [300..328]
      const result = updateEngine(stateWithLaser, IDLE_INPUT, 0.05);

      expect(result.state.laser?.active).toBe(false);
      expect(result.state.enemies[0].active).toBe(false);
      expect(result.state.player.lives).toBe(INITIAL_LIVES);
      expect(result.events).toContainEqual({
        type: 'HIT_CORRECT',
        enemyId: 'correct-1',
        term: 'Equivalence Partitioning',
      });
    });

    it('resolves a single laser hit against at most one enemy per frame before deactivating', () => {
      const initial = createInitialState();
      const firstEnemy = createEnemy({
        id: 'enemy-a',
        term: 'Validation',
        isCorrect: true,
        x: 382,
        y: 300,
      });
      const overlappingEnemy = createEnemy({
        id: 'enemy-b',
        term: 'Verification',
        isCorrect: false,
        x: 382,
        y: 305,
      });

      const stateWithTwoEnemies: GameState = {
        ...initial,
        enemies: [firstEnemy, overlappingEnemy],
        laser: {
          x: 392,
          y: 340,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      };

      const result = updateEngine(stateWithTwoEnemies, IDLE_INPUT, 0.05);

      expect(result.state.laser?.active).toBe(false);
      expect(result.state.enemies[0].active).toBe(false);
      expect(result.state.enemies[1].active).toBe(true);
      expect(result.state.player.lives).toBe(INITIAL_LIVES);
      expect(result.events).toEqual([
        {
          type: 'HIT_CORRECT',
          enemyId: 'enemy-a',
          term: 'Validation',
        },
      ]);
    });
  });

  describe('AC-05: Hitting an Incorrect Answer Enemy', () => {
    it('deactivates both laser and enemy, decreases lives by 1, and emits HIT_INCORRECT with enemy term', () => {
      const initial = createInitialState();
      const enemy = createEnemy({
        id: 'wrong-1',
        term: 'Exhaustive Testing',
        isCorrect: false,
        x: 382,
        y: 300,
      });

      const stateWithLaser: GameState = {
        ...initial,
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

      const result = updateEngine(stateWithLaser, IDLE_INPUT, 0.05);

      expect(result.state.laser?.active).toBe(false);
      expect(result.state.enemies[0].active).toBe(false);
      expect(result.state.player.lives).toBe(INITIAL_LIVES - 1);
      expect(result.events).toContainEqual({
        type: 'HIT_INCORRECT',
        enemyId: 'wrong-1',
        term: 'Exhaustive Testing',
      });
    });
  });

  describe('AC-06: Ship-to-Enemy Physical Collision', () => {
    it('decreases lives by 1, sets invulnerableTimer to 1.5s, emits PLAYER_COLLISION, and prevents multi-frame drain', () => {
      const initial = createInitialState();
      const collidingEnemy = createEnemy({
        id: 'ram-1',
        term: 'Defect',
        isCorrect: false,
        x: initial.player.x + 4,
        y: initial.player.y + 4,
      });

      const stateWithCollision: GameState = {
        ...initial,
        enemies: [collidingEnemy],
      };

      const firstHit = updateEngine(stateWithCollision, IDLE_INPUT, 0.016);
      expect(firstHit.state.player.lives).toBe(INITIAL_LIVES - 1);
      expect(firstHit.state.player.invulnerableTimer).toBe(INVULNERABILITY_DURATION);
      expect(firstHit.events).toContainEqual({
        type: 'PLAYER_COLLISION',
        enemyId: 'ram-1',
      });

      // Subsequent frame while invulnerable must not drain another life
      const duringInvulnerability = updateEngine(firstHit.state, IDLE_INPUT, 0.5);
      expect(duringInvulnerability.state.player.lives).toBe(INITIAL_LIVES - 1);
      expect(duringInvulnerability.state.player.invulnerableTimer).toBeCloseTo(1.0);
      expect(duringInvulnerability.events).not.toContainEqual({
        type: 'PLAYER_COLLISION',
        enemyId: 'ram-1',
      });
    });
  });

  describe('AC-07: Game Over Transition', () => {
    it('transitions to GAME_OVER and emits GAME_OVER when an incorrect laser hit reduces lives to 0', () => {
      const initial = createInitialState();
      const enemy = createEnemy({
        id: 'fatal-wrong',
        term: 'Debugging',
        isCorrect: false,
        x: 382,
        y: 300,
      });

      const lastLifeState: GameState = {
        ...initial,
        player: { ...initial.player, lives: 1 },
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

      const result = updateEngine(lastLifeState, IDLE_INPUT, 0.05);
      expect(result.state.player.lives).toBe(0);
      expect(result.state.status).toBe('GAME_OVER');
      expect(result.events).toContainEqual({
        type: 'HIT_INCORRECT',
        enemyId: 'fatal-wrong',
        term: 'Debugging',
      });
      expect(result.events).toContainEqual({ type: 'GAME_OVER' });
    });

    it('transitions to GAME_OVER on fatal physical collision and halts subsequent simulation updates', () => {
      const initial = createInitialState();
      const enemy = createEnemy({
        id: 'fatal-ram',
        term: 'Failure',
        isCorrect: false,
        x: initial.player.x,
        y: initial.player.y,
        vx: 100,
        vy: 50,
      });

      const lastLifeState: GameState = {
        ...initial,
        player: { ...initial.player, lives: 1 },
        enemies: [enemy],
      };

      const gameOverResult = updateEngine(lastLifeState, IDLE_INPUT, 0.016);
      expect(gameOverResult.state.player.lives).toBe(0);
      expect(gameOverResult.state.status).toBe('GAME_OVER');
      expect(gameOverResult.events).toContainEqual({
        type: 'PLAYER_COLLISION',
        enemyId: 'fatal-ram',
      });
      expect(gameOverResult.events).toContainEqual({ type: 'GAME_OVER' });

      // Subsequent updateEngine calls must halt all simulation updates
      const frozenResult = updateEngine(
        gameOverResult.state,
        { up: true, down: false, left: false, right: false, fire: true },
        0.5
      );
      expect(frozenResult.state).toEqual(gameOverResult.state);
      expect(frozenResult.events).toEqual([]);
    });
  });
});
