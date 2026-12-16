import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  QUESTIONS_PER_LEVEL,
} from '../domain/constants';
import type { EnemyShip, GameState } from '../domain/types';
import {
  BONUS_SHIP_SPRITE,
  PLAYER_SPRITES,
  drawPixelMatrix,
  getEnemySprite,
  getPlayerSprite,
} from './sprites';
import { ARCADE_THEME } from './theme';

export interface RenderOptions {
  shakeTimer: number;
  elapsedTime: number;
  isMuted: boolean;
}

const STARFIELD: ReadonlyArray<{ x: number; y: number; size: number }> = [
  { x: 48, y: 112, size: 1 },
  { x: 132, y: 184, size: 2 },
  { x: 215, y: 98, size: 1 },
  { x: 294, y: 270, size: 1 },
  { x: 376, y: 146, size: 2 },
  { x: 462, y: 312, size: 1 },
  { x: 540, y: 120, size: 1 },
  { x: 628, y: 224, size: 2 },
  { x: 712, y: 164, size: 1 },
  { x: 760, y: 340, size: 1 },
  { x: 88, y: 410, size: 1 },
  { x: 196, y: 468, size: 2 },
  { x: 320, y: 432, size: 1 },
  { x: 492, y: 484, size: 1 },
  { x: 644, y: 420, size: 2 },
  { x: 742, y: 504, size: 1 },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        if (lines.length === maxLines) {
          return lines;
        }
      }
      currentLine = word;
    }
  }

  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  return lines;
}

/**
 * HTML5 Canvas 2D retro arcade renderer for QA-INVADERS.
 */
