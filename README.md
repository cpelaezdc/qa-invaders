# QA-INVADERS

An 80s-style 2D retro arcade shooter built with **TypeScript**, **HTML5 `<canvas>`**, and **Web Audio API** to gamify the active memorization of **ISTQB Certified Tester Foundation Level (CTFL v4.0)** cognitive level **K1** concepts.

- **Live Playable Demo:** https://cpelaezdc.github.io/qa-invaders/
- **Source Repository:** https://github.com/cpelaezdc/qa-invaders

Developed using **Spec-Driven Development (SDD)** and **Test-Driven AI (TDA)** with **51 deterministic unit tests in Vitest**.

---

## Key Features

- **Comprehensive ISTQB CTFL v4.0 K1 Bank (100 Items):** Non-sequential randomized K1 definitions and concept contrasts covering all 6 syllabus chapters (`CH 1`–`CH 6`), requiring players to identify and shoot the matching English ISTQB terms while avoiding distractors.
- **Tactical 4-Directional Arcade Combat:** Move and aim in 4 directions (`UP`, `DOWN`, `LEFT`, `RIGHT`) with a wide-hitbox white laser beam that rewards spatial positioning and punishes reckless shots.
- **Dynamic Risk & Reward Pacing:**
  - 5 questions per level with progressive enemy patrol speeds and rotating procedural pixel-art ship designs across levels.
  - Countdown timer (`90s` base in Level 1) awarding extra seconds proportional to points earned (`+1s` per `100` points) plus a `+2s` combo streak bonus on clean wave clears.
  - Fast-moving **1-UP Bonus Ship** granting an extra life (`MAX 5`) and bonus points when intercepted.
  - Immediate on-screen tactical feedback explaining the true meaning of any distractor hit.
- **Persistent Arcade Progression (`localStorage`):**
  - Keyboard-driven Main Menu (`START MISSION`, `TOP 20 RECORDS`, `STUDY STATISTICS`).
  - Persistent **Top 20 High Scores** leaderboard storing pilot name, score, and date in `DD-MM-YYYY` format across browser sessions.
  - Cumulative **Study Statistics** tracking overall shooting accuracy, best combo streak, and per-chapter accuracy bars.
- **Original Retro Assets:** Pure black (`#000000`) and neon green (`#39FF14`) aesthetic with original TypeScript pixel-matrix sprites and real-time 8-bit sound synthesis via Web Audio API (no external commercial sprites or audio files).

---

## Engineering Architecture (SDD + TDA)

The codebase enforces strict separation between deterministic simulation logic and browser presentation APIs:

```text
qa-invaders/
├── .github/workflows/deploy-pages.yml # Automated CI quality gates & GitHub Pages deploy
├── RULES.md                           # Engineering governance (SDD, TDA, IP compliance)
├── specs/                             # Approved functional & acceptance specifications
│   ├── SPEC_01_CORE_ENGINE.md
│   ├── SPEC_02_ISTQB_WAVE_SYSTEM.md
│   ├── SPEC_03_LEVELS_AND_TIMER.md
│   ├── SPEC_03B_TIMER_POINT_BONUS.md
│   ├── SPEC_04_ARCADE_RENDERER.md
│   └── SPEC_05_MENU_AND_RECORDS.md
├── src/
│   ├── domain/                        # Pure types, interfaces, and constants
│   ├── engine/                        # DOM-free deterministic simulation engine
│   ├── data/                          # 100-item ISTQB CTFL v4.0 K1 JSON question bank
│   ├── renderer/                      # HTML5 Canvas 2D renderer, pixel matrices & Web Audio API
│   ├── storage/                       # Headless-safe localStorage persistence (Top 20 & stats)
│   └── main.ts                        # Application loop and screen-aware input routing
└── tests/                             # 7 Vitest suites (51 passing unit & integration tests)
```

### Agentic Workflow & Quality Governance

This project was developed using **Google Antigravity IDE** in agent mode under strict human architectural governance. Rather than unstructured code generation, every feature followed a mandatory **Spec-Driven Development (SDD)** and **Test-Driven AI (TDA)** pipeline:

- **Governance (`RULES.md`) & Specifications (`specs/`):** Defined architecture boundaries, IP compliance rules, and 35 verifiable Acceptance Criteria (`AC-01`–`AC-35`) prior to implementation.
- **Automated Verification Gates:** Enforced a strict Red-to-Green Vitest cycle (`51` unit and integration tests) alongside strict TypeScript checks (`tsc --noEmit`) to validate every agent-generated module.

---

## Controls

| Key | Action |
| :--- | :--- |
| `Arrow Keys` / `WASD` | Move ship in 4 directions & navigate menus |
| `Space` | Fire wide-hitbox white laser beam |
| `Enter` | Confirm menu option / Submit Top 20 name / Restart |
| `Escape` | Return to Main Menu |
| `M` | Toggle Web Audio API sound effects mute |

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**

### Installation & Local Play
```bash
git clone [https://github.com/cpelaezdc/qa-invaders.git](https://github.com/cpelaezdc/qa-invaders.git)
cd qa-invaders
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Run Verification Checks
```bash
npx vitest run      # Run all 51 unit & integration tests
npm run typecheck   # Strict TypeScript check
npm run build       # Production bundle build
```

---

## Author

**Carlos Pelaez** — Software Quality Assurance & Test Automation Specialist