# SPEC_04_ARCADE_RENDERER — 80s Neon Arcade Renderer, Pixel Sprites, Audio & Playable Loop

## 1. Objective
Connect the deterministic simulation engine (`src/engine/`) to an 80s-style retro arcade presentation layer (`index.html`, `src/main.ts`, and `src/renderer/`) using HTML5 `<canvas>`, keyboard controls, original pixel-matrix sprites, and synthesized Web Audio API sound effects—delivering a fully playable browser game while keeping all 35 existing unit tests passing.

## 2. Visual Identity & Copyright Compliance
- **Color Palette (`src/renderer/theme.ts`):**
  - Background: `#000000` (pure black)
  - Primary HUD, borders, and player ship: `#39FF14` (neon green)
  - Secondary highlights & combo accents: `#00F0FF` (cyan) / `#FFB000` (amber)
  - Danger alerts, low-timer warning (`<= 10s`), and wrong-hit feedback: `#FF3131` (neon red)
  - Player laser beam: `#FFFFFF` (pure white)
  - 1-UP Bonus Ship: `#FFD700` / `#39FF14` high-contrast neon
- **Original Pixel Art (`src/renderer/sprites.ts`):**
  - Define 100% original 2D pixel matrices (`number[][]`) in TypeScript code (zero external image files or copyrighted sprites):
    - `PLAYER_SPRITES`: distinct oriented pixel matrices for `'UP'`, `'DOWN'`, `'LEFT'`, and `'RIGHT'`.
    - `ENEMY_SPRITE_MATRICES`: **4 distinct original enemy designs** indexed by `enemySpriteVariant` (`0`, `1`, `2`, `3`) so enemy visuals change on every level.
    - `BONUS_SHIP_SPRITE`: distinct fast drone pixel matrix for the 1-UP Bonus Ship.

## 3. Modules & Responsibilities (`src/renderer/`)
- **`src/renderer/sprites.ts` (Pure & Testable):**
  - Exports `PLAYER_SPRITES`, `ENEMY_SPRITE_MATRICES` (length 4), `BONUS_SHIP_SPRITE`, and pure lookup helpers `getPlayerSprite(direction)` and `getEnemySprite(variant)` (safely wrapping variant index modulo 4).
  - Exports `drawPixelMatrix(ctx, matrix, x, y, width, height, color)` to render crisp pixel art onto `<canvas>` with `imageSmoothingEnabled = false`.
