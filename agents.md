# PBX CLI Practice Lab: Agent Guide

> **Status:** Built (`tsc --noEmit` & `vite build` clean; run `npx vitest run` before pushing).
> **Workspace:** `D:\www\CS1000` (local Apache: `http://localhost/CS1000/`, GitHub Pages: `https://lavdiu.github.io/CS1K-EMU/`)
> **Stack:** Vite, ES modules, xterm.js, Preact + signals, Vitest, JSDoc (`tsc --noEmit`).

## 1. Purpose & Reference

A browser-based interactive practice lab and guided tutorial for CS 1000-style PBX administration terminal commands, paired with an educational side panel (`Explain`, `Guide`, `Inspect`, `Labs`).

- [agents/cs1000-reference.md](agents/cs1000-reference.md): ground-truth CS 1000 terminal behavior, each fact tagged `[NTP]` (manual), `[CAP]` (real capture), or `[UNV]` (unverified).

## 2. Engineering Rules

1. **Never invent switch behaviour.** Terminal output must be backed by `agents/cs1000-reference.md`. Anything `[UNV]` or unmentioned is tagged `fidelity: 'approx'`, badged in the side panel, and gets no golden-text test. Do not "fix" the reference from memory; add a source or leave the tag.
2. **Authentic terminal.** No hints, colour, or friendly text in the terminal stream.
3. **Engine has no DOM access.** Characters in, text out, state events for the panel.
4. **Working copy vs saved database.** Only `LD 43` → `EDD` updates the saved copy (`cs1000.saved.v1`).
5. **Flow is code, prompts are data.** Overlays are generator scripts; prompt definitions are tables read by both the runner and the side panel; `****`, `**`, `*`, `?`, `!`, and abbreviations are handled once in `src/engine/runner.js`.
6. **Own words.** Explanatory text is written fresh; vendor manuals are copyrighted and their PDFs must never be committed.

## 3. Workspace Rules

- Do not start a web server; Apache serves `http://localhost/CS1000/`. Use `npm run watch` (`vite build --watch`) if needed.
- Do not run the test suite unless the owner asks in the current conversation. Give them the command: `npx vitest run`.
- Do not commit, push, or otherwise write to git unless asked.
- Stay inside `D:\www\CS1000`.
- Whenever adding features, content, or fixes, bump `"version"` in `package.json` (semver: patch for fixes, minor for features). `vite.config.js` injects it into [src/version.js](src/version.js) (`APP_VERSION`), which is displayed in the toolbar (`vX.Y.Z`).

## 4. Open Items (Real Switch)

Training and content ideas live in [agent/2026-12-29-backlog.md](agent/2026-12-29-backlog.md).

- [ ] Confirm workplace system type & release (`LD 22` → `ISSP`; defaults to CS 1000E Rls 7.5, with Option 11C `c u` switcher).
- [ ] Optional read-only captures from the real system (see `agents/cs1000-reference.md` §11) to replace remaining `approx` items.
