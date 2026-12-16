import type { EngineEvent } from '../domain/types';

interface WebkitAudioGlobal {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

/**
 * Pure Web Audio API 8-bit retro sound synthesizer.
 * Safely degrades to a no-op when AudioContext is unavailable (e.g., Node/Vitest).
 */
export class SoundEngine {
  private audioContext: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /**
   * Ensures the AudioContext is created and resumed after a user gesture.
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public playEvents(events: readonly EngineEvent[]): void {
    for (const event of events) {
      this.playEvent(event);
    }
  }

  public playEvent(event: EngineEvent): void {
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    switch (event.type) {
      case 'LASER_FIRED':
        this.playSweep(ctx, 'square', 880, 220, now, 0.08, 0.08);
        break;
      case 'HIT_CORRECT':
        this.playTone(ctx, 'square', 523.25, now, 0.07, 0.09);
        this.playTone(ctx, 'square', 783.99, now + 0.07, 0.1, 0.09);
        break;
      case 'HIT_INCORRECT':
      case 'PLAYER_COLLISION':
        this.playSweep(ctx, 'sawtooth', 170, 85, now, 0.22, 0.12);
        break;
      case 'WAVE_CLEARED':
        this.playArpeggio(ctx, 'square', [523.25, 659.25, 783.99], now, 0.08, 0.09);
        break;
      case 'LEVEL_UP':
        this.playArpeggio(ctx, 'square', [587.33, 739.99, 880, 1174.66], now, 0.09, 0.1);
        break;
      case 'EXTRA_LIFE_GAINED':
        this.playArpeggio(
          ctx,
          'square',
          [659.25, 783.99, 1318.51, 1046.5, 1174.66, 1567.98],
          now,
          0.07,
          0.09
        );
        break;
      case 'GAME_OVER':
        this.playArpeggio(ctx, 'sawtooth', [392, 349.23, 329.63, 261.63], now, 0.16, 0.11);
        break;
      case 'FEEDBACK_TRIGGERED':
        // Visual feedback only; error audio is handled by HIT_INCORRECT.
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.audioContext) {
      return this.audioContext;
    }

    const scope = globalThis as unknown as WebkitAudioGlobal;
    const AudioCtx = scope.AudioContext ?? scope.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }

    try {
      this.audioContext = new AudioCtx();
      return this.audioContext;
    } catch {
      return null;
    }
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    frequency: number,
    startTime: number,
    duration: number,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playSweep(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playArpeggio(
    ctx: AudioContext,
    type: OscillatorType,
    notes: readonly number[],
    startTime: number,
    noteDuration: number,
    volume: number
  ): void {
    notes.forEach((freq, index) => {
      this.playTone(ctx, type, freq, startTime + index * noteDuration, noteDuration, volume);
    });
  }
}
