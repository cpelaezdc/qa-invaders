import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BASE_HIT_POINTS,
  BONUS_SHIP_HEIGHT,
  BONUS_SHIP_POINTS,
  BONUS_SHIP_SPEED,
  BONUS_SHIP_WIDTH,
  BONUS_SHIP_Y,
  BONUS_SPAWN_INTERVAL,
  COMBO_TIME_BONUS,
  ENEMY_PATROL_MAX_Y,
  ENEMY_PATROL_MIN_Y,
  FEEDBACK_DURATION,
  INITIAL_COMBO,
  INITIAL_LEVEL,
  INITIAL_LIVES,
  INVULNERABILITY_DURATION,
  LASER_HORIZONTAL_HEIGHT,
  LASER_HORIZONTAL_WIDTH,
  LASER_SPEED,
  LASER_VERTICAL_HEIGHT,
  LASER_VERTICAL_WIDTH,
  LEVEL_BASE_TIME,
  MAX_COMBO,
  MAX_LEVEL_TIME,
  MAX_LIVES,
  PLAYER_HEIGHT,
  PLAYER_INITIAL_X,
  PLAYER_INITIAL_Y,
  PLAYER_SPEED,
  PLAYER_WIDTH,
  QUESTIONS_PER_LEVEL,
  SECONDS_PER_100_POINTS,
} from '../domain/constants';
import type {
  BonusShip,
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
import { getEnemySpriteVariant, getLevelDuration } from './levelEngine';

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
    score: 0,
    combo: INITIAL_COMBO,
    questionsAnswered: 0,
    totalShots: 0,
    correctHits: 0,
    currentQuestion: null,
    usedQuestionIds: [],
    feedbackMessage: null,
    feedbackTimer: 0,
    waveScore: 0,
    level: INITIAL_LEVEL,
    levelQuestionsCompleted: 0,
    levelTimer: LEVEL_BASE_TIME,
    enemySpriteVariant: 0,
    bonusShip: null,
    bonusSpawnTimer: BONUS_SPAWN_INTERVAL,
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
  let score = state.score;
  let combo = state.combo;
  let questionsAnswered = state.questionsAnswered;
  let totalShots = state.totalShots;
  let correctHits = state.correctHits;
  let waveScore = state.waveScore ?? 0;
  let level = state.level;
  let levelQuestionsCompleted = state.levelQuestionsCompleted;
  let levelTimer = Math.max(0, state.levelTimer - deltaTime);
  let enemySpriteVariant = state.enemySpriteVariant;
  let bonusSpawnTimer = state.bonusSpawnTimer;

  // Clone mutable entities to preserve immutability of the input state
  const player: PlayerShip = { ...state.player };
  const enemies: EnemyShip[] = state.enemies.map((enemy) => ({ ...enemy }));
  const usedQuestionIds: string[] = [...state.usedQuestionIds];
  let laser: LaserBeam | null = state.laser ? { ...state.laser } : null;
  let bonusShip: BonusShip | null = state.bonusShip ? { ...state.bonusShip } : null;

  let feedbackTimer = Math.max(0, state.feedbackTimer - deltaTime);
  let feedbackMessage: string | null =
    feedbackTimer === 0 ? null : state.feedbackMessage;

  // 0. Check level countdown timer expiration
  if (levelTimer === 0) {
    status = 'GAME_OVER';
    events.push({ type: 'GAME_OVER' });
    return {
      state: {
        status,
        player,
        laser,
        enemies,
        score,
        combo,
        questionsAnswered,
        totalShots,
        correctHits,
        currentQuestion: state.currentQuestion,
        usedQuestionIds,
        feedbackMessage,
        feedbackTimer,
        waveScore,
        level,
        levelQuestionsCompleted,
        levelTimer,
        enemySpriteVariant,
        bonusShip,
        bonusSpawnTimer,
      },
      events,
    };
  }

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

  // 3. Advance active enemies and bounce off arena horizontal and patrol vertical bounds
  for (const enemy of enemies) {
    if (!enemy.active) continue;

    const prevY = enemy.y;
    const wasWithinPatrolY =
      prevY >= ENEMY_PATROL_MIN_Y && prevY + enemy.height <= ENEMY_PATROL_MAX_Y;

    enemy.x += enemy.vx * deltaTime;
    enemy.y += enemy.vy * deltaTime;

    if (enemy.x <= 0) {
      enemy.x = 0;
      enemy.vx = -enemy.vx;
    } else if (enemy.x + enemy.width >= ARENA_WIDTH) {
      enemy.x = ARENA_WIDTH - enemy.width;
      enemy.vx = -enemy.vx;
    }

    if (wasWithinPatrolY) {
      if (enemy.y <= ENEMY_PATROL_MIN_Y) {
        enemy.y = ENEMY_PATROL_MIN_Y;
        enemy.vy = -enemy.vy;
      } else if (enemy.y + enemy.height >= ENEMY_PATROL_MAX_Y) {
        enemy.y = ENEMY_PATROL_MAX_Y - enemy.height;
        enemy.vy = -enemy.vy;
      }
    }
  }

  // 4. Update or spawn the fast 1-UP Bonus Ship
  if (bonusShip && bonusShip.active) {
    bonusShip.x += bonusShip.vx * deltaTime;
    if (bonusShip.x > ARENA_WIDTH || bonusShip.x + bonusShip.width < 0) {
      bonusShip = null;
    }
  } else {
    bonusSpawnTimer = Math.max(0, bonusSpawnTimer - deltaTime);
    if (bonusSpawnTimer === 0) {
      bonusShip = {
        x: 0,
        y: BONUS_SHIP_Y,
        width: BONUS_SHIP_WIDTH,
        height: BONUS_SHIP_HEIGHT,
        vx: BONUS_SHIP_SPEED,
        active: true,
      };
      bonusSpawnTimer = BONUS_SPAWN_INTERVAL;
    }
  }

  // 5. Advance existing active laser and deactivate if completely outside arena bounds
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

  // 6. Spawn new laser when fire is active and no laser is currently active
  if (input.fire && (!laser || !laser.active)) {
    laser = createLaserFromPlayer(player);
    totalShots += 1;
    events.push({ type: 'LASER_FIRED' });
  }

  // 7. Resolve laser-vs-bonusShip AABB collision
  if (laser && laser.active && bonusShip && bonusShip.active) {
    if (checkAABBCollision(laser, bonusShip)) {
      laser.active = false;
      bonusShip = null;
      player.lives = Math.min(MAX_LIVES, player.lives + 1);
      score += BONUS_SHIP_POINTS;
      const timeBonus = (BONUS_SHIP_POINTS / 100) * SECONDS_PER_100_POINTS;
      levelTimer = Math.min(MAX_LEVEL_TIME, levelTimer + timeBonus);
      events.push({
        type: 'EXTRA_LIFE_GAINED',
        lives: player.lives,
        points: BONUS_SHIP_POINTS,
        timeBonus,
      });
    }
  }

  // 8. Resolve laser-vs-enemy AABB collisions (at most one enemy hit per laser)
  if (laser && laser.active) {
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      if (checkAABBCollision(laser, enemy)) {
        laser.active = false;
        enemy.active = false;

        if (enemy.isCorrect) {
          correctHits += 1;
          const pointsAwarded = BASE_HIT_POINTS * combo;
          const timeBonus = (pointsAwarded / 100) * SECONDS_PER_100_POINTS;
          score += pointsAwarded;
          waveScore += pointsAwarded;
          levelTimer = Math.min(MAX_LEVEL_TIME, levelTimer + timeBonus);
          combo = Math.min(MAX_COMBO, combo + 1);

          events.push(
            state.currentQuestion !== null
              ? {
                  type: 'HIT_CORRECT',
                  enemyId: enemy.id,
                  term: enemy.term,
                  timeBonus,
                }
              : {
                  type: 'HIT_CORRECT',
                  enemyId: enemy.id,
                  term: enemy.term,
                }
          );

          if (state.currentQuestion !== null) {
            const hasRemainingCorrect = enemies.some(
              (candidate) => candidate.active && candidate.isCorrect
            );
            if (!hasRemainingCorrect) {
              for (const remaining of enemies) {
                remaining.active = false;
              }
              questionsAnswered += 1;
              events.push({
                type: 'WAVE_CLEARED',
                questionId: state.currentQuestion.id,
                scoreAwarded: waveScore,
              });
              waveScore = 0;

              if (state.combo > 1) {
                levelTimer = Math.min(MAX_LEVEL_TIME, levelTimer + COMBO_TIME_BONUS);
              }

              levelQuestionsCompleted += 1;
              if (levelQuestionsCompleted >= QUESTIONS_PER_LEVEL) {
                level += 1;
                levelQuestionsCompleted = 0;
                enemySpriteVariant = getEnemySpriteVariant(level);
                levelTimer = getLevelDuration(level);
                events.push({
                  type: 'LEVEL_UP',
                  newLevel: level,
                  spriteVariant: enemySpriteVariant,
                });
              }
            }
          }
        } else {
          player.lives = Math.max(0, player.lives - 1);
          combo = INITIAL_COMBO;
          feedbackMessage = enemy.explanation
            ? `WRONG: ${enemy.term} — ${enemy.explanation}`
            : `WRONG: ${enemy.term}`;
          feedbackTimer = FEEDBACK_DURATION;

          events.push({
            type: 'HIT_INCORRECT',
            enemyId: enemy.id,
            term: enemy.term,
          });
          events.push({
            type: 'FEEDBACK_TRIGGERED',
            message: feedbackMessage,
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

  // 9. Resolve player-vs-enemy physical collision while vulnerable
  if (status === 'PLAYING' && player.invulnerableTimer <= 0) {
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      if (checkAABBCollision(player, enemy)) {
        player.lives = Math.max(0, player.lives - 1);
        player.invulnerableTimer = INVULNERABILITY_DURATION;
        combo = INITIAL_COMBO;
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
      score,
      combo,
      questionsAnswered,
      totalShots,
      correctHits,
      currentQuestion: state.currentQuestion,
      usedQuestionIds,
      feedbackMessage,
      feedbackTimer,
      waveScore,
      level,
      levelQuestionsCompleted,
      levelTimer,
      enemySpriteVariant,
      bonusShip,
      bonusSpawnTimer,
    },
    events,
  };
}
