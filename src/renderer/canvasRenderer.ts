import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  QUESTIONS_PER_LEVEL,
} from '../domain/constants';
import type { EnemyShip, GameState, IstqbChapter } from '../domain/types';
import type { HighScoreEntry, PlayerStats } from '../storage/recordsStorage';
import {
  BONUS_SHIP_SPRITE,
  ENEMY_SPRITE_MATRICES,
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
  qualifiesForHighScore?: boolean;
}

const CHAPTER_LABELS: Readonly<Record<IstqbChapter, string>> = {
  1: 'CH 1: FUNDAMENTALS',
  2: 'CH 2: SDLC TESTING',
  3: 'CH 3: STATIC TESTING',
  4: 'CH 4: TEST ANALYSIS',
  5: 'CH 5: TEST MGMT',
  6: 'CH 6: TEST TOOLS',
};

const MENU_LABELS: readonly string[] = [
  'START MISSION',
  'TOP 20 RECORDS',
  'STUDY STATISTICS',
];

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
      this.drawGameOverOverlay(state, options.qualifiesForHighScore ?? false);
    }

    ctx.restore();
  }

  public renderMainMenu(
    selectedIndex: number,
    elapsedTime: number,
    isMuted: boolean
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.drawStarfield();

    // Decorative neon enemy parade
    for (let i = 0; i < ENEMY_SPRITE_MATRICES.length; i += 1) {
      const spriteX = 246 + i * 86;
      const bobY = 92 + Math.round(Math.sin(elapsedTime * 3 + i) * 4);
      drawPixelMatrix(
        ctx,
        ENEMY_SPRITE_MATRICES[i],
        spriteX,
        bobY,
        44,
        34,
        ARCADE_THEME.enemyVariantColors[i]
      );
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Title
    ctx.save();
    ctx.shadowColor = ARCADE_THEME.primary;
    ctx.shadowBlur = 16;
    ctx.font = `bold 54px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText('QA-INVADERS', ARENA_WIDTH / 2, 184);
    ctx.restore();

    ctx.font = `bold 15px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.cyan;
    ctx.fillText('ISTQB CTFL v4.0 K1 ARCADE TRAINER', ARENA_WIDTH / 2, 224);

    // Selectable menu items
    const startY = 304;
    const rowGap = 54;
    const blinkVisible = Math.floor(elapsedTime * 4) % 2 === 0;

    MENU_LABELS.forEach((label, index) => {
      const y = startY + index * rowGap;
      const isSelected = index === selectedIndex;

      if (isSelected) {
        ctx.fillStyle = 'rgba(57, 255, 20, 0.12)';
        ctx.fillRect(230, y - 20, 340, 40);
        ctx.strokeStyle = ARCADE_THEME.primary;
        ctx.lineWidth = 2;
        ctx.strokeRect(230, y - 20, 340, 40);
      }

      ctx.font = `bold 20px ${ARCADE_THEME.fontFamily}`;
      ctx.fillStyle = isSelected ? ARCADE_THEME.primary : ARCADE_THEME.mutedText;
      const prefix = isSelected && blinkVisible ? '> ' : '  ';
      const suffix = isSelected && blinkVisible ? ' <' : '  ';
      ctx.fillText(`${prefix}[ ${label} ]${suffix}`, ARENA_WIDTH / 2, y);
    });

    // Bottom instructions
    ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText(
      `UP/DOWN: SELECT   |   ENTER: CONFIRM   |   M: SFX ${isMuted ? 'OFF' : 'ON'}`,
      ARENA_WIDTH / 2,
      528
    );

    ctx.fillStyle = ARCADE_THEME.mutedText;
    ctx.fillText(
      'SHOOT THE CORRECT ISTQB TERMS  •  AVOID DISTRACTORS  •  HIT 1-UP FOR EXTRA LIFE',
      ARENA_WIDTH / 2,
      556
    );

    ctx.restore();
  }

  public renderRecordsScreen(records: readonly HighScoreEntry[]): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.drawStarfield();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold 28px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText('TOP 20 HALL OF FAME', ARENA_WIDTH / 2, 36);

    // Table header
    const headerY = 72;
    ctx.fillStyle = 'rgba(57, 255, 20, 0.12)';
    ctx.fillRect(50, headerY - 12, 700, 24);

    ctx.font = `bold 13px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.textAlign = 'left';
    ctx.fillText('RANK', 70, headerY);
    ctx.fillText('PILOT NAME', 175, headerY);
    ctx.textAlign = 'right';
    ctx.fillText('SCORE', 530, headerY);
    ctx.fillText('DATE', 725, headerY);

    if (records.length === 0) {
      ctx.textAlign = 'center';
      ctx.font = `bold 16px ${ARCADE_THEME.fontFamily}`;
      ctx.fillStyle = ARCADE_THEME.mutedText;
      ctx.fillText('NO RECORDS YET — COMPLETE A MISSION TO CLAIM #01!', ARENA_WIDTH / 2, 290);
    } else {
      const startY = 100;
      const rowHeight = 22;

      records.slice(0, 20).forEach((entry, index) => {
        const y = startY + index * rowHeight;
        const isTopThree = index < 3;
        ctx.font = `bold 13px ${ARCADE_THEME.fontFamily}`;
        ctx.fillStyle = isTopThree ? ARCADE_THEME.cyan : ARCADE_THEME.labelText;

        ctx.textAlign = 'left';
        ctx.fillText(`#${String(index + 1).padStart(2, '0')}`, 70, y);
        ctx.fillText(entry.name, 175, y);

        ctx.textAlign = 'right';
        ctx.fillStyle = isTopThree ? ARCADE_THEME.amber : ARCADE_THEME.primary;
        ctx.fillText(String(entry.score).padStart(6, '0'), 530, y);

        ctx.fillStyle = ARCADE_THEME.mutedText;
        ctx.fillText(entry.date, 725, y);
      });
    }

    ctx.textAlign = 'center';
    ctx.font = `bold 13px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText('PRESS ENTER OR ESC TO RETURN TO MENU', ARENA_WIDTH / 2, 568);

    ctx.restore();
  }

  public renderStatsScreen(stats: PlayerStats): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.drawStarfield();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold 28px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.cyan;
    ctx.fillText('ISTQB STUDY STATISTICS', ARENA_WIDTH / 2, 40);

    // Summary metrics box
    ctx.strokeStyle = ARCADE_THEME.hudDivider;
    ctx.lineWidth = 1;
    ctx.strokeRect(50, 72, 700, 118);

    const accuracy =
      stats.totalShots > 0
        ? Math.round((stats.totalCorrectHits / stats.totalShots) * 100)
        : 0;

    ctx.font = `bold 15px ${ARCADE_THEME.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText(`MISSIONS PLAYED: ${stats.gamesPlayed}`, 80, 104);
    ctx.fillText(`QUESTIONS CLEARED: ${stats.totalQuestionsCleared}`, 80, 134);
    ctx.fillText(`SHOOTING ACCURACY: ${accuracy}%`, 80, 164);

    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText(`HIGHEST SCORE: ${stats.bestScore}`, 440, 104);
    ctx.fillText(`BEST COMBO STREAK: x${stats.bestCombo}`, 440, 134);
    ctx.fillText(
      `HITS / SHOTS: ${stats.totalCorrectHits} / ${stats.totalShots}`,
      440,
      164
    );

    // Chapter mastery section
    ctx.textAlign = 'center';
    ctx.font = `bold 16px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText('SYLLABUS CHAPTER ACCURACY (CTFL v4.0)', ARENA_WIDTH / 2, 224);

    const chapters: readonly IstqbChapter[] = [1, 2, 3, 4, 5, 6];
    const barX = 290;
    const barWidth = 340;
    const barHeight = 20;

    chapters.forEach((chapter, idx) => {
      const y = 264 + idx * 46;
      const stat = stats.chapterStats[chapter];
      const pct =
        stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;

      ctx.font = `bold 13px ${ARCADE_THEME.fontFamily}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = ARCADE_THEME.labelText;
      ctx.fillText(CHAPTER_LABELS[chapter], 54, y);

      // Bar background
      ctx.fillStyle = '#111A11';
      ctx.fillRect(barX, y - barHeight / 2, barWidth, barHeight);
      ctx.strokeStyle = ARCADE_THEME.hudDivider;
      ctx.strokeRect(barX, y - barHeight / 2, barWidth, barHeight);

      // Fill bar
      if (stat.attempted > 0) {
        ctx.fillStyle =
          pct >= 75
            ? ARCADE_THEME.primary
            : pct >= 50
              ? ARCADE_THEME.amber
              : ARCADE_THEME.danger;
        ctx.fillRect(barX + 1, y - barHeight / 2 + 1, Math.round(((barWidth - 2) * pct) / 100), barHeight - 2);
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = stat.attempted > 0 ? ARCADE_THEME.cyan : ARCADE_THEME.mutedText;
      const summaryLabel =
        stat.attempted > 0 ? `${pct}% (${stat.correct}/${stat.attempted})` : 'N/A';
      ctx.fillText(summaryLabel, 746, y);
    });

    ctx.textAlign = 'center';
    ctx.font = `bold 13px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText('PRESS ENTER OR ESC TO RETURN TO MENU', ARENA_WIDTH / 2, 566);

    ctx.restore();
  }

  public renderNameEntryOverlay(
    score: number,
    playerName: string,
    elapsedTime: number
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.drawStarfield();

    const boxWidth = 520;
    const boxHeight = 290;
    const boxX = (ARENA_WIDTH - boxWidth) / 2;
    const boxY = (ARENA_HEIGHT - boxHeight) / 2;

    ctx.fillStyle = '#050A05';
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    ctx.strokeStyle = ARCADE_THEME.amber;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold 28px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.amber;
    ctx.fillText('NEW TOP 20 RECORD!', ARENA_WIDTH / 2, boxY + 46);

    ctx.font = `bold 18px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText(`SCORE: ${score}`, ARENA_WIDTH / 2, boxY + 88);

    ctx.font = `bold 14px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.cyan;
    ctx.fillText('ENTER YOUR PILOT NAME (MAX 12 CHARS):', ARENA_WIDTH / 2, boxY + 132);

    // Input box
    const inputW = 320;
    const inputH = 44;
    const inputX = (ARENA_WIDTH - inputW) / 2;
    const inputY = boxY + 158;

    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(inputX, inputY, inputW, inputH);
    ctx.strokeStyle = ARCADE_THEME.primary;
    ctx.lineWidth = 2;
    ctx.strokeRect(inputX, inputY, inputW, inputH);

    const cursor = Math.floor(elapsedTime * 3) % 2 === 0 ? '_' : ' ';
    ctx.font = `bold 24px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.labelText;
    ctx.fillText(`${playerName}${cursor}`, ARENA_WIDTH / 2, inputY + inputH / 2 + 1);

    ctx.font = `bold 12px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.mutedText;
    ctx.fillText(
      'ENTER: SAVE RECORD   |   BACKSPACE: DELETE   |   ESC: CANCEL',
      ARENA_WIDTH / 2,
      boxY + 250
    );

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

  private drawGameOverOverlay(
    state: GameState,
    qualifiesForHighScore: boolean
  ): void {
    const ctx = this.ctx;

    ctx.fillStyle = ARCADE_THEME.overlayBackdrop;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    const boxWidth = 480;
    const boxHeight = 266;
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
    ctx.fillText('GAME OVER', ARENA_WIDTH / 2, boxY + 46);

    const accuracy =
      state.totalShots > 0
        ? Math.round((state.correctHits / state.totalShots) * 100)
        : 0;

    ctx.font = `bold 16px ${ARCADE_THEME.fontFamily}`;
    ctx.fillStyle = ARCADE_THEME.primary;
    ctx.fillText(`FINAL SCORE: ${state.score}`, ARENA_WIDTH / 2, boxY + 100);
    ctx.fillText(
      `QUESTIONS CLEARED: ${state.questionsAnswered}`,
      ARENA_WIDTH / 2,
      boxY + 130
    );
    ctx.fillText(`ACCURACY: ${accuracy}%`, ARENA_WIDTH / 2, boxY + 160);

    ctx.font = `bold 14px ${ARCADE_THEME.fontFamily}`;
    if (qualifiesForHighScore) {
      ctx.fillStyle = ARCADE_THEME.amber;
      ctx.fillText('NEW TOP 20 SCORE! PRESS ENTER TO SAVE', ARENA_WIDTH / 2, boxY + 206);
      ctx.fillStyle = ARCADE_THEME.mutedText;
      ctx.fillText('PRESS ESC FOR MAIN MENU', ARENA_WIDTH / 2, boxY + 234);
    } else {
      ctx.fillStyle = ARCADE_THEME.amber;
      ctx.fillText('PRESS ENTER TO PLAY AGAIN', ARENA_WIDTH / 2, boxY + 206);
      ctx.fillStyle = ARCADE_THEME.mutedText;
      ctx.fillText('PRESS ESC FOR MAIN MENU', ARENA_WIDTH / 2, boxY + 234);
    }
  }
}
