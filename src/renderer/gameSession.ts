import type {
  EngineEvent,
  GameState,
  InputState,
  IstqbQuestion,
} from '../domain/types';
import { createInitialState, updateEngine } from '../engine/coreEngine';
import { startNextWave } from '../engine/levelEngine';

const MAX_DELTA_TIME = 0.05;
const SCREEN_SHAKE_DURATION = 0.2;

export interface SessionStepResult {
  state: GameState;
  events: EngineEvent[];
  shakeTimer: number;
}

/**
 * Orchestrates the playable game session: clamps frame deltaTime, steps the core
 * simulation, triggers screen shake on negative hits, and automatically advances
 * to the next ISTQB wave whenever WAVE_CLEARED occurs while PLAYING.
 */
export class GameSessionController {
  private state: GameState;
  private readonly bank: readonly IstqbQuestion[];
  private readonly rng: () => number;
  private shakeTimer = 0;

  constructor(bank: readonly IstqbQuestion[], rng: () => number = Math.random) {
    this.bank = bank;
    this.rng = rng;
    this.state = startNextWave(createInitialState(), this.bank, this.rng);
  }

  public getState(): GameState {
    return this.state;
  }

  public setState(nextState: GameState): void {
    this.state = nextState;
  }

  public getShakeTimer(): number {
    return this.shakeTimer;
  }

  public restart(): GameState {
    this.shakeTimer = 0;
    this.state = startNextWave(createInitialState(), this.bank, this.rng);
    return this.state;
  }

  public step(input: InputState, rawDeltaTime: number): SessionStepResult {
    const deltaTime = Math.min(Math.max(0, rawDeltaTime), MAX_DELTA_TIME);
    this.shakeTimer = Math.max(0, this.shakeTimer - deltaTime);

    const result = updateEngine(this.state, input, deltaTime);
    let nextState = result.state;

    const triggeredDamage = result.events.some(
      (event) => event.type === 'HIT_INCORRECT' || event.type === 'PLAYER_COLLISION'
    );
    if (triggeredDamage) {
      this.shakeTimer = SCREEN_SHAKE_DURATION;
    }

    const waveCleared = result.events.some((event) => event.type === 'WAVE_CLEARED');
    if (waveCleared && nextState.status === 'PLAYING') {
      nextState = startNextWave(nextState, this.bank, this.rng);
    }

    this.state = nextState;

    return {
      state: this.state,
      events: result.events,
      shakeTimer: this.shakeTimer,
    };
  }
}
