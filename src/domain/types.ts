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

export type IstqbChapter = 1 | 2 | 3 | 4 | 5 | 6;

export interface DistractorOption {
  term: string;
  explanation: string;
}

export interface IstqbQuestion {
  id: string;
  chapter: IstqbChapter;
  kLevel: 'K1';
  prompt: string;
  correctTerms: string[];
  distractors: DistractorOption[];
}

export interface EnemyShip extends Rect {
  id: string;
  term: string;
  isCorrect: boolean;
  explanation?: string;
  vx: number;
  vy: number;
  active: boolean;
}

export interface BonusShip extends Rect {
  vx: number;
  active: boolean;
}

export type EngineEvent =
  | { type: 'LASER_FIRED' }
  | { type: 'HIT_CORRECT'; enemyId: string; term: string; timeBonus?: number }
  | { type: 'HIT_INCORRECT'; enemyId: string; term: string }
  | { type: 'PLAYER_COLLISION'; enemyId: string }
  | { type: 'WAVE_CLEARED'; questionId: string; scoreAwarded: number }
  | { type: 'FEEDBACK_TRIGGERED'; message: string }
  | { type: 'LEVEL_UP'; newLevel: number; spriteVariant: number }
  | { type: 'EXTRA_LIFE_GAINED'; lives: number; points: number; timeBonus?: number }
  | { type: 'GAME_OVER' };

export interface GameState {
  status: GameStatus;
  player: PlayerShip;
  laser: LaserBeam | null;
  enemies: EnemyShip[];
  score: number;
  combo: number;
  questionsAnswered: number;
  totalShots: number;
  correctHits: number;
  currentQuestion: IstqbQuestion | null;
  usedQuestionIds: string[];
  feedbackMessage: string | null;
  feedbackTimer: number;
  waveScore?: number;
  level: number;
  levelQuestionsCompleted: number;
  levelTimer: number;
  enemySpriteVariant: number;
  bonusShip: BonusShip | null;
  bonusSpawnTimer: number;
}

export interface EngineUpdateResult {
  state: GameState;
  events: EngineEvent[];
}
