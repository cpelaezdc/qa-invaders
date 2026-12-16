# RULES.md — Engineering Governance for QA-INVADERS

## 1. Project Identity
- **Name:** QA-INVADERS
- **Purpose:** 80s-style 2D retro arcade web game designed to gamify the memorization of **ISTQB Certified Tester Foundation Level (CTFL v4.0)** cognitive level **K1** concepts.
- **Mandatory Stack:** Vite + TypeScript + HTML5 `<canvas>` + Web Audio API + Vitest (no external game engines).

## 2. Mandatory Methodology: SDD + TDA (Vitest)
1. **Spec-Driven Development (SDD):** No feature shall be implemented without an approved `specs/SPEC_XX_*.md` specification file. Before modifying or creating source files, always generate a step-by-step implementation plan aligned with the active SPEC.
2. **Test-Driven AI (TDA — Red / Green Cycle):**
   - **Red Phase:** When starting a SPEC, write unit tests in `tests/` covering all Acceptance Criteria (`AC-XX`) first, and run `npx vitest run` to confirm they fail due to missing implementation.
   - **Green Phase:** Implement clean, minimal code in `src/` until all unit tests pass.
   - **Test Integrity Rule:** Weakening, commenting out, or altering existing test assertions to force a passing suite is strictly prohibited.

## 3. Architecture & Separation of Concerns
- `src/domain/`: Pure types, interfaces, and constants. Zero external dependencies.
- `src/engine/`: Core game simulation logic (movement, laser firing, AABB collisions, scoring, lives, countdown timer, randomized question selection). **Importing `window`, `document`, `HTMLCanvasElement`, or any DOM APIs inside `src/engine/` is strictly forbidden** to ensure deterministic unit testing in Vitest.
- All simulation update functions must accept `deltaTime` (in seconds) as an explicit parameter.
- `src/renderer/`: HTML5 `<canvas>` 2D rendering, procedural pixel-matrix sprites, and Web Audio API sound synthesis.
- `src/data/`: Validated JSON question banks for ISTQB CTFL v4.0 K1 concepts.
- `src/storage/`: Local persistence for the Top 20 high scores and player statistics via `localStorage`.

## 4. Retro Aesthetic & Intellectual Property Compliance
- **Visual Palette:** Pure black background (`#000000`), neon green borders and HUD (`#39FF14`), neon red/amber alerts (`#FF3131` / `#FFB000`), and pure white player laser beams (`#FFFFFF`).
- **Originality:** Mechanically inspired by 1980s arcade shooters, but all graphics must be rendered from original pixel matrices defined in TypeScript code and all sound effects must be synthesized via Web Audio API oscillators. Never use copyrighted sprites, names, audio files, or assets from commercial games.

## 5. Language & Git Workflow Standards
- **Language Standard:** All repository files, documentation (`README.md`, `RULES.md`, `specs/*.md`), source code, unit tests, in-game UI text, and commit messages must be written **100% in English**.
- **Version Control:** Direct commits to `main` are prohibited. Each SPEC must be developed on a dedicated feature branch (`feat/spec-XX-short-name`) using **Conventional Commits** (`chore:`, `test:`, `feat:`, `fix:`, `refactor:`, `docs:`) and merged into `main` via Pull Request after verifying Vitest and browser rendering.