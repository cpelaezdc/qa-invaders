# SPEC_01_CORE_ENGINE — Core Simulation & Combat Engine

## 1. Objective
Initialize the project tooling (Vite + TypeScript + Vitest) and implement the deterministic core simulation engine for **QA-INVADERS** (`src/domain/` and `src/engine/`), covering 4-directional player ship movement, wide-hitbox white laser firing, enemy movement, AABB collision detection, and player life management.

## 2. Constants & Coordinate System (`src/domain/constants.ts`)
- **Logical Arena:** `ARENA_WIDTH = 800`, `ARENA_HEIGHT = 600` (origin `(0, 0)` at top-left corner).
- **Player Ship (`PlayerShip`):**
  - Dimensions: `width = 32`, `height = 32`.
  - Initial position: horizontally centered near the bottom (`x = 384`, `y = 520`).
  - Initial orientation: `'UP'`.
  - Movement speed: `PLAYER_SPEED = 240` px/s.
  - Lives: `INITIAL_LIVES = 3`, maximum `MAX_LIVES = 5`.
  - Post-collision invulnerability: `INVULNERABILITY_DURATION = 1.5` seconds.
- **White Laser Beam (`LaserBeam`):**
  - Speed: `LASER_SPEED = 520` px/s.
  - **Wide Hitbox (tactical difficulty):**
    - Vertical orientation (`'UP'` or `'DOWN'`): `width = 16`, `height = 28`.
    - Horizontal orientation (`'LEFT'` or `'RIGHT'`): `width = 28`, `height = 16`.
  - Arcade constraint: Only **1 active laser beam** may exist on screen at any given time.
- **Enemy Ship (`EnemyShip`):**
  - Base dimensions: `width = 36`, `height = 28`.

## 3. Domain Model (`src/domain/types.ts`)
- `Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'`
- `GameStatus = 'MENU' | 'PLAYING' | 'GAME_OVER'`
- `InputState = { up: boolean; down: boolean; left: boolean; right: boolean; fire: boolean }`
- `EngineEvent`:
  - `{ type: 'LASER_FIRED' }`
  - `{ type: 'HIT_CORRECT'; enemyId: string; term: string }`
  - `{ type: 'HIT_INCORRECT'; enemyId: string; term: string }`
  - `{ type: 'PLAYER_COLLISION'; enemyId: string }`
  - `{ type: 'GAME_OVER' }`

## 4. Acceptance Criteria (Verifiable via Vitest)

- **AC-01 (Initial State):** Calling `createInitialState()` initializes the player ship at `(384, 520)` facing `'UP'`, with `3` lives, no active laser beam, `invulnerableTimer = 0`, and game status `'PLAYING'`.
- **AC-02 (4-Directional Movement & Arena Bounds):** Updating the engine with `deltaTime` and an active directional input (`up`, `down`, `left`, `right`) updates the ship's `direction` to match the input and moves its coordinates by `PLAYER_SPEED * deltaTime`, clamping strictly within `[0, ARENA_WIDTH - width]` and `[0, ARENA_HEIGHT - height]`.
- **AC-03 (4-Directional Wide-Hitbox Laser Firing):** Activating `fire = true` when no laser is active spawns a `LaserBeam` from the center of the player ship traveling in its current `direction` with dimensions `16x28` (vertical) or `28x16` (horizontal), emitting `LASER_FIRED`. Pressing `fire` while a laser is already active must not spawn a second projectile. Once the laser exits the arena bounds completely, it becomes `active = false`.
- **AC-04 (Hitting a Correct Answer Enemy):** When an active laser's wide hitbox overlaps (AABB) an active enemy with `isCorrect === true`, both the laser and that enemy become `active = false`, player lives remain unchanged, and `HIT_CORRECT` is emitted.
- **AC-05 (Hitting an Incorrect Answer Enemy):** When an active laser's wide hitbox overlaps (AABB) an active enemy with `isCorrect === false`, both the laser and that enemy become `active = false`, player lives decrease by `1`, and `HIT_INCORRECT` is emitted containing the enemy's term.
- **AC-06 (Ship-to-Enemy Physical Collision):** When the player ship overlaps (AABB) any active enemy while `invulnerableTimer <= 0`, player lives decrease by `1`, `invulnerableTimer` is set to `1.5` seconds (preventing multi-frame instant life drain), and `PLAYER_COLLISION` is emitted.
- **AC-07 (Game Over Transition):** Whenever `lives` reaches `0` (via incorrect laser hit or physical collision), `status` immediately transitions to `'GAME_OVER'`, `GAME_OVER` is emitted, and subsequent calls to `updateEngine` halt simulation updates.