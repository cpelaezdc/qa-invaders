import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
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
} from '../domain/constants';
import type {
  Direction,
  EnemyShip,
  EngineEvent,
  EngineUpdateResult,
  GameState,
  GameStatus,
  InputState,
  LaserBeam,
  PlayerShip,
} from '../domain/types';
import { checkAABBCollision } from './collision';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getActiveDirection(input: InputState): Direction | null {
  if (input.up) return 'UP';
  if (input.down) return 'DOWN';
  if (input.left) return 'LEFT';
  if (input.right) return 'RIGHT';
  return null;
}

function isLaserOutOfBounds(laser: LaserBeam): boolean {
  return (
    laser.x + laser.width <= 0 ||
    laser.x >= ARENA_WIDTH ||
    laser.y + laser.height <= 0 ||
    laser.y >= ARENA_HEIGHT
  );
}

function createLaserFromPlayer(player: PlayerShip): LaserBeam {
  const isVertical = player.direction === 'UP' || player.direction === 'DOWN';
  const width = isVertical ? LASER_VERTICAL_WIDTH : LASER_HORIZONTAL_WIDTH;
  const height = isVertical ? LASER_VERTICAL_HEIGHT : LASER_HORIZONTAL_HEIGHT;

  const centerX = player.x + player.width / 2;
  const centerY = player.y + player.height / 2;

  return {
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
    direction: player.direction,
    active: true,
  };
}

/**
 * Creates the initial simulation state for a new game session.
 */
export function createInitialState(): GameState {
  return {
    status: 'PLAYING',
    player: {
      x: PLAYER_INITIAL_X,
      y: PLAYER_INITIAL_Y,
      width: PLAYER_WIDTH,
      height: PLAYER_HEIGHT,
      direction: 'UP',
      lives: INITIAL_LIVES,
      invulnerableTimer: 0,
    },
    laser: null,
    enemies: [],
  };
}

/**
 * Advances the deterministic simulation by deltaTime (in seconds).
 * Pure function: returns a new GameState and emitted EngineEvents without mutating input state.
 */
export function updateEngine(
  state: GameState,
  input: InputState,
  deltaTime: number
): EngineUpdateResult {
  if (state.status !== 'PLAYING') {
    return { state, events: [] };
  }

  const events: EngineEvent[] = [];
  let status: GameStatus = state.status;

  // Clone mutable entities to preserve immutability of the input state
  const player: PlayerShip = { ...state.player };
  const enemies: EnemyShip[] = state.enemies.map((enemy) => ({ ...enemy }));
  let laser: LaserBeam | null = state.laser ? { ...state.laser } : null;

  // 1. Update invulnerability timer
  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - deltaTime);

  // 2. Apply 4-directional player movement and clamp to arena bounds
  const moveDirection = getActiveDirection(input);
  if (moveDirection !== null) {
    player.direction = moveDirection;
    const distance = PLAYER_SPEED * deltaTime;

    switch (moveDirection) {
      case 'UP':
        player.y -= distance;
        break;
      case 'DOWN':
        player.y += distance;
        break;
      case 'LEFT':
        player.x -= distance;
        break;
      case 'RIGHT':
        player.x += distance;
        break;
    }

    player.x = clamp(player.x, 0, ARENA_WIDTH - player.width);
    player.y = clamp(player.y, 0, ARENA_HEIGHT - player.height);
  }

  // 3. Advance active enemies
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    enemy.x += enemy.vx * deltaTime;
    enemy.y += enemy.vy * deltaTime;
  }

  // 4. Advance existing active laser and deactivate if completely outside arena bounds
  if (laser && laser.active) {
    const laserDistance = LASER_SPEED * deltaTime;
    switch (laser.direction) {
      case 'UP':
        laser.y -= laserDistance;
        break;
      case 'DOWN':
        laser.y += laserDistance;
        break;
      case 'LEFT':
        laser.x -= laserDistance;
        break;
      case 'RIGHT':
        laser.x += laserDistance;
        break;
    }

    if (isLaserOutOfBounds(laser)) {
      laser.active = false;
    }
  }

  // 5. Spawn new laser when fire is active and no laser is currently active
  if (input.fire && (!laser || !laser.active)) {
    laser = createLaserFromPlayer(player);
    events.push({ type: 'LASER_FIRED' });
  }

  // 6. Resolve laser-vs-enemy AABB collisions (at most one enemy hit per laser)
  if (laser && laser.active) {
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      if (checkAABBCollision(laser, enemy)) {
        laser.active = false;
        enemy.active = false;

        if (enemy.isCorrect) {
          events.push({
            type: 'HIT_CORRECT',
            enemyId: enemy.id,
            term: enemy.term,
          });
        } else {
          player.lives = Math.max(0, player.lives - 1);
          events.push({
            type: 'HIT_INCORRECT',
            enemyId: enemy.id,
            term: enemy.term,
          });

          if (player.lives === 0) {
            status = 'GAME_OVER';
            events.push({ type: 'GAME_OVER' });
          }
        }
        break;
      }
    }
  }

  // 7. Resolve player-vs-enemy physical collision while vulnerable
  if (status === 'PLAYING' && player.invulnerableTimer <= 0) {
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      if (checkAABBCollision(player, enemy)) {
        player.lives = Math.max(0, player.lives - 1);
        player.invulnerableTimer = INVULNERABILITY_DURATION;
        events.push({
          type: 'PLAYER_COLLISION',
          enemyId: enemy.id,
        });

        if (player.lives === 0) {
          status = 'GAME_OVER';
          events.push({ type: 'GAME_OVER' });
        }
        break;
      }
    }
  }

  return {
    state: {
      status,
      player,
      laser,
      enemies,
    },
    events,
  };
}
