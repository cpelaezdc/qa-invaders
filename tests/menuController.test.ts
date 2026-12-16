import { describe, expect, it, vi } from 'vitest';
import { MenuController } from '../src/renderer/menuController';

describe('Keyboard Menu & Name Entry Controller (SPEC_05 — AC-31)', () => {
  it('cycles main menu options cleanly with ArrowUp/ArrowDown and transitions between screens on Enter/Escape', () => {
    const menu = new MenuController();

    expect(menu.getScreen()).toBe('MENU');
    expect(menu.getSelectedIndex()).toBe(0);
    expect(menu.getSelectedOption()).toBe('START');

    const preventDown = vi.fn();
    menu.handleKeyDown({ key: 'ArrowDown', code: 'ArrowDown', preventDefault: preventDown });
    expect(preventDown).toHaveBeenCalledTimes(1);
    expect(menu.getSelectedIndex()).toBe(1);
    expect(menu.getSelectedOption()).toBe('RECORDS');

    menu.handleKeyDown({ key: 'ArrowDown', code: 'ArrowDown' });
    expect(menu.getSelectedIndex()).toBe(2);
    expect(menu.getSelectedOption()).toBe('STATS');

    // Wraps from 2 back to 0
    menu.handleKeyDown({ key: 'ArrowDown', code: 'ArrowDown' });
    expect(menu.getSelectedIndex()).toBe(0);

    // Wraps from 0 back to 2 on ArrowUp
    menu.handleKeyDown({ key: 'ArrowUp', code: 'ArrowUp' });
    expect(menu.getSelectedIndex()).toBe(2);

    // Confirm STATS
    const openStatsAction = menu.handleKeyDown({ key: 'Enter', code: 'Enter' });
    expect(openStatsAction).toEqual({ type: 'OPEN_STATS' });
    expect(menu.getScreen()).toBe('STATS');

    // Return to MENU via Escape
    const backFromStats = menu.handleKeyDown({ key: 'Escape', code: 'Escape' });
    expect(backFromStats).toEqual({ type: 'RETURN_TO_MENU' });
    expect(menu.getScreen()).toBe('MENU');

    // Navigate to RECORDS and confirm
    menu.handleKeyDown({ key: 'w', code: 'KeyW' }); // 2 -> 1
    expect(menu.getSelectedOption()).toBe('RECORDS');
    const openRecordsAction = menu.handleKeyDown({ key: 'Enter', code: 'Enter' });
    expect(openRecordsAction).toEqual({ type: 'OPEN_RECORDS' });
    expect(menu.getScreen()).toBe('RECORDS');

    // Return to MENU via Enter
    const backFromRecords = menu.handleKeyDown({ key: 'Enter', code: 'Enter' });
    expect(backFromRecords).toEqual({ type: 'RETURN_TO_MENU' });
    expect(menu.getScreen()).toBe('MENU');

    // Navigate to START and confirm
    menu.handleKeyDown({ key: 'ArrowUp', code: 'ArrowUp' }); // 1 -> 0
    const startAction = menu.handleKeyDown({ key: 'Enter', code: 'Enter' });
    expect(startAction).toEqual({ type: 'START_GAME' });
    expect(menu.getScreen()).toBe('PLAYING');
  });

  it('handles character typing, Backspace, 12-char limit, and Enter submission during NAME_ENTRY', () => {
    const menu = new MenuController();
    menu.openNameEntry(1850);

    expect(menu.getScreen()).toBe('NAME_ENTRY');
    expect(menu.getPendingScore()).toBe(1850);
    expect(menu.getPlayerName()).toBe('');

    // Type allowed characters (lowercased input is uppercased)
    menu.handleKeyDown({ key: 'q' });
    menu.handleKeyDown({ key: 'a' });
    menu.handleKeyDown({ key: '-' });
    menu.handleKeyDown({ key: '1' });
    menu.handleKeyDown({ key: '!' }); // disallowed -> ignored
    expect(menu.getPlayerName()).toBe('QA-1');

    // Backspace removes last character
    menu.handleKeyDown({ key: 'Backspace' });
    expect(menu.getPlayerName()).toBe('QA-');

    // Enforce 12-character maximum
    for (const ch of 'PRO_TESTER_999') {
      menu.handleKeyDown({ key: ch });
    }
    expect(menu.getPlayerName()).toBe('QA-PRO_TESTE');
    expect(menu.getPlayerName()).toHaveLength(12);

    // Submit on Enter -> emits SUBMIT_HIGH_SCORE and switches to RECORDS
    const submitAction = menu.handleKeyDown({ key: 'Enter', code: 'Enter' });
    expect(submitAction).toEqual({
      type: 'SUBMIT_HIGH_SCORE',
      name: 'QA-PRO_TESTE',
      score: 1850,
    });
    expect(menu.getScreen()).toBe('RECORDS');
  });
});
