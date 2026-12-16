import type { InputState } from '../domain/types';

export interface KeyEventLike {
  code: string;
  preventDefault?: () => void;
}

const PREVENT_DEFAULT_CODES = new Set<string>([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

/**
 * Maps browser keyboard events into deterministic InputState snapshots
 * and single-press control actions (Enter to restart, KeyM to mute).
 */
export class InputController {
  private readonly pressedCodes = new Set<string>();
  private restartRequested = false;
  private muteToggleRequested = false;
  private onFirstInteraction?: () => void;

  private readonly boundKeyDown = (event: KeyboardEvent): void => {
    this.handleKeyDown(event);
  };

  private readonly boundKeyUp = (event: KeyboardEvent): void => {
    this.handleKeyUp(event);
  };

  private readonly boundBlur = (): void => {
    this.handleBlur();
  };

  public attach(target: Window, onFirstInteraction?: () => void): void {
    this.onFirstInteraction = onFirstInteraction;
    target.addEventListener('keydown', this.boundKeyDown);
    target.addEventListener('keyup', this.boundKeyUp);
    target.addEventListener('blur', this.boundBlur);
  }

  public detach(target: Window): void {
    target.removeEventListener('keydown', this.boundKeyDown);
    target.removeEventListener('keyup', this.boundKeyUp);
    target.removeEventListener('blur', this.boundBlur);
  }

  public handleKeyDown(event: KeyEventLike): void {
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault?.();
    }

    if (this.onFirstInteraction) {
      this.onFirstInteraction();
    }

    const wasPressed = this.pressedCodes.has(event.code);
    this.pressedCodes.add(event.code);

    if (!wasPressed) {
      if (event.code === 'Enter') {
        this.restartRequested = true;
      } else if (event.code === 'KeyM') {
        this.muteToggleRequested = true;
      }
    }
  }

  public handleKeyUp(event: KeyEventLike): void {
    this.pressedCodes.delete(event.code);
  }

  public handleBlur(): void {
    this.pressedCodes.clear();
  }

  public getInputState(): InputState {
    return {
      up: this.pressedCodes.has('ArrowUp') || this.pressedCodes.has('KeyW'),
      down: this.pressedCodes.has('ArrowDown') || this.pressedCodes.has('KeyS'),
      left: this.pressedCodes.has('ArrowLeft') || this.pressedCodes.has('KeyA'),
      right: this.pressedCodes.has('ArrowRight') || this.pressedCodes.has('KeyD'),
      fire: this.pressedCodes.has('Space'),
    };
  }

  public consumeRestartRequest(): boolean {
    const requested = this.restartRequested;
    this.restartRequested = false;
    return requested;
  }

  public consumeMuteToggleRequest(): boolean {
    const requested = this.muteToggleRequested;
    this.muteToggleRequested = false;
    return requested;
  }
}
