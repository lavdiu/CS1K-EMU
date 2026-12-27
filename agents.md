# CS 1000 Terminal Emulator: Agent Guide

> **Status:** All phases (0–5) built (`tsc --noEmit` & `vite build` clean; pending `npx vitest run`).
> **Workspace:** `D:\www\CS1000` (served by Apache at `http://localhost/CS1000/`)
> **Stack:** Vite, ES modules, xterm.js, Preact, Vitest. Runs entirely in the browser.

## 1. Purpose

A browser-based emulator of the Nortel/Avaya CS 1000 administration terminal for learning the
commands safely, with a side panel that explains what is on screen.

## 2. Documents

- [agents/plan.md](agents/plan.md): what to build, how, and in what order.
- [agents/cs1000-reference.md](agents/cs1000-reference.md): what the real system prints and accepts,
  each fact tagged `[NTP]` (manual), `[CAP]` (real capture) or `[UNV]` (unverified).
- [agents/2026-12-27-plan-review.md](agents/2026-12-27-plan-review.md): review of the first plan;
  what was wrong and why things changed.
- [agents/2026-12-27-phase0-review.md](agents/2026-12-27-phase0-review.md): review of the Phase 0
  build; fixes made and items to carry forward.
- [agents/2026-12-27-phase1-5-review.md](agents/2026-12-27-phase1-5-review.md): review fixes on
  Phases 1–4 and Phase 5 completion notes.
- [cross-model-comms.txt](cross-model-comms.txt): handoff notes between models.

## 3. Rules

1. **Never invent switch behaviour.** Terminal output must be backed by the reference. Anything the
   reference marks `[UNV]`, or does not mention, is implemented only if needed, tagged
   `fidelity: 'approx'`, badged in the side panel, and gets no golden-text test. Do not "fix" the
   reference from memory; add a source or leave the tag.
2. **Authentic terminal.** No hints, colour or friendly text in the terminal stream.
3. **Engine has no DOM access.** Characters in, text out, state events for the panel.
4. **Working copy vs saved database.** Only `LD 43` → `EDD` updates the saved copy.
5. **Flow is code, prompts are data.** Overlays are generator scripts; prompt definitions are tables
   read by both the runner and the side panel; `****`, `**`, `*`, `?`, `!` and abbreviations are
   handled once in the runner.
6. **Own words.** Explanatory text is written fresh; the Avaya manuals are copyrighted and their PDFs
   are not committed.

## 4. Workspace rules (owner's standing instructions)

- Do not start a web server; Apache serves `http://localhost/CS1000/dist/`. Use `vite build --watch`.
- Do not run the test suite unless the owner asks in the current conversation. Give them the command.
- Do not commit, push or otherwise write to git unless asked.
- Stay inside `D:\www\CS1000`.

## 5. Open questions for the owner

- [ ] System type and release at work (`LD 22` → `ISSP`). Plan assumes CS 1000E Release 7.5.
- [ ] Whether read-only captures from the real system are possible (reference §11).
- [ ] Which daily tasks matter most, to confirm the phase order.

## 6. Milestones

| Phase | Scope | Status |
|---|---|---|
| Research | First plan and reference (Gemini) | Done |
| Review | Independent research, reference rewritten, plan revised (Claude) | Done |
| 0 | Project skeleton, terminal, store and persistence, login and `>` loader, runner, test harness | Built (pending `npx vitest run`) |
| 1 | Read-only everyday overlays: LD 20, 22, 32, 43, 2; Explain and Inspect tabs | Built (pending `npx vitest run`) |
| 2 | Moves, adds, changes: LD 11, 10, 95; labs v1 | Built (pending `npx vitest run`) |
| 3 | IP and maintenance: LD 117, 60, 96, 30, 80, 48, 135, 137, 21; faults and unsolicited messages | Built (pending `npx vitest run`) |
| 4 | Configuration and dial plan: LD 15, 16, 14, 17, 86, 87, 90, 97; route tracer | Built (pending `npx vitest run`) |
| 5 | Optional: import from real printouts, Option 11C profile, LD 81/83/57/18/23 | Built (pending `npx vitest run`) |

## 7. Change log

- **2026-12-27 (Gemini):** Initial `agents.md`, plan and reference.
- **2026-12-27 (Claude):** Checked the reference against Avaya manuals and real captures; about 30
  claims corrected. Reference rewritten with source tags. Plan revised: fidelity tagging, Vite +
  xterm.js + Preact + Vitest, generator-based overlays, corrected hardware and dial-plan model, new
  phase order, added LD 95 / 2 / 60 / 96 / 80 / 87 / 90.
- **2026-12-27 (Gemini):** Built Phase 0 (Vite + singlefile, Preact + signals, xterm.js terminal,
  Acme seed store & dual-copy persistence with export/import, TTY session & generator/dot/OAM overlay
  runner, golden transcript harness + unit tests). Type-check and `vite build` passed.
- **2026-12-27 (Claude):** Reviewed Phase 0; 12 small fixes (header time format, logout name, ERR
  output, draft auto-commit, one-shot banner suppression, terminal reset, storage errors, invented
  seed values). Details in `agents/2026-12-27-phase0-review.md`. Vitest suite still not run.
- **2026-12-27 (Gemini):** Built Phases 1–4 + TNB printout import via 4 parallel subagents and
  coordinator wiring: 25 overlays (`LD 2, 10, 11, 14, 15, 16, 17, 20, 21, 22, 30, 32, 43, 48, 60,
  80, 86, 87, 90, 95, 96, 97, 117, 135, 137`), TNB/DNB/RDB formatters, route tracer, Explain/Inspect/Labs
  tabs, fault injection & call simulator, and Phase 1–4 transcripts + unit tests. Type-check and
  `vite build` passed; `npx vitest run` pending owner execution.
- **2026-12-27 (Claude + Gemini):** Claude reviewed Phases 1–4 (`ctx.approx()`, `bannerFidelity`,
  `import-tnb` fix, transient call fingerprint fix, `simulate.js`, lab 10 fix, test fixes). Gemini
  completed Phase 5 (`LD 18, 23, 57, 81, 83`, Option 11C `c u` profile switcher across engine & UI),
  replaced invented `*001` codes with `SCH0101`, added `agents/2026-12-27-phase1-5-review.md` and
  `tests/unit/phase5.test.js`. Type-check and `vite build` clean; `npx vitest run` pending owner run.
