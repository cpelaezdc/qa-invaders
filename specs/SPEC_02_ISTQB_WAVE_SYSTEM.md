# SPEC_02_ISTQB_WAVE_SYSTEM — ISTQB K1 Question Bank, Waves, Scoring & Feedback

## 1. Objective
Extend **QA-INVADERS** with the educational study loop for **ISTQB Certified Tester Foundation Level (CTFL v4.0)** cognitive level **K1** concepts (`src/data/`, `src/domain/`, and `src/engine/`), implementing a randomized non-sequential JSON question bank, enemy wave spawning with arena patrol movement, combo scoring, wave completion detection, and brief tactical feedback on incorrect hits—while preserving 100% backward compatibility with `SPEC_01` tests.

## 2. Constants (`src/domain/constants.ts`)
- **Scoring & Combo:**
  - `BASE_HIT_POINTS = 100`
  - `INITIAL_COMBO = 1`
  - `MAX_COMBO = 5`
- **Tactical Feedback:**
  - `FEEDBACK_DURATION = 2.0` seconds
- **Enemy Patrol Bounds & Base Speed:**
  - `ENEMY_PATROL_MIN_Y = 70` (below top HUD bar)
  - `ENEMY_PATROL_MAX_Y = 380` (above player spawn zone)
  - `BASE_ENEMY_SPEED_X = 75` px/s

## 3. Domain Model Extensions (`src/domain/types.ts`)
- `IstqbChapter = 1 | 2 | 3 | 4 | 5 | 6`
- `DistractorOption`:
  - `{ term: string; explanation: string }`
- `IstqbQuestion`:
  - `{ id: string; chapter: IstqbChapter; kLevel: 'K1'; prompt: string; correctTerms: string[]; distractors: DistractorOption[] }`
- Extend `EnemyShip`:
  - Add optional `explanation?: string` (populated on distractor ships to explain why the term was wrong).
- Extend `GameState` (initialized with safe defaults in `createInitialState()`):
  - `score: number` (default `0`)
  - `combo: number` (default `1`)
  - `questionsAnswered: number` (default `0`)
  - `totalShots: number` (default `0`)
  - `correctHits: number` (default `0`)
  - `currentQuestion: IstqbQuestion | null` (default `null`)
  - `usedQuestionIds: string[]` (default `[]`)
  - `feedbackMessage: string | null` (default `null`)
  - `feedbackTimer: number` (default `0`)
- Extend `EngineEvent`:
  - `{ type: 'WAVE_CLEARED'; questionId: string; scoreAwarded: number }`
  - `{ type: 'FEEDBACK_TRIGGERED'; message: string }`

## 4. Question Bank Data (`src/data/istqb-k1-questions.json`)
- Create a validated JSON dataset containing **at least 24 authentic ISTQB CTFL v4.0 K1 questions** covering all 6 syllabus chapters (`chapter` 1 through 6).
- Every question must present a concise syllabus definition or K1 fact as `prompt`, `1` or `2` official English ISTQB terms in `correctTerms`, and at least `3` plausible English distractors in `distractors`, each with a concise `explanation`.

## 5. Wave & Engine Mechanics (`src/engine/waveEngine.ts` & `src/engine/coreEngine.ts`)
- **Non-Sequential Question Selection (`selectNextQuestion`):**
  - Selects a random question from the bank whose `id` is not present in `usedQuestionIds`.
  - If all questions in the bank have been used, resets the available pool and selects randomly from the full bank.
- **Wave Spawning (`spawnQuestionWave`):**
  - Creates active `EnemyShip` entities for every term in `question.correctTerms` (`isCorrect: true`) plus up to `4` distractors (`isCorrect: false`, carrying `explanation`), placed in non-overlapping horizontal slots within `[40, ARENA_WIDTH - 40 - ENEMY_WIDTH]` and `y` within `[80, 240]`, with non-zero horizontal patrol velocities (`vx`) scaled by `speedMultiplier` (default `1`).
