Review of PBX CLI Practice Lab v0.3.0: confirmed defects in the training layer, gaps, and a recommended order for new training and guide features.

# Improvement review, v0.3.0 (2026-12-29)

**How it was checked.** Source reading, `npm run typecheck` (clean), and a scratch script that drove the real
engine. Items marked **[ran]** were reproduced that way; **[read]** items come from the code only and were not
checked in a browser. The test suite was not run. No project code was changed.

## Status: fixed in v0.10.0 (2026-12-29)

All 19 findings and the housekeeping items are fixed. Checked with the type-check, a build, scratch scripts (every
lab and ticket solved in isolation, all walkthroughs replayed without errors) and a short browser run. This work was
rebased onto v0.9.0, whose new labs, tickets and phone simulator got the same checks and fixes.
`npx vitest run` has not been run on these changes. Of the new features suggested below, only the timed exam was
built; the rest are in `agent/2026-12-29-backlog.md`. File and line references below are to v0.3.0.

## Summary

The engine is in good shape: 30 overlays, sourced behaviour, and 6,000 random fuzz sessions with no exception and
no `undefined`/`NaN` in the output. Content volume is good too (27 lessons, 48 questions, 16 walkthroughs, 36
labs, 8 tickets). The weak part is the layer between them: labs share one database, progress is not remembered,
and several checks pass without the skill being used. Fix that before adding more content, because new labs would
inherit the same problems.

## 1. Defects to fix first

### Training content that does not work

| # | Defect | Where |
|---|---|---|
| 1 | **Walkthrough 4 (new IP set) is broken in both modes [ran].** "Paste & Run All" ends in `SCH0600` x3 and `SCH1968` x3 and creates no set. "Send Next Step" creates the set, but the CLS answer lands on `HUNT`, so `HFA MWA` is never applied. The steps and the paste text also differ from each other. | `src/teach/guide/tutorials.js:852` |
| 2 | **Lesson 1 teaches a command the lab rejects [ran].** `!err sch0127` on one line returns `SCH0099`. The reference form is `!`, Enter, then `err sch0127`. | `tutorials.js:107`, `:110` |
| 3 | **Lesson 8 contradicts itself [ran].** It says an IP set on a physical card gives `SCH1967`, then `SCH1966`. The engine and reference say `SCH1966`; `SCH1967` is a digital set on a virtual loop. | `tutorials.js:278` |
| 4 | **Lesson 7's `SLT` sample does not match the lab [read].** It shows 32/128 licences; the engine has 88/336. | `tutorials.js:254`, `src/store/rules.js` |

The walkthrough test misses #1 because it only checks that the session returns to `>` and printed something. It
should fail on unexpected error codes and check the resulting database.

### Labs and tickets that block each other

| # | Defect |
|---|---|
| 5 | **Doing lab 6 makes lab 25 impossible as written [ran].** Lab 6 moves the set away from `004 0 02 00`; lab 25 clones from that TN (`SCH0128`). |
| 6 | **Doing lab 7 makes ticket 106 unsolvable as written [ran].** Lab 7 deletes `004 0 03 02`; the ticket needs it enabled and reports it as "still DSBL" when it no longer exists. |
| 7 | **Tickets 101, 102 and 105 inject nothing in the Option 11C profile [ran]**, yet can still be started. |
| 8 | **Passed labs turn back to TODO [ran].** Any later unsaved change un-passes every earlier "saved" lab. Switching profile resets the database, so 36/36 can never be shown. |

### Progress and grading

| # | Defect |
|---|---|
| 9 | **Labs pass without the skill [ran].** Lab 11 (call trace) passes once a call is placed, without `TRAC`. Lab 12 passes without LD 117. Lab 9 (PRI restore) passes with two Inspect clicks and zero commands typed. |
| 10 | **Progress is lost [read].** Only "lesson read" is stored. A page refresh loses the study log, and with it the command-checked labs. |
| 11 | **Changing side-panel tab resets work [read].** Tabs unmount, so quiz answers, the walkthrough step and "ticket started" are lost. Ticket 104 sends you to Inspect, which resets that same ticket to READY. |
| 12 | **Exam mode only hides the panel [read].** There is no task, timer or score, and turning it on also triggers #11. |
| 13 | **The study log's "DB updated" note can never appear [read].** The comparison runs before the command is processed (`src/ui/App.jsx:47`). |
| 14 | **The quiz can be guessed [ran].** The correct answer is option B in 31 of 48 questions and never D. Options are not shuffled. |

### Fidelity gaps

