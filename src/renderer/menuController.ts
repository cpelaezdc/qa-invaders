import { MAX_PLAYER_NAME_LENGTH } from '../storage/recordsStorage';

export type AppScreen = 'MENU' | 'PLAYING' | 'NAME_ENTRY' | 'RECORDS' | 'STATS';

export type MenuOption = 'START' | 'RECORDS' | 'STATS';

export type MenuAction =
  | { type: 'NONE' }
  | { type: 'START_GAME' }
  | { type: 'OPEN_RECORDS' }
  | { type: 'OPEN_STATS' }
  | { type: 'SUBMIT_HIGH_SCORE'; name: string; score: number }
  | { type: 'RETURN_TO_MENU' };

export interface MenuKeyEventLike {
  key: string;
  code?: string;
  preventDefault?: () => void;
}

const MENU_OPTIONS: readonly MenuOption[] = ['START', 'RECORDS', 'STATS'];
const ALLOWED_NAME_CHAR = /^[A-Za-z0-9 _-]$/;

/**
 * Keyboard-driven state machine managing application screens, main menu navigation,
 * and arcade Top-20 name entry.
 */
export class MenuController {
  private screen: AppScreen = 'MENU';
  private selectedIndex = 0;
  private playerName = '';
  private pendingScore = 0;

  public getScreen(): AppScreen {
    return this.screen;
  }

  public getSelectedIndex(): number {
    return this.selectedIndex;
  }

  public getSelectedOption(): MenuOption {
    return MENU_OPTIONS[this.selectedIndex];
  }

  public getPlayerName(): string {
    return this.playerName;
  }

  public getPendingScore(): number {
    return this.pendingScore;
  }

  public startPlaying(): void {
    this.screen = 'PLAYING';
  }

  public returnToMenu(): void {
    this.screen = 'MENU';
  }

  public openNameEntry(score: number): void {
    this.screen = 'NAME_ENTRY';
    this.pendingScore = score;
    this.playerName = '';
  }

  public handleKeyDown(event: MenuKeyEventLike): MenuAction {
    if (this.screen === 'MENU') {
      return this.handleMenuKey(event);
    }

    if (this.screen === 'NAME_ENTRY') {
      return this.handleNameEntryKey(event);
    }

    if (this.screen === 'RECORDS' || this.screen === 'STATS') {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault?.();
        this.screen = 'MENU';
        return { type: 'RETURN_TO_MENU' };
      }
      return { type: 'NONE' };
    }

    return { type: 'NONE' };
  }

  private handleMenuKey(event: MenuKeyEventLike): MenuAction {
    const isUp =
      event.key === 'ArrowUp' ||
      event.code === 'ArrowUp' ||
      event.key === 'w' ||
      event.key === 'W' ||
      event.code === 'KeyW';
    const isDown =
      event.key === 'ArrowDown' ||
      event.code === 'ArrowDown' ||
      event.key === 's' ||
      event.key === 'S' ||
      event.code === 'KeyS';

    if (isUp) {
      event.preventDefault?.();
      this.selectedIndex =
        (this.selectedIndex - 1 + MENU_OPTIONS.length) % MENU_OPTIONS.length;
      return { type: 'NONE' };
    }

    if (isDown) {
      event.preventDefault?.();
      this.selectedIndex = (this.selectedIndex + 1) % MENU_OPTIONS.length;
      return { type: 'NONE' };
    }

    if (event.key === 'Enter' || event.code === 'Enter') {
      event.preventDefault?.();
      const option = MENU_OPTIONS[this.selectedIndex];
      if (option === 'START') {
        this.screen = 'PLAYING';
        return { type: 'START_GAME' };
      }
      if (option === 'RECORDS') {
        this.screen = 'RECORDS';
        return { type: 'OPEN_RECORDS' };
      }
      this.screen = 'STATS';
      return { type: 'OPEN_STATS' };
    }

    return { type: 'NONE' };
  }

  private handleNameEntryKey(event: MenuKeyEventLike): MenuAction {
    if (event.key === 'Backspace') {
      event.preventDefault?.();
      this.playerName = this.playerName.slice(0, -1);
      return { type: 'NONE' };
    }

    if (event.key === 'Enter' || event.code === 'Enter') {
      event.preventDefault?.();
      const submittedName = this.playerName.trim() || 'PLAYER';
      const submittedScore = this.pendingScore;
      this.playerName = '';
      this.screen = 'RECORDS';
      return {
        type: 'SUBMIT_HIGH_SCORE',
        name: submittedName,
        score: submittedScore,
      };
    }

    if (event.key === 'Escape' || event.code === 'Escape') {
      event.preventDefault?.();
      this.playerName = '';
      this.screen = 'MENU';
      return { type: 'RETURN_TO_MENU' };
    }

    if (event.key.length === 1 && ALLOWED_NAME_CHAR.test(event.key)) {
      event.preventDefault?.();
      if (this.playerName.length < MAX_PLAYER_NAME_LENGTH) {
        this.playerName += event.key.toUpperCase();
      }
      return { type: 'NONE' };
    }

    return { type: 'NONE' };
  }
}