- **Enemy Arena Patrol Bounce (`updateEngine`):**
  - Active enemies move by `(vx * deltaTime, vy * deltaTime)`.
  - If an enemy reaches `x <= 0` or `x + width >= ARENA_WIDTH`, clamp `x` within bounds and invert `vx = -vx`.
  - If an enemy reaches `y <= ENEMY_PATROL_MIN_Y` or `y + height >= ENEMY_PATROL_MAX_Y`, clamp `y` within bounds and invert `vy = -vy`.
- **Scoring, Accuracy & Wave Completion (`updateEngine`):**
  - Firing a laser (`LASER_FIRED`) increments `totalShots` by `1`.
  - Hitting a correct enemy (`HIT_CORRECT`):
    - Increments `correctHits` by `1`.
    - Awards `BASE_HIT_POINTS * state.combo` points to `score`.
    - Increments `combo` by `1` (clamped at `MAX_COMBO = 5`).
    - If no active enemies with `isCorrect === true` remain in the wave, deactivates all remaining distractor enemies, increments `questionsAnswered` by `1`, and emits `{ type: 'WAVE_CLEARED', questionId, scoreAwarded }`.
  - Hitting an incorrect enemy (`HIT_INCORRECT`):
    - Resets `combo` to `1`.
    - Sets `feedbackMessage` to `"WRONG: <term> — <explanation>"` (or `"WRONG: <term>"` if no explanation is set) and `feedbackTimer = FEEDBACK_DURATION` (`2.0`s), emitting `FEEDBACK_TRIGGERED`.
  - Physical collision (`PLAYER_COLLISION`) also resets `combo` to `1`.
  - Each simulation tick decrements `feedbackTimer = Math.max(0, feedbackTimer - deltaTime)`; when `feedbackTimer === 0`, `feedbackMessage` becomes `null`.

## 6. Acceptance Criteria (Verifiable via Vitest)

- **AC-08 (Question Bank Schema & Coverage):** `src/data/istqb-k1-questions.json` contains at least 24 valid K1 questions, covers all 6 ISTQB CTFL v4.0 chapters (`1` through `6`), has unique `id` values, non-empty `correctTerms`, and at least 3 `distractors` with explanations per question.
- **AC-09 (Non-Sequential Randomized Selection):** `selectNextQuestion()` never repeats a question ID already in `usedQuestionIds` until the entire bank has been exhausted, at which point it recycles the pool cleanly.
- **AC-10 (Wave Generation):** `spawnQuestionWave()` produces non-overlapping enemy ships inside arena bounds containing all `correctTerms` (`isCorrect: true`) and distractor ships (`isCorrect: false`) with non-zero patrol velocities.
- **AC-11 (Enemy Patrol Boundary Reflection):** During `updateEngine()`, enemies bounce cleanly off horizontal arena edges (`0` and `ARENA_WIDTH - width`) and patrol vertical limits (`ENEMY_PATROL_MIN_Y` and `ENEMY_PATROL_MAX_Y`) without escaping the arena.
- **AC-12 (Combo & Score Progression):** Consecutive `HIT_CORRECT` events multiply points by `combo` (`100`, `200`, `300`, `400`, `500`), capping `combo` at `5`. Any `HIT_INCORRECT` or `PLAYER_COLLISION` resets `combo` back to `1`.
- **AC-13 (Wave Completion):** Destroying the last `isCorrect: true` enemy in a wave deactivates remaining distractors, increments `questionsAnswered`, and emits `WAVE_CLEARED`.
- **AC-14 (Tactical Feedback Timer):** Hitting an incorrect enemy populates `feedbackMessage` with the enemy's term and explanation, sets `feedbackTimer = 2.0`, emits `FEEDBACK_TRIGGERED`, and automatically clears `feedbackMessage` back to `null` once `2.0` seconds of `deltaTime` have elapsed.