- **`src/renderer/inputController.ts` (Testable Keyboard Mapping):**
  - Maps keyboard events cleanly into `InputState`:
    - Up: `ArrowUp` or `KeyW`
    - Down: `ArrowDown` or `KeyS`
    - Left: `ArrowLeft` or `KeyA`
    - Right: `ArrowRight` or `KeyD`
    - Fire: `Space`
  - Prevents browser default scrolling (`e.preventDefault()`) for `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, and `Space`.
  - Tracks single-press actions (`Enter` to restart when `'GAME_OVER'`, `KeyM` to toggle audio mute).
- **`src/renderer/soundEngine.ts` (Web Audio API Synthesizer):**
  - Synthesizes retro 8-bit oscillator tones with zero external `.mp3`/`.wav` assets for `EngineEvent` types:
    - `LASER_FIRED`: crisp descending square-wave pew
    - `HIT_CORRECT`: ascending dual-tone arcade chime
    - `HIT_INCORRECT` / `PLAYER_COLLISION`: low sawtooth error buzz
    - `WAVE_CLEARED` / `LEVEL_UP`: triumphant 3-note arpeggio
    - `EXTRA_LIFE_GAINED`: classic high-pitched 1-UP melody
    - `GAME_OVER`: descending 4-note cadence
  - Supports `toggleMute()` / `isMuted()` and safely degrades to a no-op if `AudioContext` is unavailable.
- **`src/renderer/canvasRenderer.ts` (HUD, Arena & Effects):**
  - Renders an `800x600` logical `<canvas>` centered on a pure black full-viewport page (`index.html`) with a crisp neon green arcade cabinet border.
  - **Top HUD Bar (`y: 0..42`):** Displays `SCORE`, `COMBO xN`, `LEVEL N (Q/5)`, `TIME: XXs` (blinking/turning `#FF3131` when `<= 10`s), and remaining `LIVES` icons.
  - **ISTQB Question Prompt Bar (`y: 44..72`):** Displays the active `currentQuestion.prompt` wrapped cleanly in readable retro monospace/pixel typography.
  - **Arena Entities:**
    - Renders `BonusShip` (with `1-UP` tag) when active.
    - Renders each active `EnemyShip` using `getEnemySprite(state.enemySpriteVariant)` along with its English ISTQB term label centered beneath the sprite in a high-contrast pill/box so terms never blend into the background.
    - Renders `PlayerShip` using `getPlayerSprite(player.direction)` (flashing every `0.1`s while `invulnerableTimer > 0`).
    - Renders active `LaserBeam` in pure white (`#FFFFFF`) with subtle neon glow.
  - **Bottom Tactical Feedback & Controls Bar (`y: 562..596`):**
    - When `feedbackMessage` is active, displays the neon red/amber alert (`WRONG: <term> — <explanation>`).
    - Otherwise displays controls hint (`ARROWS/WASD: MOVE | SPACE: FIRE | M: MUTE`).
  - **Screen Shake & Game Over Overlay:**
    - Triggers a brief (`0.2`s) subtle canvas shake on `HIT_INCORRECT` or `PLAYER_COLLISION`.
    - When `state.status === 'GAME_OVER'`, renders a retro overlay showing `GAME OVER`, `FINAL SCORE`, `QUESTIONS CLEARED`, `ACCURACY %`, and `PRESS ENTER TO PLAY AGAIN`.
- **`src/main.ts` (Playable Game Loop):**
  - Initializes `GameState` using `createInitialState()` + `startNextWave(state, questionsBank)`.
  - Runs a `requestAnimationFrame` loop clamping `deltaTime` to `<= 0.05`s (preventing tab-switch physics jumps), feeding `updateEngine()`, automatically advancing to `startNextWave()` whenever `WAVE_CLEARED` occurs while still `'PLAYING'`, triggering `SoundEngine` on emitted events, and rendering each frame.

## 4. Acceptance Criteria (Verifiable via Vitest & Build)

- **AC-22 (Original Pixel Sprite Matrices):** `PLAYER_SPRITES` defines valid 2D non-empty matrices for all 4 directions (`UP`, `DOWN`, `LEFT`, `RIGHT`), `ENEMY_SPRITE_MATRICES` defines 4 distinct non-empty matrices for variants `0..3`, and `getEnemySprite(variant)` safely wraps out-of-range indices modulo 4.
- **AC-23 (Keyboard Input Mapping):** `InputController` accurately maps `Arrow*` and `WASD` keys plus `Space` into `InputState` on `keydown`/`keyup`, clears inputs on window `blur`, and calls `preventDefault()` on game keys.
- **AC-24 (Safe Audio Synthesizer Degradation):** `SoundEngine` handles all `EngineEvent` types without throwing when `AudioContext` is absent (Node/headless test environment) and toggles mute state cleanly.
- **AC-25 (Playable Wave Auto-Advance Integration):** Advancing the game session controller on `WAVE_CLEARED` automatically loads the next non-sequential ISTQB K1 wave via `startNextWave()` while preserving `score`, `combo`, `level`, and `lives`.
- **AC-26 (Clean Production Build & Existing Suite Compatibility):** All 35 existing tests from `SPEC_01`–`SPEC_03` plus new `SPEC_04` tests pass in Vitest, `npm run typecheck` passes with 0 errors, and `npm run build` produces a valid browser bundle.