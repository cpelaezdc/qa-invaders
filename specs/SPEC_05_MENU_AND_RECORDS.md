# SPEC_05_MENU_AND_RECORDS — Main Menu, Persistent Top 20 High Scores & Study Statistics

## 1. Objective
Complete the arcade experience for **QA-INVADERS** (`src/storage/`, `src/renderer/`, and `src/main.ts`) by adding a keyboard-driven retro **Main Menu**, persistent **Top 20 High Scores** (storing player name, score, and date in `DD-MM-YYYY` format across browser sessions via `localStorage`), an arcade name-entry prompt when qualifying for the Top 20, and a **Study Statistics** screen tracking shooting accuracy, best streak, and mastery across ISTQB CTFL v4.0 chapters—while preserving all 44 existing unit tests.

## 2. Persistence & Data Models (`src/storage/recordsStorage.ts`)
- **Storage Keys:**
  - `HIGH_SCORES_STORAGE_KEY = 'qa_invaders_top20_records_v1'`
  - `PLAYER_STATS_STORAGE_KEY = 'qa_invaders_player_stats_v1'`
  - `MAX_HIGH_SCORE_ENTRIES = 20`
- **Storage Abstraction (`StorageAdapter`):**
  - `{ getItem(key: string): string | null; setItem(key: string, value: string): void }`
  - Defaults to `window.localStorage` in browsers and safely falls back to an in-memory map when `window` is unavailable (Node/Vitest), enabling deterministic unit testing without `jsdom`.
- **Date Formatting (`formatDateDDMMYYYY(date: Date): string`):**
  - Formats local calendar date strictly as zero-padded `DD-MM-YYYY` (e.g., `15-12-2026`).
- **High Score Entry (`HighScoreEntry`):**
  - `{ id: string; name: string; score: number; date: string }`
  - `isHighScore(score: number, records: readonly HighScoreEntry[]): boolean`:
    - Returns `true` when `score > 0` and either `records.length < 20` or `score > records[records.length - 1].score`.
  - `loadHighScores(storage?: StorageAdapter): HighScoreEntry[]`:
    - Reads, parses, validates, and returns records sorted descending by `score` (capped at 20). Returns `[]` safely if storage is empty or corrupted.
  - `addHighScore(input: { name: string; score: number }, now?: Date, storage?: StorageAdapter): HighScoreEntry[]`:
    - Normalizes `name` (trimmed, uppercase, max 12 characters, defaults to `'PLAYER'` if blank), attaches formatted `date` (`DD-MM-YYYY`), inserts into existing records, sorts descending by `score`, trims to top `20`, persists to storage, and returns the updated list.
- **Player Study Statistics (`PlayerStats` & `ChapterStat`):**
  - `ChapterStat = { attempted: number; correct: number }`
  - `PlayerStats`:
    - `gamesPlayed: number`
    - `totalQuestionsCleared: number`
    - `totalShots: number`
    - `totalCorrectHits: number`
    - `bestScore: number`
    - `bestCombo: number`
    - `chapterStats: Record<IstqbChapter, ChapterStat>` (chapters `1` through `6`)
  - `GameRunSummary`:
    - `{ score: number; questionsCleared: number; totalShots: number; correctHits: number; maxComboReached: number; chapterResults: Array<{ chapter: IstqbChapter; correct: boolean }> }`
  - `loadPlayerStats(storage?: StorageAdapter): PlayerStats` and `recordGameStats(summary: GameRunSummary, storage?: StorageAdapter): PlayerStats`.

## 3. Navigation & Arcade Screens (`src/renderer/menuController.ts`, `src/renderer/canvasRenderer.ts`, `src/main.ts`)
- **Application Screen States (`AppScreen`):**
  - `'MENU' | 'PLAYING' | 'NAME_ENTRY' | 'RECORDS' | 'STATS'`
- **Main Menu (`'MENU'`):**
  - Displays the retro neon title **QA-INVADERS**, subtitle `ISTQB CTFL v4.0 K1 ARCADE TRAINER`, and 3 selectable options navigated via `ArrowUp` / `ArrowDown` (or `W` / `S`) and confirmed with `Enter`:
    1. `[ START MISSION ]` → resets session and switches to `'PLAYING'`
    2. `[ TOP 20 RECORDS ]` → loads persisted records and switches to `'RECORDS'`
    3. `[ STUDY STATISTICS ]` → loads persisted stats and switches to `'STATS'`
- **Game Over & Qualifying Name Entry (`'NAME_ENTRY'`):**
  - When a run ends (`GAME_OVER`), stats are recorded once via `recordGameStats()`.
  - If `isHighScore(finalScore)` is `true`, pressing `Enter` on the Game Over overlay transitions to `'NAME_ENTRY'` where the player types their name (`A-Z`, `0-9`, `-`, `_`, space; `Backspace` to delete; up to 12 characters) and presses `Enter` to save into the Top 20 and view `'RECORDS'`.
  - If the score does not qualify for Top 20, pressing `Enter` restarts or `Escape` returns to `'MENU'`.
- **Top 20 Records Screen (`'RECORDS'`):**
  - Renders a classic 80s arcade leaderboard table showing `RANK` (`#01`–`#20`), `PILOT NAME`, `SCORE`, and `DATE (DD-MM-YYYY)`, with a clear empty-state message if no records exist yet. Pressing `Escape` or `Enter` returns to `'MENU'`.
- **Study Statistics Screen (`'STATS'`):**
  - Displays overall shooting accuracy (`%`), total missions played, questions cleared, highest score, best combo streak, and per-chapter accuracy bars (`CH 1` through `CH 6`) so players can identify weak syllabus areas. Pressing `Escape` or `Enter` returns to `'MENU'`.

## 4. Acceptance Criteria (Verifiable via Vitest & Build)

- **AC-27 (DD-MM-YYYY Date Formatting):** `formatDateDDMMYYYY()` formats dates with zero-padded two-digit day, two-digit month, and four-digit year (`DD-MM-YYYY`).
- **AC-28 (Top 20 Persistence, Sorting & Cap):** `addHighScore()` persists records across storage reads, maintains descending score order, caps the leaderboard at `20` entries, and evicts the 21st lowest score when a higher score is added.
- **AC-29 (High Score Qualification Check):** `isHighScore()` returns `false` for `score <= 0`, `true` for positive scores when fewer than 20 entries exist, and `true` only when `score` beats the 20th entry once the table is full.
- **AC-30 (Cumulative Study Statistics & Chapter Tracking):** `recordGameStats()` accurately accumulates `gamesPlayed`, `totalQuestionsCleared`, `totalShots`, `totalCorrectHits`, `bestScore`, `bestCombo`, and per-chapter `attempted`/`correct` counts across multiple runs.
- **AC-31 (Keyboard Menu & Name Entry Controller):** `MenuController` cycles menu selection cleanly with `ArrowUp`/`ArrowDown`, transitions between `'MENU'`, `'PLAYING'`, `'NAME_ENTRY'`, `'RECORDS'`, and `'STATS'`, and handles character typing, `Backspace`, and `Enter` submission during name entry.
- **AC-32 (Full Suite & Production Build Integrity):** All 44 existing tests from `SPEC_01`–`SPEC_04` (including `SPEC_03B`) plus all new `SPEC_05` tests pass in Vitest, `npm run typecheck` passes with 0 errors, and `npm run build` succeeds cleanly.