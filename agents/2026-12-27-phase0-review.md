Review of Gemini's Phase 0 build (session, runner, store, UI shell): what was checked, what was fixed, and what to carry into Phase 1.

# Phase 0 code review (2026-12-27)

## Verdict

Good first build. It follows the plan: the engine has no DOM access, overlays are generator scripts
with prompt tables, the runner owns `****` / `**` / `*` / `?` / `!` once, working and saved copies are
separate, and unverified behaviour is tagged `approx`. The session output matches the reference for
login, bad password, unknown command and logout. Nothing needed restructuring; the fixes below are
small.

## How it was checked

- Read every source file and test.
- `tsc --noEmit` and `vite build`: both clean.
- Replayed the three transcripts through `tests/harness.js` with a one-off Node script: all three
  match after the fixes. A longer scripted session covered `?`, abbreviations, `SCH0099`, `SCH0274`,
  `!`, `**`, `****`, a dot-mode overlay and the lockout.
- Opened `http://localhost/CS1000/dist/` in a browser, logged in, tried `ld 20`: terminal and side
  panel behave; only console message was a missing favicon.
- **The Vitest suite itself was not run** (owner's rule). Command: `npx vitest run`.

## Fixed

| # | File | Problem | Fix |
|---|---|---|---|
| 1 | `engine/session.js`, `format/header.js` | Idle header printed `09:21`. The real capture shows `TTY 03 SCH MTC BUG 9:21` (hour not padded) next to `LOGGED IN ADMIN1 09:21` in the same session | New `formatTimeHMM` for the header line only |
| 2 | `engine/session.js` | `LOGGED IN` printed the stored account name but `LOGGED OUT` printed whatever case the user typed, so one session showed `ADMIN1` then `admin1` | Both use the stored name |
| 3 | `engine/session.js` | `ERR` lookup printed `SCH0600: text`. The capture has no colon (`SCH0600 Illegal Input Character`); unknown codes printed an invented `NO TEXT FOUND` | Colon removed; unknown code echoes the code only. Still `approx` |
| 4 | `engine/runner.js` | A finished script auto-committed whatever was left in the draft, so a half-built transaction could be saved on `END` | Leftover draft is discarded; scripts commit with `ctx.commit()` |
| 5 | `engine/runner.js` | After one `**`, banner and memory-header suppression stayed on for the rest of the overlay, so the header could never reprint after later transactions (reference §3) | Suppression now lasts only until the first prompt after the restart |
| 6 | `engine/runner.js` | `END` exited LD 117 (`oam` mode). Not in the reference; `****` is the verified exit | Removed |
| 7 | `ui/terminal.js` | Reload/Reset/Import used `term.clear()`, which keeps the current line, leaving a stale `>` on screen for a session that is back at idle | `term.reset()` |
| 8 | `store/persist.js` | `localStorage.setItem` could throw (quota, private mode) from inside a store notification and abort the commit that triggered it | Caught; the app keeps running from memory |
| 9 | `store/seed.js` | Customer gates held invented values (`OPT: 'C6C'`, `'AOP'`, `FNAD: '18'`, `OPT: 'NONE'`) that would have printed as fact in LD 21 | Emptied, with a note to fill from reference §10.2 in Phase 3 |
| 10 | `store/seed.js`, `store/rules.js`, `engine/errors.js` | Analog CLS slot list, licence totals and one error entry were not marked as approximations (or were marked `capture` wrongly) | Comments and tag corrected |
| 11 | `index.html` | Favicon 404 was the one console error | Empty data-URL icon |
| 12 | `tests/transcripts/login-logout.txt` | Expected text for 1 and 2 | Updated |

## Not fixed: carry into Phase 1 and 2

1. **Runtime status is stored in the database.** `status` (`IDLE`/`DSBL`) and `registered` live on
   each terminal and are part of the dirty check, so `DISU` will light the "unsaved changes"
   indicator and a system reload will keep a unit disabled only if it was saved. Decide in Phase 1:
   either keep it (simple, slightly unreal) or move runtime state out of the fingerprint.
2. **`REQ` responses with a count** (`NEW 5`, `CPY 2`, `OUT 3`) cannot pass `resolveColonChoice`, which
   matches whole choice strings. Phase 2 needs REQ parsing that splits mnemonic and count.
3. **`!` shell-out returns to the prompt straight after one command.** The manual says Enter takes
   you back. Works, but tag it `approx` in the prompt state.
4. **`getDnIndex` marks every analog DN as MARP.** Wrong once an analog DN is shared with a key on a
   digital set; fix when LD 10 is built.
5. **`parseCardAddress` returns SCH codes.** LD 32 answers bad addresses with words (`CARD UNEQ`,
   `LOOP UNEQ`) or NPR codes; do not reuse the SCH path there.
6. **`hasUnsavedChanges` re-reads and re-parses the saved copy on every store change.** Fine at this
   size; cache the saved fingerprint if it ever shows up.
7. **Dot overlays have no built-in `END`.** Correct as is; each overlay decides (LD 30 uses `END` to
   stop a test, reference §8.2).
8. **Side-panel text is keyed by session phase only.** The `explain` keys on prompts are emitted but
   nothing reads them yet; that is Phase 1 work.
9. **The M2616 uses the M3904 CLS block.** Marked `approx`; replace if a capture arrives.
10. **Two tabs share one `localStorage`** and will overwrite each other. Low priority.

## Tests

Good coverage for Phase 0: three golden transcripts, runner conventions, lockout, echo, persistence
round trips, TN parsing. Gaps worth adding with Phase 1: lock expiry by time, `!` followed by an
invalid command, `LOGO` duration over an hour, and import of a file with a wrong schema version.
