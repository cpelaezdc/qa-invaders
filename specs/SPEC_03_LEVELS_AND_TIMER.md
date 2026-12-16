# SPEC_03_LEVELS_AND_TIMER — Level Progression, Countdown Timer & Bonus 1-UP Ship

## 1. Objective
Extend the deterministic simulation engine (`src/domain/` and `src/engine/`) with multi-level progression (5 questions per level), per-level countdown timer pressure, progressive enemy speed scaling, per-level enemy visual variant indexing, and a fast-moving special **1-UP Bonus Ship** that grants an extra life when shot—while preserving 100% compatibility with all 26 existing tests from `SPEC_01` and `SPEC_02`.

## 2. Constants (`src/domain/constants.ts`)
- **Level Progression:**
  - `INITIAL_LEVEL = 1`
  - `QUESTIONS_PER_LEVEL = 5`
  - `LEVEL_SPEED_INCREMENT = 0.2` (Level 1 = `1.0x`, Level 2 = `1.2x`, Level 3 = `1.4x`, etc.)
  - `ENEMY_SPRITE_VARIANTS = 4` (cycles `0..3` across levels so ship graphics change every level)
- **Countdown Timer:**
  - `LEVEL_BASE_TIME = 60` seconds
  - `LEVEL_TIME_DECREMENT = 2` seconds per level
  - `MIN_LEVEL_TIME = 40` seconds
  - `MAX_LEVEL_TIME = 90` seconds
  - `COMBO_TIME_BONUS = 2` seconds added on `WAVE_CLEARED` when `combo > 1`
- **Fast 1-UP Bonus Ship:**
  - `BONUS_SHIP_WIDTH = 32`
  - `BONUS_SHIP_HEIGHT = 20`
  - `BONUS_SHIP_Y = 44`
  - `BONUS_SHIP_SPEED = 260` px/s (significantly faster than base enemy speed)
  - `BONUS_SHIP_POINTS = 250`
  - `BONUS_SPAWN_INTERVAL = 18` seconds

## 3. Domain Model Extensions (`src/domain/types.ts`)
- `BonusShip`:
  - `{ x: number; y: number; width: number; height: number; vx: number; active: boolean }`
- Extend `GameState` (initialized in `createInitialState()`):
  - `level: number` (default `1`)
  - `levelQuestionsCompleted: number` (default `0`)
  - `levelTimer: number` (default `LEVEL_BASE_TIME = 60`)
  - `enemySpriteVariant: number` (default `0`)
  - `bonusShip: BonusShip | null` (default `null`)
  - `bonusSpawnTimer: number` (default `BONUS_SPAWN_INTERVAL = 18`)
- Extend `EngineEvent`:
  - `{ type: 'LEVEL_UP'; newLevel: number; spriteVariant: number }`
  - `{ type: 'EXTRA_LIFE_GAINED'; lives: number; points: number }`

## 4. Level, Timer & Bonus Ship Mechanics (`src/engine/levelEngine.ts`, `src/engine/waveEngine.ts`, `src/engine/coreEngine.ts`)
- **Level Scaling Helpers (`src/engine/levelEngine.ts`):**
  - `getLevelSpeedMultiplier(level: number): number` → `1 + (Math.max(1, level) - 1) * LEVEL_SPEED_INCREMENT`
  - `getLevelDuration(level: number): number` → `Math.max(MIN_LEVEL_TIME, LEVEL_BASE_TIME - (Math.max(1, level) - 1) * LEVEL_TIME_DECREMENT)`
  - `getEnemySpriteVariant(level: number): number` → `(Math.max(1, level) - 1) % ENEMY_SPRITE_VARIANTS`
  - `startNextWave(state: GameState, bank: readonly IstqbQuestion[], rng?: () => number): GameState` → selects the next unused question via `selectNextQuestion`, spawns enemies via `spawnQuestionWave` using `getLevelSpeedMultiplier(state.level)`, and returns updated `GameState` with `currentQuestion`, `usedQuestionIds`, `enemies`, and `laser: null`.
- **Countdown Timer (`updateEngine`):**
  - While `state.status === 'PLAYING'`, decrement `levelTimer = Math.max(0, levelTimer - deltaTime)`.
  - If `levelTimer === 0`, immediately transition `status` to `'GAME_OVER'` and emit `{ type: 'GAME_OVER' }`.
