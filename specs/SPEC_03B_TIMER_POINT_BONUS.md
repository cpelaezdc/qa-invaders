# SPEC_03B_TIMER_POINT_BONUS — Rebalanced Level Timer & Points-to-Time Bonus

## 1. Objective
Rebalance level countdown pacing in **QA-INVADERS** (`src/domain/constants.ts`, `src/engine/coreEngine.ts`, and `tests/levelEngine.test.ts`) by increasing base level time to accommodate reading ISTQB definitions and awarding extra countdown seconds proportional to points earned on every scoring hit.

## 2. Updated Constants (`src/domain/constants.ts`)
- Supersede `SPEC_03` timer bounds:
  - `LEVEL_BASE_TIME = 90` seconds (was `60`)
  - `LEVEL_TIME_DECREMENT = 2` seconds per level
  - `MIN_LEVEL_TIME = 50` seconds (was `40`)
  - `MAX_LEVEL_TIME = 120` seconds (was `90`)
- Add point-based time reward constant:
  - `SECONDS_PER_100_POINTS = 1.0` (i.e., `points / 100` seconds added to `levelTimer`)

## 3. Mechanics & Events (`src/domain/types.ts` & `src/engine/coreEngine.ts`)
- **Points-to-Time Reward on Scoring Hits:**
  - Whenever the player earns points from `HIT_CORRECT` (`BASE_HIT_POINTS * combo`) or from shooting the `1-UP` `BonusShip` (`BONUS_SHIP_POINTS = 250`), immediately add `(pointsAwarded / 100) * SECONDS_PER_100_POINTS` seconds to `levelTimer`, clamped to `MAX_LEVEL_TIME` (`120`s).
  - Retain the `COMBO_TIME_BONUS = 2` seconds awarded on `WAVE_CLEARED` when `combo > 1`, also clamped to `MAX_LEVEL_TIME` (`120`s).
- **Optional Event Metadata:**
  - Extend `EngineEvent` variants `HIT_CORRECT` and `EXTRA_LIFE_GAINED` with `timeBonus: number` so the UI or audio layer can optionally react to earned seconds.

## 4. Acceptance Criteria (Verifiable via Vitest)

- **AC-33 (Updated Level Duration Curve):** `getLevelDuration(1)` returns `90`s, `getLevelDuration(2)` returns `88`s, and high levels clamp at `MIN_LEVEL_TIME = 50`s.
- **AC-34 (Extra Seconds per Points Earned on Correct Hits):** Hitting a correct enemy for `100` points adds `+1.0`s to `levelTimer`; hitting at `combo = 3` (`300` points) adds `+3.0`s, clamped cleanly at `MAX_LEVEL_TIME = 120`s.
- **AC-35 (Extra Seconds on 1-UP Bonus Ship Points):** Shooting the `1-UP` `BonusShip` (`250` points) adds `+2.5`s to `levelTimer` (clamped at `120`s) in addition to granting `+1` life.