export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context.');
    }
    canvas.width = ARENA_WIDTH;
    canvas.height = ARENA_HEIGHT;
    this.ctx = ctx;
  }

  public render(state: GameState, options: RenderOptions): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Pure black background
    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Apply subtle screen shake on negative hits/collisions
    if (options.shakeTimer > 0) {
      const intensity = 4 * (options.shakeTimer / 0.2);
      const offsetX = Math.round(Math.sin(options.elapsedTime * 75) * intensity);
      const offsetY = Math.round(Math.cos(options.elapsedTime * 60) * intensity);
      ctx.translate(offsetX, offsetY);
    }

    this.drawStarfield();
    this.drawTopHud(state, options);
    this.drawQuestionBar(state);
    this.drawBonusShip(state);
    this.drawEnemies(state);
    this.drawLaser(state);
    this.drawPlayer(state);
    this.drawBottomBar(state);

    if (state.status === 'GAME_OVER') {
      this.drawGameOverOverlay(state);
    }

    ctx.restore();
  }

  private drawStarfield(): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(57, 255, 20, 0.22)';
    for (const star of STARFIELD) {
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
  }

  private drawTopHud(state: GameState, options: RenderOptions): void {
    const ctx = this.ctx;

    ctx.fillStyle = '#050A05';
    ctx.fillRect(0, 0, ARENA_WIDTH, 42);

    ctx.strokeStyle = ARCADE_THEME.hudDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 42.5);
    ctx.lineTo(ARENA_WIDTH, 42.5);
    ctx.stroke();

    ctx.font = `bold 14px ${ARCADE_THEME.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // SCORE
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 14, 21);

    // COMBO
    ctx.fillStyle = state.combo > 1 ? ARCADE_THEME.cyan : ARCADE_THEME.mutedText;
    ctx.fillText(`COMBO x${state.combo}`, 168, 21);

    // LEVEL
    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText(
      `LVL ${state.level} (${state.levelQuestionsCompleted}/${QUESTIONS_PER_LEVEL})`,
      284,
      21
    );

    // TIMER (turns red and blinks when <= 10s)
    const remainingSeconds = Math.ceil(state.levelTimer);
    const isLowTime = state.levelTimer <= 10;
    const blinkHidden = isLowTime && Math.floor(options.elapsedTime * 6) % 2 === 0;
    if (!blinkHidden) {
      ctx.fillStyle = isLowTime ? ARCADE_THEME.danger : ARCADE_THEME.primary;
      ctx.fillText(`TIME ${String(remainingSeconds).padStart(2, '0')}s`, 438, 21);
    }

    // MUTE BADGE
    ctx.fillStyle = options.isMuted ? ARCADE_THEME.danger : ARCADE_THEME.mutedText;
    ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
    ctx.fillText(options.isMuted ? 'SFX:OFF' : 'SFX:ON', 550, 21);

    // LIVES ICONS
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText('LIVES', 622, 21);
    for (let i = 0; i < state.player.lives; i += 1) {
      drawPixelMatrix(
        ctx,
        PLAYER_SPRITES.UP,
        674 + i * 22,
        12,
        16,
        16,
        ARCADE_THEME.primary
      );
    }
  }

  private drawQuestionBar(state: GameState): void {
    const ctx = this.ctx;

    ctx.fillStyle = 'rgba(0, 18, 8, 0.92)';
    ctx.fillRect(0, 43, ARENA_WIDTH, 30);

    ctx.strokeStyle = ARCADE_THEME.hudDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 73.5);
    ctx.lineTo(ARENA_WIDTH, 73.5);
    ctx.stroke();

    if (!state.currentQuestion) return;

    const prefix = `[CH ${state.currentQuestion.chapter}] `;
    const fullPrompt = `${prefix}${state.currentQuestion.prompt}`;

    ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ARCADE_THEME.labelText;

    const lines = wrapText(ctx, fullPrompt, ARENA_WIDTH - 24, 2);
    if (lines.length === 1) {
      ctx.fillText(lines[0], ARENA_WIDTH / 2, 58);
    } else if (lines.length >= 2) {
      ctx.fillText(lines[0], ARENA_WIDTH / 2, 52);
      ctx.fillText(lines[1], ARENA_WIDTH / 2, 65);
    }
  }

  private drawBonusShip(state: GameState): void {
    const bonus = state.bonusShip;
    if (!bonus || !bonus.active) return;

    const ctx = this.ctx;
    drawPixelMatrix(
      ctx,
      BONUS_SHIP_SPRITE,
      bonus.x,
      bonus.y,
      bonus.width,
      bonus.height,
      ARCADE_THEME.bonusPrimary
    );

    ctx.font = `bold 10px ${ARCADE_THEME.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = ARCADE_THEME.bonusAccent;
    ctx.fillText('1-UP', bonus.x + bonus.width / 2, bonus.y + bonus.height + 2);
  }

  private drawEnemies(state: GameState): void {
    const sprite = getEnemySprite(state.enemySpriteVariant);
    const variantColor =
      ARCADE_THEME.enemyVariantColors[
        ((state.enemySpriteVariant % ARCADE_THEME.enemyVariantColors.length) +
          ARCADE_THEME.enemyVariantColors.length) %
          ARCADE_THEME.enemyVariantColors.length
      ];

    for (const enemy of state.enemies) {
      if (!enemy.active) continue;
      this.drawEnemyShip(enemy, sprite, variantColor);
    }
  }

  private drawEnemyShip(
    enemy: EnemyShip,
    sprite: ReturnType<typeof getEnemySprite>,
    color: string
  ): void {
    const ctx = this.ctx;

    drawPixelMatrix(ctx, sprite, enemy.x, enemy.y, enemy.width, enemy.height, color);

    // High-contrast term pill beneath the sprite
    ctx.font = `bold 11px ${ARCADE_THEME.fontFamily}`;
    const textWidth = ctx.measureText(enemy.term).width;
    const padX = 6;
    const pillWidth = Math.ceil(textWidth + padX * 2);
    const pillHeight = 16;

    let pillX = Math.round(enemy.x + enemy.width / 2 - pillWidth / 2);
    pillX = Math.max(4, Math.min(ARENA_WIDTH - pillWidth - 4, pillX));
    const pillY = Math.round(enemy.y + enemy.height + 4);

    ctx.fillStyle = ARCADE_THEME.labelBackground;
    ctx.fillRect(pillX, pillY, pillWidth, pillHeight);

    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillWidth - 1, pillHeight - 1);

    ctx.fillStyle = ARCADE_THEME.labelText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(enemy.term, pillX + pillWidth / 2, pillY + pillHeight / 2 + 0.5);
  }

  private drawPlayer(state: GameState): void {
    const { player } = state;

    // Flash every 0.1s while invulnerable
    if (player.invulnerableTimer > 0) {
      const flashPhase = Math.floor(player.invulnerableTimer / 0.1) % 2;
      if (flashPhase === 0) {
        return;
      }
    }

    const sprite = getPlayerSprite(player.direction);
    drawPixelMatrix(
      this.ctx,
      sprite,
      player.x,
      player.y,
      player.width,
      player.height,
      ARCADE_THEME.primary
    );
  }

  private drawLaser(state: GameState): void {
    const laser = state.laser;
    if (!laser || !laser.active) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = ARCADE_THEME.laser;
    ctx.shadowBlur = 10;
    ctx.fillStyle = ARCADE_THEME.laser;
    ctx.fillRect(
      Math.round(laser.x),
      Math.round(laser.y),
      laser.width,
      laser.height
    );
    ctx.restore();
  }

  private drawBottomBar(state: GameState): void {
    const ctx = this.ctx;
    const barY = 562;
    const barHeight = 36;

    ctx.fillStyle = '#050A05';
    ctx.fillRect(0, barY, ARENA_WIDTH, barHeight);

    ctx.strokeStyle = state.feedbackMessage
      ? ARCADE_THEME.danger
      : ARCADE_THEME.hudDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barY + 0.5);
    ctx.lineTo(ARENA_WIDTH, barY + 0.5);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (state.feedbackMessage) {
      ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
      ctx.fillStyle = ARCADE_THEME.danger;
      const lines = wrapText(ctx, state.feedbackMessage, ARENA_WIDTH - 24, 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0], ARENA_WIDTH / 2, barY + barHeight / 2);
      } else {
        ctx.fillText(lines[0], ARENA_WIDTH / 2, barY + 12);
        ctx.fillText(lines[1], ARENA_WIDTH / 2, barY + 25);
      }
    } else {
      ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
      ctx.fillStyle = ARCADE_THEME.mutedText;
      ctx.fillText(
        'ARROWS / WASD: MOVE   |   SPACE: FIRE   |   M: MUTE',
        ARENA_WIDTH / 2,
        barY + barHeight / 2
      );
    }
  }

  private drawGameOverOverlay(state: GameState): void {
    const ctx = this.ctx;

    ctx.fillStyle = ARCADE_THEME.overlayBackdrop;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    const boxWidth = 460;
    const boxHeight = 250;
    const boxX = (ARENA_WIDTH - boxWidth) / 2;
    const boxY = (ARENA_HEIGHT - boxHeight) / 2;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

    ctx.strokeStyle = ARCADE_THEME.danger;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold 34px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.danger;
    ctx.fillText('GAME OVER', ARENA_WIDTH / 2, boxY + 48);

    const accuracy =
      state.totalShots > 0
        ? Math.round((state.correctHits / state.totalShots) * 100)
        : 0;

    ctx.font = `bold 16px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText(`FINAL SCORE: ${state.score}`, ARENA_WIDTH / 2, boxY + 104);
    ctx.fillText(
      `QUESTIONS CLEARED: ${state.questionsAnswered}`,
      ARENA_WIDTH / 2,
      boxY + 134
    );
    ctx.fillText(`ACCURACY: ${accuracy}%`, ARENA_WIDTH / 2, boxY + 164);

    ctx.font = `bold 15px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', ARENA_WIDTH / 2, boxY + 214);
  }
}
