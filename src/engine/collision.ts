import type { Rect } from '../domain/types';

/**
 * Axis-Aligned Bounding Box (AABB) overlap test.
 */
export function checkAABBCollision(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}
