import { describe, expect, it, vi } from 'vitest';
import {
  LASER_VERTICAL_HEIGHT,
  LASER_VERTICAL_WIDTH,
} from '../src/domain/constants';
import type {
  Direction,
  EngineEvent,
  InputState,
  IstqbQuestion,
} from '../src/domain/types';
import { GameSessionController } from '../src/renderer/gameSession';
import { InputController } from '../src/renderer/inputController';
import { SoundEngine } from '../src/renderer/soundEngine';
import {
  BONUS_SHIP_SPRITE,
  ENEMY_SPRITE_MATRICES,
  PLAYER_SPRITES,
  getEnemySprite,
  getPlayerSprite,
} from '../src/renderer/sprites';
import type { PixelMatrix } from '../src/renderer/sprites';

const IDLE_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
};

function isValidNonEmptyMatrix(matrix: PixelMatrix): boolean {
  if (!Array.isArray(matrix) || matrix.length === 0) return false;
  const expectedCols = matrix[0].length;
  if (expectedCols === 0) return false;
  let hasLitPixel = false;
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== expectedCols) return false;
    for (const cell of row) {
      if (cell !== 0) hasLitPixel = true;
    }
  }
  return hasLitPixel;
}

function createSampleBank(): IstqbQuestion[] {
  return [
    {
      id: 'q-1',
      chapter: 1,
      kLevel: 'K1',
      prompt: 'Which activity finds, analyzes, and fixes the cause of a failure?',
      correctTerms: ['Debugging'],
      distractors: [
        { term: 'Testing', explanation: 'Testing finds failures.' },
        { term: 'Validation', explanation: 'Validation checks user needs.' },
        { term: 'Verification', explanation: 'Verification checks specifications.' },
      ],
    },
    {
      id: 'q-2',
      chapter: 2,
      kLevel: 'K1',
      prompt: 'Which approach emphasizes testing earlier in the SDLC?',
      correctTerms: ['Shift-Left'],
      distractors: [
        { term: 'Alpha Testing', explanation: 'Alpha testing occurs near release.' },
        { term: 'Maintenance Testing', explanation: 'Maintenance testing occurs post-release.' },
        { term: 'Smoke Testing', explanation: 'Smoke testing checks basic build health.' },
      ],
    },
    {
      id: 'q-3',
      chapter: 3,
      kLevel: 'K1',
      prompt: 'Which testing evaluates work products without executing code?',
      correctTerms: ['Static Testing'],
      distractors: [
        { term: 'Dynamic Testing', explanation: 'Dynamic testing executes code.' },
        { term: 'Load Testing', explanation: 'Load testing executes under traffic.' },
        { term: 'System Testing', explanation: 'System testing executes the full system.' },
      ],
    },
  ];
}

function createDeterministicRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

