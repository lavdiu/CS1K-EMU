# Phases 1–5 Review & Completion Notes (2026-12-27)

Summary of post-Phase-4 fixes (Claude) and Phase 5 completion (Gemini).

## Review fixes applied after Phases 1–4

1. **Approximated badge propagation (`runner.js`, overlays):** Added `ctx.approx()` and
   `overlay.bannerFidelity` so dot/OAM `execLine` approximations and unverified overlay banners
   (`LD 87`, `LD 95`, `LD 97`) trigger the side-panel `Approximated` badge without emitting empty
   `lastError` cards.
2. **Long prompt padding (`prompt.js`):** Prompts of 5+ characters (such as `MLWU_LANG`) now keep a
   trailing space so labels do not run into typed input.
3. **TNB printout importer (`import-tnb.js`):** Rewrote block splitting so each `TNB` block's fields
   stay attached to its own `TN` and normalized `MARP` flags after import.
4. **Dirty state & simulated calls (`persist.js`, `simulate.js`):** Excluded transient runtime state
   (`activeCalls`, `BUSY` status) from `canonicalDbFingerprint` and `EDD` snapshots; moved fault
   injection, simulated call placement/hangup, and IP registration toggling out of `App.jsx` into
   DOM-free `src/teach/simulate.js`.
5. **Lab 10 target alignment (`labs.js`):** Fixed the `XMI001` card-fault lab to reference card
   `004 0 02` matching `XMI_FAULT_CARD`.
6. **Removed invented `*001` error codes (`ld30`, `ld48`, `ld60`, `ld80`, `ld96`, `ld135`, `ld137`):**
   Replaced `NWS001`, `LNK001`, `DTI001`, `TRA001`, `DCH001`, `CCED001`, and `CIOD001` with
   `SCH0101` (`approx`) on unrecognized dot commands.

## Phase 5 completion

1. **Option 11C profile (`c u` TNs + virtual `096 0 c u` IP):**
   - Added `profile: 'CS1000E' | 'OPT11C'` in `schema.js`, `seed.js`, `persist.js`, `Toolbar.jsx`,
     and `App.jsx`.
   - Updated `tn.js`, `station-helpers.js`, `ld20.js`, `ld22.js` (`ISSP`), `ld32.js`, `ld80.js`, and
     `Inspect.jsx` to parse, format, and display `c u` physical TNs in Option 11C mode while keeping
     CS 1000E (`l s c u`) as the default.
2. **Additional Phase 5 overlays (`fidelity: 'approx'` unless noted):**
   - `LD 18`: System Speed Call Lists (`SSC`).
   - `LD 23`: ACD Queue Administration (`ACD000` banner `[NTP]`, prompts/output `approx`).
   - `LD 57`: Flexible Feature Codes (`FFC000` banner, prompts/output `approx`).
   - `LD 81`: Feature and Station Listing (`LST`/`CNT`, `approx`).
   - `LD 83`: Directory Number Listing (`LST`/`PRT`, `approx`).
3. **Tests:** Added `tests/unit/phase5.test.js` covering `LD 18/23/57/81/83`, `SCH0101` unknown-command
   handling, and Option 11C `c u` operations. `npx vitest run` remains pending owner execution.