- **5-Question Level Advancement (`updateEngine`):**
  - When a wave is cleared (`WAVE_CLEARED`):
    - If `state.combo > 1` (active streak), add `COMBO_TIME_BONUS` (`2`s) to `levelTimer`, clamped to `MAX_LEVEL_TIME` (`90`s).
    - Increment `levelQuestionsCompleted` by `1`.
    - When `levelQuestionsCompleted >= QUESTIONS_PER_LEVEL` (`5`):
      - Increment `level` by `1`.
      - Reset `levelQuestionsCompleted` to `0`.
      - Update `enemySpriteVariant = getEnemySpriteVariant(newLevel)`.
      - Reset `levelTimer = getLevelDuration(newLevel)`.
      - Emit `{ type: 'LEVEL_UP', newLevel, spriteVariant }`.
- **Fast 1-UP Bonus Ship (`updateEngine`):**
  - When `bonusShip === null`, decrement `bonusSpawnTimer = Math.max(0, bonusSpawnTimer - deltaTime)`. Once `bonusSpawnTimer === 0`, spawn an active `BonusShip` at `y = BONUS_SHIP_Y` moving horizontally across the arena at `BONUS_SHIP_SPEED` (`260` px/s) and reset `bonusSpawnTimer = BONUS_SPAWN_INTERVAL`.
  - While `bonusShip` is active, advance `bonusShip.x += bonusShip.vx * deltaTime`. If it exits the arena completely (`x > ARENA_WIDTH` or `x + width < 0`), clear `bonusShip = null`.
  - If an active `LaserBeam` overlaps `bonusShip` (AABB):
    - Deactivate the laser and remove `bonusShip` (`null`).
    - Increment `player.lives` by `1`, clamped at `MAX_LIVES` (`5`).
    - Add `BONUS_SHIP_POINTS` (`250`) to `score` without altering `combo` or triggering `HIT_INCORRECT`.
    - Emit `{ type: 'EXTRA_LIFE_GAINED', lives: player.lives, points: BONUS_SHIP_POINTS }`.

## 5. Acceptance Criteria (Verifiable via Vitest)

- **AC-15 (Level Scaling & Sprite Variant Rotation):** `getLevelSpeedMultiplier`, `getLevelDuration`, and `getEnemySpriteVariant` compute progressive speed (`1.0`, `1.2`, `1.4`...), decreasing level duration clamped at `40`s, and cyclic sprite variants (`0, 1, 2, 3, 0...`) across levels.
- **AC-16 (Countdown Timer Expiration):** While `status === 'PLAYING'`, `levelTimer` decreases by `deltaTime` each tick; reaching `0` transitions `status` immediately to `'GAME_OVER'` and emits `{ type: 'GAME_OVER' }`.
- **AC-17 (5-Question Level Advancement):** Clearing 5 waves (`QUESTIONS_PER_LEVEL = 5`) increments `level` from `1` to `2`, resets `levelQuestionsCompleted` to `0`, updates `enemySpriteVariant` to `1`, resets `levelTimer` to Level 2 duration (`58`s), and emits `{ type: 'LEVEL_UP', newLevel: 2, spriteVariant: 1 }`.
- **AC-18 (Combo Streak Time Bonus):** Clearing a wave while `combo > 1` adds `+2` seconds to `levelTimer` (never exceeding `MAX_LEVEL_TIME = 90`).
- **AC-19 (1-UP Bonus Ship Spawning & Arena Exit):** After `BONUS_SPAWN_INTERVAL` (`18`s) elapses with no active bonus ship, a fast-moving `BonusShip` (`speed = 260`) spawns at `y = 44`; once it traverses the arena and exits bounds completely, `bonusShip` returns to `null`.
- **AC-20 (Shooting 1-UP Bonus Ship Grants Extra Life):** Hitting an active `BonusShip` with the player's laser removes the ship and laser, increases `player.lives` by `1` (capped at `MAX_LIVES = 5`), awards `250` points without resetting `combo`, and emits `{ type: 'EXTRA_LIFE_GAINED', lives, points: 250 }`.
- **AC-21 (Wave Transition Helper):** `startNextWave()` selects an unused question, spawns enemies scaled by the current level's speed multiplier, clears any active laser, and updates `GameState` cleanly.