# PBX CLI Practice Lab & Guided Tutorial Workbench

**Learn enterprise PBX terminal commands safely in your browser.** An interactive, zero-backend **PBX CLI Practice Lab & Guided Tutorial Workbench** for practicing CS 1000-style overlay programming (`LD 10`, `LD 11`, `LD 20`, `LD 22`, `LD 32`, `LD 43 EDD`, `LD 60`, `LD 80`, `LD 86`, `LD 87`, `LD 90`, `LD 95`, `LD 96`, `LD 117`), Terminal Number (`l s c u` and `c u`) addressing, TDM/IP station provisioning, PRI/D-channel diagnostics, and ESN dial-plan routing—without touching a live production telephone switch.

**Live Browser App:** [https://lavdiu.github.io/CS1K-EMU/](https://lavdiu.github.io/CS1K-EMU/)  
Runs 100% client-side in JavaScript with **no server-side processing**, packaged via Vite (`vite-plugin-singlefile`) into a standalone `dist/index.html` that runs on GitHub Pages, Apache/Nginx, or directly from disk over `file://`.

> **Disclaimer:** This is an unofficial, free, non-commercial learning tool. It is **not** affiliated with, endorsed by, sponsored by, or supported by Avaya LLC, Nortel Networks, or any of their affiliates or successors. Avaya, Meridian, Meridian 1, Communication Server 1000 and CS 1000 are names or trademarks used by Avaya LLC or its affiliates; Nortel and Nortel Networks are names or trademarks of Nortel Networks or its successors; all other names belong to their respective owners. They are used only to say which phone systems the lessons are about. The project contains no vendor firmware, software or manuals. It is provided as is, without warranty, and must not be relied on for work on a live phone system. [Full legal notice](https://lavdiu.github.io/CS1K-EMU/guide/legal.html)

---

## Why Use This PBX Practice Lab?

Legacy enterprise PBX switches use modal overlay programs (`LD xx`), blind password prompts, terse error codes (`OVL`, `SCH`, `DTA`, `XMI`), and explicit RAM-to-disk saves (`LD 43` → `EDD`) that make live trial-and-error risky on production hardware. This workbench recreates that command workflow inside an isolated browser sandbox paired with real-time explanations:

* **Voice & Telecom Engineers:** Practice station Moves, Adds, and Changes (MACs), Terminal Number formatting, trunk/route translations, Q.931/SIP signaling traces, and Dual-CPU failover safely.
* **Helpdesk & Tier-2 Support Techs:** Troubleshoot simulated line outages, disabled loops/cards, unregistered IP sets, SIP trunk failures, and broken ESN dial plans using built-in **Break-Fix Helpdesk Tickets**.
* **Students & Self-Learners:** Follow **46 structured lessons** (with plain-English PBX lingo & command decoder), **80 quiz drills**, **24 runnable command scripts** with step-by-step playback, and **62 self-verifying hands-on labs**.

---

## Key Features

### 1. Authentic TTY Command Terminal (Left Pane)
Powered by `@xterm/xterm` (`@xterm/addon-fit`) over a DOM-free terminal engine (`src/engine/`):
* **Real Login & Loader Lifecycle:** Idle port banner (`OVL111 IDLE 0`), `LOGI`, non-echoing `PASS?` prompt, invalid login lockouts (`OVL428` / `OVL400`), bare `>` loader prompt, `WHO`, `ERR <code>`, `OVL000`, `OVL013`, `OVL003`, and `LOGO` session-duration summary.
* **Classic Overlay Navigation & Optional Tab-Complete:** Supports `****` (abort to `>`), `**` (restart transaction at `REQ`), `*` (re-ask last prompt), `?` prompt help, shortest unique prefix abbreviations (`SCH0099` on ambiguity), `!` loader shell-out, `Enter` defaults, `X` field clearing, `ECHG YES` / `ITEM` targeted edits, and a togglable **Tab Complete** switch in the toolbar.
* **Dual Hardware Addressing Profiles & Multi-Customer:**
  * **CS 1000E style (default):** Four-part `l s c u` Terminal Numbers (`Superloop Shelf Card Unit`), virtual superloop `096` for IP phones, T1 `PRI` (23B+D) & E1 `PRI2` (30B+D) spans, and Multi-Customer (`CUST 0`, `CUST 1+`).
  * **Option 11C style (toolbar switcher):** Compact `c u` physical card/unit Terminal Numbers alongside `096` virtual IP superloops.
* **Serial Output Pacing:** Switch between `Instant` output and realistic `9600 baud` serial terminal pacing.

### 2. Working Memory (RAM) vs. Saved Database (`LD 43` `EDD`)
Models the split between volatile configuration memory and non-volatile disk backup using browser `localStorage`:
* **Working Copy (`cs1000.work.v1`):** Updated immediately when an overlay transaction commits (while ignoring volatile runtime simulation logs) and retained across browser refreshes.
* **Saved Copy (`cs1000.saved.v1`):** Updated **only** when you execute `LD 43` → `EDD`, immediately clearing the dirty-memory indicator.
* **Lab Backup & Import Dropdown:** Dirty-memory warning pill, **Reload system** (rolls back uncommitted RAM changes to the last `EDD` snapshot), **Reset lab**, and a grouped **Data / Backup** menu for **Export JSON**, **Import JSON**, and **Import TNB** (`LD 20` → `PRT TNB` text dump parser).

### 3. Context-Aware Learning Side Panel (Right Pane)
Progress (passed labs, hints used, learning path, quiz answers, walkthrough position, study log) is kept in the browser across reloads.

**Exam mode** draws 3 labs and 2 tickets for a 30-minute timed run without hints, then shows a score, the errors you hit and lessons to revisit. It can also just hide the panel for unassisted CLI recall.
* **Explain:**
  * Live overlay and current-prompt reference synchronized to what you are typing, with plain-English explanations.
  * Explicit **Approximated** (`approx`) fidelity badge whenever an unverified convenience feature is displayed.
  * **Coach:** after the same message twice at one prompt it explains the likely mistake in plain English, and it warns about unsaved changes around `LOGO`. A dot on the tab shows when it has something to say. Never in the terminal, and off in exam mode.
  * **Last Error** decoder, unsolicited console event log, and downloadable Markdown **Study Log** (`cs1000-study-log.txt`).
  * Searchable **26 Class of Service (`CLS`)** and **26 Key (`KEY`)** glossaries.
* **Guide:**
  * **Path:** Three learning paths (Beginner, Station technician, Trunks & dial plan) with a next step, and lessons worth repeating based on missed quiz questions.
  * **Symptoms:** Nine troubleshooting guides that start from what the user says ("my phone is dead", "callers cannot reach us"). One check at a time, each with a replayed example of the fault, what it means and the fix.
  * **Lessons (46 lessons in 7 tracks):** Start here, Basics, Cards & loops, Phones & names, Troubleshoot, Trunks & dial plan, IP & features. Every terminal example is replayed through the engine when it is shown, so it always matches the lab. Track filter, search, saved read/unread badges, and links to matching labs & walkthroughs.
  * **Loads (37 full pages, one per `LD`):** What it does, when to use it, every request or command, every prompt, replayed examples with notes, common mistakes, how to check and undo, and what is not confirmed. Also opens from Explain for the load you are in.
  * **PBX Lingo & Command Decoder:** Plain-English glossary for non-PBX learners.
  * **Quiz (80 questions):** Categorized drills (`Overlays`, `Errors`, `CLS & Keys`, `Scenarios`, plus a `Missed` review filter) with answer explanations and score tracking.
  * **Practice:** Endless generated questions. *Read printouts* shows a new TNB, DNB, RDB or `STAT` each time and asks what it means; *Know the prompts* asks what a prompt controls and what comes next. Both use only confirmed output and prompts.
  * **Reference:** Loader and overlay cheat sheets, hardware/key matrices, and live search across all **37 overlays** and error codes.
  * **Walkthroughs (24 annotated scripts):** Step-by-step terminal workflows with **Send Next Step**, **Paste & Run All**, and **Copy Script**.
  * **Web pages:** the build also writes every lesson, symptom guide and load as a plain page under `guide/`, plus `sitemap.xml`, so search engines can index them.
* **Inspect:**
  * Expandable **Hardware Tree** (`Superloops` / `Option 11C Cabinet` → `Shelves` → `Cards` → `Units`, T1/E1 `PRI` loops, `D-Channels`).
  * **Interactive Desk Phone Simulator (`PhoneKeymap`):** Click phone keys to test live calls, Transfer (`TRN`), Call Park (`PRK`), Call Forward (`CFW`), Voicemail lamp (`MWK`/`MWA`), Call Pickup (`PUA`/`RNP`), and Ringing vs. Silent shared lines (`SCR` vs. `SCN`).
  * **ACD Queue & Agent Simulator (`LD 23`):** Log stations in/out as ACD agents, toggle Ready / Make Busy, test longest-idle routing, queue waiting, auto-dispatch, and `NCFW` overflow.
  * **Live ISDN Q.931 (`LD 96 ENL MSGI`), SIP Signaling Trace (`LD 117 ENL SIPT`), & CDR/SMDR Feed:** Watch real-time Q.931 (`SETUP`/`CONNECT`/`DISCONNECT` + Q.850 cause codes), SIP (`INVITE`/`100`/`180`/`200 OK`/`ACK`/`BYE`), and live CDR accounting records.
  * **Second technician** on TTY 01 (to practice `WHO` and `OVL429`), **DN Directory**, live **Working vs. `EDD` Diff Summary**, **Fault Injection**, **E1 `PRI2` & Multi-Customer (`CUST 1+`) Quick Provisioning**, and **Dial-Plan Route Tracer**.
* **Labs:** each lab or ticket starts on its own fresh database; your own database is set aside and restored when you finish. Steps and hints are shown one at a time, and the fewest hints you needed are kept as your score.
  * **62 Guided Labs** spanning Phases 1–5, Lines & Cards, Error Clinic and Option 11C (`c u`), exercising all **37 overlays** (`LD 2`–`LD 137`)—automatically verified against live working memory and saved `EDD` state.
  * **Work Orders:** an endless supply of plain requests (new starter, leaver, office move, new owner of a desk, shared line, wall phone). They name no load and no port; any correct result passes, and the grade also looks at side effects and the save.
  * **Random Faults:** an endless supply of line and card faults (port, card, shelf, loop, phone, cable) on randomly placed phones. Desk checks in the side panel find faults outside the switch; the grade also looks at side effects and the save.
  * **Error Clinic (labs 55-62):** the instructions are wrong on purpose. Run into the message, look it up with `!` and `ERR`, and reach the goal another way.
  * **Random Tickets:** an endless supply of complaints about phone features, trunks and the dial plan. They say only what people notice; the grade covers the fix, side effects and the save.
  * **12 Break-Fix Helpdesk Tickets:** Realistic trouble tickets (station/card outages, Option 11C, ESN dial-9 regressions, SIP trunk outages, Dual-CPU split/clock failures) where you diagnose symptoms in CLI printouts, repair the fault, and persist via `LD 43 EDD`.

---

## Implemented Overlays (37 Total)

| Functional Area | Overlays & Key Subcommands |
| :--- | :--- |
| **Print, Audit & Time** | `LD 2` (Time, Date & `TDST`/`SDST`/`FWTM`/`BWTM` Daylight Saving), `LD 20` (`PRT`: `TNB`, `DNB`, `LUDN`, `LUVU`, `LUU`, `LTN`, `LUC`), `LD 21` (`CDB`, `RDB`, `LTM`), `LD 22` (`ISS`, `ISSP`, `SLT`, `PRT ADAN`), `LD 81` (`LST`/`CNT`), `LD 83` (`DNL`) |
| **Stations, Consoles & Caller ID** | `LD 10` (Analog `500` sets), `LD 11` (Digital & IP sets, `MOV`, `CPY`, `CHGTYP`), `LD 12` (Attendant Consoles `2250`/`ATT`), `LD 95` (`CPND` / `NAME` directory) |
| **Maintenance, Trunks, HA & IP/SIP** | `LD 30` (Loop status), `LD 32` (`STAT`, `LDIS`, `DISU`/`ENLU`, `DISC`/`ENLC`, `IDC`/`IDU`), `LD 37` (TTY/SDI I/O ports), `LD 43` (`DAT`, `EDD` database dump), `LD 45` (Background Signaling & Diagnostics), `LD 48` (`STAT ELAN`), `LD 60` (`PRI` & E1 `PRI2` loop stat/enable/disable), `LD 73` (Digital Clock Sync `PREF`/`SREF`/`STAT CLK`), `LD 80` (`TRAC`/`TRAD`/`TRIP` call trace), `LD 96` (`DCH` D-channel & live `ENL MSGI`/`MSGO`/`PLOG` Q.931 trace), `LD 117` (`OAM` `=>` IP telephony, zones, `NEW/PRT/STAT/ENL/DIS SIP` & `ENL SIPT`/`PLOG SIP` trace), `LD 135` (Dual-CPU HA `SCPU`/`SWACT`/`SPLIT`/`JOIN` & `CCED`), `LD 137` (`CIOD`) |
| **System, Dial Plan & Features** | `LD 14` (Trunk members), `LD 15` (`CDB` customer gates, `CDR_DATA`, Multi-Customer `CUST 1+`), `LD 16` (`RDB` route data block), `LD 17` (`ADAN`, `PWD`, `CEQU`), `LD 18` (`SSC` Speed Call & `GHT` Group Hunt), `LD 23` (`ACD` queues), `LD 49` (`FCR` toll blocking & `IDC` incoming DID conversion), `LD 56` (`FTC` Flexible Tones & Cadences), `LD 57` (`FFC` Flexible Feature Codes), `LD 86` (`ESN`/`RLB`/`DGT` route lists & digit manipulation), `LD 87` (`NCTL`/`CDP`/`FCAS` ESN access & steering), `LD 90` (`NET`/`SPN`/`NPA`/`NXX` translation), `LD 93` (Multi-Tenant Service), `LD 97` (`SUPL Vxxx` virtual superloops) |

---

## Quick Start

1. Open the hosted app at **[https://lavdiu.github.io/CS1K-EMU/](https://lavdiu.github.io/CS1K-EMU/)**, open `dist/index.html` directly in any modern browser, or load `http://localhost/CS1000/` when hosted locally.
2. Click the terminal pane and press **Enter** to wake `TTY 00`.
3. Log in at the prompt:
   * User command: `logi admin1` (or `admin2`)
   * Password (`PASS?`): `0000` *(typed blind—no characters echo to screen)*
4. Try a quick diagnostic sequence at the `>` loader prompt:
   ```text
   > ld 22
   PT2000
   REQ issp
   ```
   Press `****` to exit back to `>`, then open **Guide** or **Labs** in the right pane to start practicing.

---

## Frequently Asked Questions (FAQ)

**Does this app require a backend server or database?**  
No. Everything—terminal parsing, overlay state machines, route tracing, labs, and quizzes—runs locally in your browser using JavaScript ES modules and `localStorage`.

**How accurate are the terminal outputs?**  
Verified terminal syntax and printout layouts are documented in [agents/cs1000-reference.md](agents/cs1000-reference.md) with `[NTP]` (documentation) and `[CAP]` (switch capture) tags. Any behavior inferred or added for practice convenience is marked `[UNV]` in the reference, tagged `approx` in code, and visibly labeled **Approximated** in the Explain panel.

**Can I import station data from an existing printout?**  
Yes. Use **Import TNB** in the top toolbar to parse standard `LD 20` → `PRT TNB` text output into the lab's working database (avoid uploading sensitive production data).

**What happens if I make a mistake in an overlay?**  
Press `**` to restart the current transaction at `REQ`, press `****` to abort back to the `>` loader prompt, or click **Reload system** in the toolbar to discard uncommitted working-memory edits back to your last `LD 43` → `EDD` save.

---

## Publishing to GitHub Pages

This repository ships with [deploy-pages.yml](.github/workflows/deploy-pages.yml) and `public/.nojekyll`. Because `vite.config.js` sets `base: './'` with `vite-plugin-singlefile`, the built bundle works cleanly from root domains or repository subpaths:

1. Push `main` to GitHub (`origin`).
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The workflow runs `npm ci`, `npm run typecheck`, and `npm run build`, then deploys `dist/` automatically.

---

## Development & Testing

**Tech Stack:** Vite 6, native ES modules, Preact + `@preact/signals`, `@xterm/xterm`, Vitest, JSDoc type-checking (`tsc --noEmit`).

```pwsh
# Install dependencies
npm install

# Run JSDoc static type checks
npm run typecheck

# Build single-file bundle to dist/index.html
npm run build

# Watch mode during local development
npm run watch

# Run unit & golden-transcript test suite
npx vitest run
```

---

## Repository Structure

```text
CS1000/
├── index.html                  # App shell entry point
├── vite.config.js              # Vite + vite-plugin-singlefile config
├── jsconfig.json               # JSDoc TypeScript checking config
├── package.json                # Project metadata & npm scripts
├── src/
│   ├── main.js                 # Wires store, persistence, session, overlays, and UI
│   ├── engine/                 # DOM-free TTY session, overlay runner, route tracer, 30 overlays/
│   ├── store/                  # Schema, seed DB, validation rules, localStorage, TNB importer
│   ├── teach/                  # Lessons, walkthroughs, quizzes, overlay/CLS/KEY docs, labs, tickets, exam, progress, coach, learning path
│   └── ui/                     # xterm view, Toolbar, Explain, Guide, Inspect, PhoneKeymap, Labs
├── tests/
│   ├── harness.js              # Golden transcript replay harness
│   ├── transcripts/            # Character-exact TTY session transcripts
│   └── unit/                   # Session, runner, persistence, TN, Phase 1–5, guide/lab, and training tests
└── agents/                     # Reference behavior notes ([NTP] / [CAP] / [UNV])
```

---

## Related Topics

`pbx-training` · `telecom-lab` · `pbx-cli` · `overlay-commands` · `tty-terminal` · `xterm-js` · `voip-training` · `tdm-pbx` · `esn-routing` · `pri-diagnostics` · `helpdesk-labs` · `preact` · `browser-sandbox` · `static-web-app`