describe('Arcade Renderer & Playable Loop (SPEC_04)', () => {
  describe('AC-22: Original Pixel Sprite Matrices', () => {
    it('defines valid non-empty 2D pixel matrices for all 4 player directions', () => {
      const directions: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
      const serialized = new Set<string>();

      for (const direction of directions) {
        const sprite = PLAYER_SPRITES[direction];
        expect(isValidNonEmptyMatrix(sprite)).toBe(true);
        expect(getPlayerSprite(direction)).toBe(sprite);
        serialized.add(JSON.stringify(sprite));
      }

      // All 4 directional orientations must be visually distinct
      expect(serialized.size).toBe(4);
    });

    it('defines 4 distinct non-empty enemy matrices and wraps out-of-range variants modulo 4', () => {
      expect(ENEMY_SPRITE_MATRICES).toHaveLength(4);
      const serialized = new Set<string>();

      for (let i = 0; i < 4; i += 1) {
        const matrix = ENEMY_SPRITE_MATRICES[i];
        expect(isValidNonEmptyMatrix(matrix)).toBe(true);
        expect(getEnemySprite(i)).toBe(matrix);
        serialized.add(JSON.stringify(matrix));
      }

      expect(serialized.size).toBe(4);
      expect(isValidNonEmptyMatrix(BONUS_SHIP_SPRITE)).toBe(true);

      // Safe modulo-4 wrapping for positive and negative out-of-range indices
      expect(getEnemySprite(4)).toBe(ENEMY_SPRITE_MATRICES[0]);
      expect(getEnemySprite(5)).toBe(ENEMY_SPRITE_MATRICES[1]);
      expect(getEnemySprite(7)).toBe(ENEMY_SPRITE_MATRICES[3]);
      expect(getEnemySprite(-1)).toBe(ENEMY_SPRITE_MATRICES[3]);
    });
  });

  describe('AC-23: Keyboard Input Mapping', () => {
    it('maps Arrow and WASD keys plus Space into InputState and calls preventDefault on game keys', () => {
      const controller = new InputController();
      expect(controller.getInputState()).toEqual(IDLE_INPUT);

      const preventArrowUp = vi.fn();
      controller.handleKeyDown({ code: 'ArrowUp', preventDefault: preventArrowUp });
      expect(preventArrowUp).toHaveBeenCalledTimes(1);
      expect(controller.getInputState().up).toBe(true);

      const preventSpace = vi.fn();
      controller.handleKeyDown({ code: 'Space', preventDefault: preventSpace });
      expect(preventSpace).toHaveBeenCalledTimes(1);
      expect(controller.getInputState().fire).toBe(true);

      // Release ArrowUp while holding KeyW: up stays true until KeyW is released
      controller.handleKeyDown({ code: 'KeyW' });
      controller.handleKeyUp({ code: 'ArrowUp' });
      expect(controller.getInputState().up).toBe(true);
      controller.handleKeyUp({ code: 'KeyW' });
      expect(controller.getInputState().up).toBe(false);

      // Test remaining WASD / Arrow directions
      controller.handleKeyDown({ code: 'KeyS' });
      controller.handleKeyDown({ code: 'KeyA' });
      controller.handleKeyDown({ code: 'ArrowRight' });
      expect(controller.getInputState()).toEqual({
        up: false,
        down: true,
        left: true,
        right: true,
        fire: true,
      });

      // Unrelated key does not call preventDefault
      const preventOther = vi.fn();
      controller.handleKeyDown({ code: 'KeyQ', preventDefault: preventOther });
      expect(preventOther).not.toHaveBeenCalled();
    });

    it('clears all held keys on blur and tracks single-press Enter and KeyM actions', () => {
      const controller = new InputController();

      controller.handleKeyDown({ code: 'ArrowLeft' });
      controller.handleKeyDown({ code: 'Space' });
      expect(controller.getInputState().left).toBe(true);
      expect(controller.getInputState().fire).toBe(true);

      controller.handleBlur();
      expect(controller.getInputState()).toEqual(IDLE_INPUT);

      // Single-press Enter restart request
      expect(controller.consumeRestartRequest()).toBe(false);
      controller.handleKeyDown({ code: 'Enter' });
      expect(controller.consumeRestartRequest()).toBe(true);
      expect(controller.consumeRestartRequest()).toBe(false);

      // Single-press KeyM mute toggle request
      expect(controller.consumeMuteToggleRequest()).toBe(false);
      controller.handleKeyDown({ code: 'KeyM' });
      expect(controller.consumeMuteToggleRequest()).toBe(true);
      expect(controller.consumeMuteToggleRequest()).toBe(false);
    });
  });

  describe('AC-24: Safe Audio Synthesizer Degradation', () => {
    it('handles all EngineEvent types without throwing when AudioContext is absent and toggles mute cleanly', () => {
      const sound = new SoundEngine();

      expect(sound.isMuted()).toBe(false);
      expect(sound.toggleMute()).toBe(true);
      expect(sound.isMuted()).toBe(true);
      expect(sound.toggleMute()).toBe(false);
      expect(sound.isMuted()).toBe(false);

      const allEvents: EngineEvent[] = [
        { type: 'LASER_FIRED' },
        { type: 'HIT_CORRECT', enemyId: 'e1', term: 'Debugging' },
        { type: 'HIT_INCORRECT', enemyId: 'e2', term: 'Testing' },
        { type: 'PLAYER_COLLISION', enemyId: 'e2' },
        { type: 'WAVE_CLEARED', questionId: 'q-1', scoreAwarded: 100 },
        { type: 'FEEDBACK_TRIGGERED', message: 'WRONG: Testing' },
        { type: 'LEVEL_UP', newLevel: 2, spriteVariant: 1 },
        { type: 'EXTRA_LIFE_GAINED', lives: 4, points: 250 },
        { type: 'GAME_OVER' },
      ];

      expect(() => {
        sound.playEvents(allEvents);
      }).not.toThrow();
    });
  });

  describe('AC-25: Playable Wave Auto-Advance Integration', () => {
    it('automatically loads the next non-sequential wave on WAVE_CLEARED while preserving score, combo, level, and lives', () => {
      const bank = createSampleBank();
      const rng = createDeterministicRng([0.1, 0.4, 0.7, 0.2, 0.9, 0.5]);
      const session = new GameSessionController(bank, rng);

      const initialState = session.getState();
      expect(initialState.currentQuestion).not.toBeNull();
      expect(initialState.enemies.length).toBeGreaterThan(0);

      const firstQuestionId = initialState.currentQuestion!.id;
      const correctEnemy = initialState.enemies.find((e) => e.isCorrect)!;

      // Position a laser directly below the sole correct enemy to clear the wave on the next tick
      session.setState({
        ...initialState,
        score: 400,
        combo: 2,
        level: 2,
        player: { ...initialState.player, lives: 4 },
        enemies: initialState.enemies.map((enemy) =>
          enemy.id === correctEnemy.id ? { ...enemy, vx: 0, vy: 0 } : enemy
        ),
        laser: {
          x: correctEnemy.x + 10,
          y: correctEnemy.y + 30,
          width: LASER_VERTICAL_WIDTH,
          height: LASER_VERTICAL_HEIGHT,
          direction: 'UP',
          active: true,
        },
      });

      const result = session.step(IDLE_INPUT, 0.05);

      expect(result.events.some((e) => e.type === 'WAVE_CLEARED')).toBe(true);
      expect(result.state.currentQuestion).not.toBeNull();
      expect(result.state.currentQuestion!.id).not.toBe(firstQuestionId);
      expect(result.state.enemies.some((e) => e.active)).toBe(true);
      expect(result.state.laser).toBeNull();

      // Preserves progression metrics across automatic wave advance
      expect(result.state.score).toBe(600); // 400 + (100 * combo 2)
      expect(result.state.combo).toBe(3);
      expect(result.state.level).toBe(2);
      expect(result.state.player.lives).toBe(4);
    });
  });
});
