import questionBankRaw from './data/istqb-k1-questions.json';
import type { IstqbChapter, IstqbQuestion } from './domain/types';
import { CanvasRenderer } from './renderer/canvasRenderer';
import { GameSessionController } from './renderer/gameSession';
import { InputController } from './renderer/inputController';
import { MenuController } from './renderer/menuController';
import { SoundEngine } from './renderer/soundEngine';
import {
  addHighScore,
  isHighScore,
  loadHighScores,
  loadPlayerStats,
  recordGameStats,
} from './storage/recordsStorage';

const questionsBank = questionBankRaw as IstqbQuestion[];

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Could not find #game-canvas element.');
  }

  const renderer = new CanvasRenderer(canvas);
  const inputController = new InputController();
  const menuController = new MenuController();
  const soundEngine = new SoundEngine();
  const session = new GameSessionController(questionsBank);

  let highScores = loadHighScores();
  let playerStats = loadPlayerStats();

  // Per-run telemetry for Study Statistics
  let maxComboReached = 1;
  let chapterResults: Array<{ chapter: IstqbChapter; correct: boolean }> = [];
  let statsRecordedForRun = false;

  const startFreshRun = (): void => {
    maxComboReached = 1;
    chapterResults = [];
    statsRecordedForRun = false;
    inputController.handleBlur();
    session.restart();
  };

  window.addEventListener('keydown', (event: KeyboardEvent) => {
    soundEngine.unlock();

    const screen = menuController.getScreen();

    // Route keyboard events exclusively to MenuController whenever not actively PLAYING
    if (screen !== 'PLAYING') {
      if (screen !== 'NAME_ENTRY' && event.code === 'KeyM') {
        soundEngine.toggleMute();
        return;
      }

      const action = menuController.handleKeyDown(event);
      switch (action.type) {
        case 'START_GAME':
          startFreshRun();
          break;
        case 'OPEN_RECORDS':
          highScores = loadHighScores();
          break;
        case 'OPEN_STATS':
          playerStats = loadPlayerStats();
          break;
        case 'SUBMIT_HIGH_SCORE':
          highScores = addHighScore({ name: action.name, score: action.score });
          break;
        case 'RETURN_TO_MENU':
          inputController.handleBlur();
          break;
        case 'NONE':
          break;
      }
      return;
    }

    // Active PLAYING screen
    const currentState = session.getState();
    if (currentState.status === 'GAME_OVER') {
      if (event.code === 'Enter') {
        event.preventDefault();
        if (isHighScore(currentState.score, highScores)) {
          inputController.handleBlur();
          menuController.openNameEntry(currentState.score);
        } else {
          startFreshRun();
        }
      } else if (event.code === 'Escape') {
        event.preventDefault();
        inputController.handleBlur();
        menuController.returnToMenu();
      }
      return;
    }

    if (event.code === 'Escape') {
      event.preventDefault();
      inputController.handleBlur();
      menuController.returnToMenu();
      return;
    }

    inputController.handleKeyDown(event);
  });

  window.addEventListener('keyup', (event: KeyboardEvent) => {
    inputController.handleKeyUp(event);
  });

  window.addEventListener('blur', () => {
    inputController.handleBlur();
  });

  let lastTimestamp = performance.now();
  let elapsedTime = 0;

  const frameLoop = (timestamp: number): void => {
    const rawDeltaTime = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    elapsedTime += Math.min(Math.max(0, rawDeltaTime), 0.05);

    const screen = menuController.getScreen();

    if (screen === 'PLAYING') {
      if (inputController.consumeMuteToggleRequest()) {
        soundEngine.toggleMute();
      }

      const activeChapter = session.getState().currentQuestion?.chapter;
      const input = inputController.getInputState();
      const { state, events, shakeTimer } = session.step(input, rawDeltaTime);

      if (state.combo > maxComboReached) {
        maxComboReached = state.combo;
      }

      if (activeChapter !== undefined) {
        for (const event of events) {
          if (event.type === 'HIT_CORRECT') {
            chapterResults.push({ chapter: activeChapter, correct: true });
          } else if (event.type === 'HIT_INCORRECT') {
            chapterResults.push({ chapter: activeChapter, correct: false });
          }
        }
      }

      soundEngine.playEvents(events);

      if (state.status === 'GAME_OVER' && !statsRecordedForRun) {
        statsRecordedForRun = true;
        inputController.handleBlur();
        playerStats = recordGameStats({
          score: state.score,
          questionsCleared: state.questionsAnswered,
          totalShots: state.totalShots,
          correctHits: state.correctHits,
          maxComboReached,
          chapterResults,
        });
        highScores = loadHighScores();
      }

      renderer.render(state, {
        shakeTimer,
        elapsedTime,
        isMuted: soundEngine.isMuted(),
        qualifiesForHighScore:
          state.status === 'GAME_OVER' && isHighScore(state.score, highScores),
      });
    } else if (screen === 'MENU') {
      renderer.renderMainMenu(
        menuController.getSelectedIndex(),
        elapsedTime,
        soundEngine.isMuted()
      );
    } else if (screen === 'RECORDS') {
      renderer.renderRecordsScreen(highScores);
    } else if (screen === 'STATS') {
      renderer.renderStatsScreen(playerStats);
    } else if (screen === 'NAME_ENTRY') {
      renderer.renderNameEntryOverlay(
        menuController.getPendingScore(),
        menuController.getPlayerName(),
        elapsedTime
      );
    }

    window.requestAnimationFrame(frameLoop);
  };

  window.requestAnimationFrame(frameLoop);
}

bootstrap();
