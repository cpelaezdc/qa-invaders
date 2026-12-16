import questionBankRaw from './data/istqb-k1-questions.json';
import type { IstqbQuestion } from './domain/types';
import { CanvasRenderer } from './renderer/canvasRenderer';
import { GameSessionController } from './renderer/gameSession';
import { InputController } from './renderer/inputController';
import { SoundEngine } from './renderer/soundEngine';

const questionsBank = questionBankRaw as IstqbQuestion[];

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Could not find #game-canvas element.');
  }

  const renderer = new CanvasRenderer(canvas);
  const inputController = new InputController();
  const soundEngine = new SoundEngine();
  const session = new GameSessionController(questionsBank);

  inputController.attach(window, () => {
    soundEngine.unlock();
  });

  let lastTimestamp = performance.now();
  let elapsedTime = 0;

  const frameLoop = (timestamp: number): void => {
    const rawDeltaTime = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    elapsedTime += Math.min(Math.max(0, rawDeltaTime), 0.05);

    if (inputController.consumeMuteToggleRequest()) {
      soundEngine.toggleMute();
    }

    if (
      session.getState().status === 'GAME_OVER' &&
      inputController.consumeRestartRequest()
    ) {
      session.restart();
    }

    const input = inputController.getInputState();
    const { state, events, shakeTimer } = session.step(input, rawDeltaTime);

    soundEngine.playEvents(events);
    renderer.render(state, {
      shakeTimer,
      elapsedTime,
      isMuted: soundEngine.isMuted(),
    });

    window.requestAnimationFrame(frameLoop);
  };

  window.requestAnimationFrame(frameLoop);
}

bootstrap();
