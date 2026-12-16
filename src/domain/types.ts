export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameStatus = 'MENU' | 'PLAYING' | 'GAME_OVER';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlayerShip extends Rect {
  direction: Direction;
  lives: number;
  invulnerableTimer: number;
}

export interface LaserBeam extends Rect {
  direction: Direction;
  active: boolean;
}

export interface EnemyShip extends Rect {
  id: string;
  term: string;
  isCorrect: boolean;
  vx: number;
  vy: number;
  active: boolean;
}

export type EngineEvent =
  | { type: 'LASER_FIRED' }
  | { type: 'HIT_CORRECT'; enemyId: string; term: string }
  | { type: 'HIT_INCORRECT'; enemyId: string; term: string }
  | { type: 'PLAYER_COLLISION'; enemyId: string }
  | { type: 'GAME_OVER' };

export interface GameState {
  status: GameStatus;
  player: PlayerShip;
  laser: LaserBeam | null;
  enemies: EnemyShip[];
}

export interface EngineUpdateResult {
  state: GameState;
  events: EngineEvent[];
}
