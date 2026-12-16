import type { Direction } from '../domain/types';

export type PixelMatrix = readonly (readonly number[])[];

/**
 * Original 8x8 pixel-art starfighter matrices oriented in all 4 cardinal directions.
 */
export const PLAYER_SPRITES: Readonly<Record<Direction, PixelMatrix>> = {
  UP: [
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 0, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 0, 0, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1],
  ],
  DOWN: [
    [1, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 0, 0, 1, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 0, 1, 1, 0, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 0, 0, 0],
  ],
  LEFT: [
    [0, 0, 0, 0, 1, 1, 1, 1],
    [0, 0, 0, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 0, 1, 1, 0],
    [0, 0, 0, 1, 1, 1, 0, 0],
    [0, 0, 0, 0, 1, 1, 1, 1],
  ],
  RIGHT: [
    [1, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 1, 1, 1, 0, 0, 0],
    [0, 1, 1, 0, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 1, 1],
    [0, 0, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 0, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 0, 0, 0],
    [1, 1, 1, 1, 0, 0, 0, 0],
  ],
};

/**
 * Four distinct original enemy ship pixel matrices cycled across levels (variants 0..3).
 */
export const ENEMY_SPRITE_MATRICES: readonly PixelMatrix[] = [
  // Variant 0: Angular Scout Drone
  [
    [0, 0, 1, 0, 0, 0, 1, 0, 0],
    [0, 0, 0, 1, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 1, 0, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 0, 0, 1],
  ],
  // Variant 1: Winged Sentinel
  [
    [0, 1, 0, 0, 1, 0, 0, 1, 0],
    [1, 1, 0, 1, 1, 1, 0, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1],
    [0, 1, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 0, 0, 0, 1, 0, 0],
    [0, 1, 0, 0, 0, 0, 0, 1, 0],
  ],
  // Variant 2: Diamond Interceptor
  [
    [0, 0, 0, 0, 1, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 0, 0, 0],
    [0, 0, 1, 0, 1, 0, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 1, 0, 1, 1],
    [0, 0, 1, 1, 0, 1, 1, 0, 0],
    [0, 1, 0, 0, 0, 0, 0, 1, 0],
  ],
  // Variant 3: Twin-Pod Cruiser
  [
    [0, 1, 1, 0, 0, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 1, 0, 1, 1, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 0, 1, 0, 1, 1, 0],
    [0, 1, 0, 1, 1, 1, 0, 1, 0],
    [1, 0, 0, 1, 0, 1, 0, 0, 1],
  ],
];

/**
 * Original 11x5 pixel matrix for the fast-moving 1-UP Bonus Ship.
 */
export const BONUS_SHIP_SPRITE: PixelMatrix = [
  [0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0],
  [0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0],
  [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
];

/**
 * Returns the pixel matrix corresponding to the player's facing direction.
 */
export function getPlayerSprite(direction: Direction): PixelMatrix {
  return PLAYER_SPRITES[direction];
}

/**
 * Returns the enemy pixel matrix for the given level variant, safely wrapping modulo 4.
 */
export function getEnemySprite(variant: number): PixelMatrix {
  const count = ENEMY_SPRITE_MATRICES.length;
  const normalized = ((Math.trunc(variant) % count) + count) % count;
  return ENEMY_SPRITE_MATRICES[normalized];
}

/**
 * Renders a 2D pixel matrix onto a Canvas 2D context with crisp non-smoothed edges.
 */
export function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: PixelMatrix,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string
): void {
  const rows = matrix.length;
  if (rows === 0) return;
  const cols = matrix[0].length;
  if (cols === 0) return;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = color;

  const cellWidth = width / cols;
  const cellHeight = height / rows;

  for (let row = 0; row < rows; row += 1) {
    const line = matrix[row];
    for (let col = 0; col < cols; col += 1) {
      if (line[col] !== 0) {
        ctx.fillRect(
          Math.floor(x + col * cellWidth),
          Math.floor(y + row * cellHeight),
          Math.ceil(cellWidth),
          Math.ceil(cellHeight)
        );
      }
    }
  }
}