| # | Gap |
|---|---|
| 15 | **Real loader commands are reported as invalid [ran].** `STAT`, `SEND`, `FORC`, `MON`, `HALT`, `LON` and `LOF` are `[NTP]` commands (reference 1.5) but return `OVL013`. Their output is `[UNV]`, so the side panel should say "real command, not simulated". |
| 16 | **Access levels and idle logout are not simulated [ran].** `OVL309` and `OVL429` are documented but never raised, and `LOUT` can be set in LD 17 with no effect. |
| 17 | **Lessons carry no "approximated" labels [ran].** Some present `[UNV]` behaviour as fact: `NEW 5` in LD 11, the `LUC` layout, `CARD DSBL`, `UNIT BUSY`. The Explain panel does badge these. |
| 18 | **21 prompts have no help text of their own [ran]**, mostly `REQ`/`TYPE`/`FEAT` in LD 14-17, 86, 87, 90 and 97, which are the hardest overlays for a beginner. |
| 19 | **The call simulator ignores hardware state [ran].** It connects sets on a disabled card and calls an unregistered IP phone. |

## 2. What is missing as training

- **Symptom-only diagnosis.** Tickets mostly name the cause. Ticket 108 lists all three faults and their overlays.
- **Independent work.** Every lab shows its full answer next to the goal, so there is no step between copying and
  being on your own.
- **Checking for side effects.** A fix that also breaks another phone still passes.
- **Error recovery.** 36 of the 59 error codes never appear in the quiz, including common ones such as `SCH0127`,
  `SCH0128` and `SCH0099`.
- **Reading printouts.** Nothing drills reading a TNB, DNB or RDB, which is most of the daily job.
- **Trouble tickets across the system.** 17 of 30 overlays never appear in a ticket, including LD 14, 22, 90 and 80.
- **A path.** Nothing says what to do next or which topics are weak.

## 3. Recommended additions, in order

Effort is relative: S, M or L.

### Stage 1: make existing training trustworthy

1. **Fix items 1-4, 13 and 14**, and make the walkthrough test check results. (S)
2. **Isolated labs. (M)** "Start lab" loads a known starting database for that lab and sets the working database
   aside; "Finish" restores it. This resolves 5-8 and allows a "Retry" button.
3. **Remembered progress. (S)** Store passes with a date, quiz answers and walkthrough position under a new
   localStorage key. A pass stays passed. Resolves 10 and 11.
4. **Grade the action as well as the result. (S)** Lab 11 requires `TRAC`, lab 12 requires `STIP`, and lab 9
   requires `ENLL` plus `EST DCH`, counted from when the lab was started.

### Stage 2: new training abilities

5. **Hint ladder. (S)** Goal only, then a nudge, then the overlay, then exact input. Record how many were used.
6. **Printout reading drills. (M)** Generate a TNB, DNB, RDB or `STAT` from the lab database and ask about it:
   "Who holds MARP?", "Why can this set not dial long distance?". The formatters already exist, so questions can
   be varied endlessly without inventing switch behaviour.
7. **Prompt drills. (S/M)** "You are at `TGAR` in LD 11, what does it control?" or "what comes after `CUST`?",
   generated from the prompt tables. Use only prompts not tagged `approx`.
8. **Error clinic. (M)** Short labs that start in an error: cause it, look it up with `!` / `ERR`, recover.
9. **Symptom-only tickets with random faults. (M)** Pick from a fault list, vary the TN and DN, describe only what
   the user would say. Grade the fix, the save, and collateral changes by comparing against the expected result.
10. **Real exam mode. (M)** A timed set of tasks with the panel reduced to the task text, then a debrief: score,
    commands used, errors hit, lessons to revisit.

### Stage 3: guidance and depth

11. **Learning path. (M)** Beginner, station technician and trunk/dial-plan tracks, with a "next step" card based
    on progress and missed questions.
12. **Live coaching in Explain. (M)** After the same error twice, explain the likely mistake. Warn on unsaved
    changes at `LOGO`. This stays in the side panel, never in the terminal.
13. **Access levels and lockout practice. (S/M)** `ADMIN2` limits and `OVL309`. Needs a source for what each level
    may load.
14. **Deeper LD 15, ACD and night service. (L)** Needs reference material first, per the "never invent" rule.

The best source of new authentic material is still the capture list in `agents/cs1000-reference.md` section 11.
All of those captures are read-only on the real switch.

## 4. Not recommended now

- More overlays: 30 is ample, and the unsourced ones would be guesses.
- More labs in the current shared-database format, for the reason in the summary.
- A server or accounts: the single-file, offline design is a strength.

## 5. Small housekeeping

- `agents/cs1000-reference.md` line 5 points to `agents/2026-12-27-plan-review.md`, which is not in the repo.
- `src/teach/guide/tutorials.js` is 1,289 lines; split lessons, links and walkthroughs before adding content.
- `agents.md` still says "pending `npx vitest run`", while the Pages workflow already runs the tests on every push.
