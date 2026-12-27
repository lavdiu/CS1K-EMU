# CLAUDE.md

Browser-based emulator of the Nortel/Avaya CS 1000 PBX administration terminal, for learning the
commands safely. Runs entirely in the browser; no backend.

The shared agent guide is imported below and is the source of truth for rules, documents, open
questions and milestones. Keep project-wide facts there, not here, so Gemini sees them too.

@agents.md

## Claude-specific notes

**State of the project.** Planning only: no application code, `package.json` or build exists yet.
The commands below are the planned ones from `agents/plan.md` §4 and will not work until Phase 0 is
scaffolded.

| Task | Command |
|---|---|
| Build (watch) | `npx vite build --watch` |
| View | `http://localhost/CS1000/dist/` (Apache; never start another server) |
| Tests | `npx vitest run` (give this to the user; do not run it unless asked in this conversation) |

**Two models work here.** Gemini wrote the first plan and is expected to build; Claude reviewed and
rewrote the plan and reference on 2026-12-27. Handoffs go in `cross-model-comms.txt`: read it at the
start of a session for anything Gemini left, and append (do not overwrite) when leaving a note.

**Before answering anything about how the real CS 1000 behaves,** read
`agents/cs1000-reference.md` rather than answering from memory. Memory was wrong in both directions
during the review: Gemini's draft had about 30 errors, and my own first guess for the LD 10 banner
(`SL1000`) was also wrong (it is `PBX000`). The reference tags every fact `[NTP]`, `[CAP]` or
`[UNV]`; keep those tags honest when editing it, and say so when a captured block has been adapted.

**When reviewing Gemini's code,** check first for invented switch behaviour: any terminal output not
backed by the reference must be tagged `fidelity: 'approx'` and have no golden-text test. The
mistakes most likely to reappear are listed in `cross-model-comms.txt`.

**Reports** (reviews, audits, plans) go in `agents/YYYY-MM-DD-<slug>.md` with a one-sentence
description as the first line. This project uses `agents/`, not the `agent/` folder named in
`D:\www\CLAUDE.md`.

**Sources.** The Avaya manuals are not in the repo (copyright). Download links are in reference §12.
pbxbook.com rejects requests without a full browser User-Agent and tek-tips.com blocks plain HTTP
clients; use `https://www.tek-tips.com/threads/<id>/` in a real browser for thread captures.

**Still owed by the user** (do not block on them): the system type and release at work
(`LD 22` → `ISSP`), and read-only captures listed in reference §11. If they arrive, update the
target-system table in the plan and replace the matching `[UNV]` items in the reference.
