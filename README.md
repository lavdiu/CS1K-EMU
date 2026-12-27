# CS 1000 Terminal Emulator & Learning Workbench (`CS1K-EMU`)

A 100% browser-based, client-side JavaScript emulator of the **Nortel / Avaya Communication Server 1000 (CS 1000)** administration terminal, paired with a context-aware side panel for learning CS 1000 commands safely without touching a live production PBX.

Runs completely in the browser with **no server-side processing**—compiled via Vite (`vite-plugin-singlefile`) into a single portable `dist/index.html` that works both from a web server and directly over `file://`.

---

## Features

### 1. Authentic TTY Terminal (Left Pane)
Powered by `@xterm/xterm` (`@xterm/addon-fit`) with a DOM-free JavaScript engine (`src/engine/`):
* **Real Login & Loader Flow:** Idle TTY header (`OVL111 IDLE 0`), `LOGI`, blind `PASS?` entry (no echo), `OVL428` / `OVL400` port lockout, bare `>` prompt, `WHO`, `ERR <code>`, `OVL000`, `OVL013`, `OVL003`, and `LOGO` with session duration.
* **Overlay Conventions:** Supports `****` (abort to `>`), `**` (restart transaction at `REQ`), `*` (re-ask prompt), `?` and prefix abbreviations at colon prompts (`SCH0099`), `!` loader shell-out, `Enter` for defaults, `X` field clearing, and `ECHG YES` / `ITEM` quick edits.
* **System Profiles:** Defaults to **CS 1000E Release 7.5** (`l s c u` Terminal Numbers + virtual superloop `096` IP sets + `loop ch` PRI spans), with a toolbar switcher for **Meridian 1 Option 11C** (`c u` physical TNs + `096` virtual IP sets).
* **Output Pacing:** Toggle between `Instant` and `9600 baud` serial-style pacing.

### 2. Working Memory (RAM) vs. Saved Database (`LD 43` `EDD`)
Mirrors real CS 1000 persistence in `localStorage`:
* **Working Copy (`cs1000.work.v1`):** Updated immediately when transactions commit and preserved across browser refreshes.
* **Saved Copy (`cs1000.saved.v1`):** Updated **only** when you run `LD 43` → `EDD`.
* **Toolbar Controls:** Unsaved-changes indicator, **Reload system** (discards uncommitted RAM changes back to the last `EDD` backup), **Reset lab**, **Export JSON**, **Import JSON**, and **Import TNB** (parse real `LD 20` → `PRT TNB` printouts into the emulator).

### 3. Learning Side Panel (Right Pane, Hideable via **Exam mode**)
* **Explain:** Live overlay summary, active prompt guide, `Approximated` badge whenever unverified (`approx`) behavior is shown, Last Error decoder, unsolicited console event log, and searchable `CLS` & `KEY` glossaries.
* **Guide:**
  * **Lessons (6-part reading course):** Covers TTY basics, RAM vs. `EDD`, hardware addressing, `KEY`/`CLS`/`MARP`, diagnostics (`LD 32`/`60`/`96`/`80`), and ESN "Dial 9" routing—with read-progress tracking.
  * **Reference:** Loader & overlay cheat sheets plus live search across all **30 implemented overlays** and all error codes.
  * **Walkthroughs:** Annotated end-to-end command scripts with **Copy Script** and **Paste & Run in Terminal** buttons.
* **Inspect:** Expandable hardware tree (`Superloops` / `Option 11C Cabinet` → `Shelves` → `Cards` → `Units`, `PRI` loops, `D-Channels`), DN directory, working-vs-`EDD` diff summary, fault injection (`XMI001`, `DTA021`, `DTA023`, `TIM001`, `AUD000`), IP registration toggle, simulated active calls (for `LD 80`), and a **Dial-Plan Route Tracer** (`AC1` → `LD 90` → `LD 86` `RLI` → `LD 87` `NCTL`/`FRL` → `DMI`).
* **Labs:** **18 guided tasks** across station MACs (`LD 10`, `11`, `95`, `32`, `43`), fault troubleshooting (`LD 32`, `60`, `96`, `80`, `117`), dial plan/ESN (`LD 117`, `97`, `90`, `87`), and speed-call/feature overlays (`LD 18`, `23`, `57`), checked automatically against the live store.

---

## Implemented Overlays (30 Total)

| Category | Overlays |
| :--- | :--- |
| **Print & Time** | `LD 2` (Time/Date), `LD 20` (`PRT` `TNB`/`DNB`/`LUDN`, `LUVU`/`LUU`/`LTN`), `LD 21` (`CDB`, `RDB`, `LTM`), `LD 22` (`ISS`, `ISSP`, `SLT`, `PRT ADAN`), `LD 81` (`LST`/`CNT`), `LD 83` (`DNL`) |
| **Stations & Names** | `LD 10` (Analog `500`), `LD 11` (Digital & IP sets), `LD 95` (`CPND` / `NAME`) |
| **Maintenance & IP** | `LD 30` (Loops), `LD 32` (`STAT`, `LDIS`, `DISU`/`ENLU`, `DISC`/`ENLC`, `IDC`/`IDU`), `LD 43` (`DAT`, `EDD`), `LD 48` (`STAT ELAN`), `LD 60` (`PRI` loops), `LD 80` (`TRAC`/`TRAD`/`TRIP`), `LD 96` (`DCH`), `LD 117` (`OAM` `=>`), `LD 135` (`CCED`), `LD 137` (`CIOD`) |
| **Config, Dial Plan & Features** | `LD 14` (Trunks), `LD 15` (`CDB` gates), `LD 16` (`RDB`), `LD 17` (`ADAN`, `PWD`, `CEQU`), `LD 18` (`SSC` Speed Call), `LD 23` (`ACD`), `LD 57` (`FFC`), `LD 86` (`ESN`/`RLB`/`DGT`), `LD 87` (`NCTL`/`CDP`/`FCAS`), `LD 90` (`NET`/`SPN`/`NPA`/`NXX`), `LD 97` (`SUPL Vxxx`) |

---

## Quick Start

1. Open the hosted site on GitHub Pages (once enabled: `https://lavdiu.github.io/CS1K-EMU/`), open `dist/index.html` directly in a browser, or visit `http://localhost/CS1000/dist/` if served locally.
2. Click the terminal pane and press **Enter** to wake `TTY 00`.
3. Log in with:
   * Username: `logi admin1` (or `admin2`)
   * Password: `0000` (typed blind—no characters echo at `PASS?`)
4. Open the **Guide** or **Labs** tab in the right panel to follow lessons, walkthroughs, or hands-on tasks.

---

## Publishing to GitHub Pages

This repository includes [deploy-pages.yml](.github/workflows/deploy-pages.yml) and `public/.nojekyll`, and `vite.config.js` uses `base: './'` with `vite-plugin-singlefile` so it runs cleanly under any subpath:

1. Push `main` to GitHub (`origin`).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. GitHub will automatically run `npm ci`, `npm run typecheck`, and `npm run build`, then publish `dist/` to `https://lavdiu.github.io/CS1K-EMU/`.

---

## Development & Testing

**Stack:** Vite, native ES modules, Preact + `@preact/signals`, `@xterm/xterm`, Vitest, JSDoc (`tsc --noEmit`).

```pwsh
# Install dependencies
npm install

# Type-check JSDoc types
npm run typecheck

# Build single-file production bundle to dist/index.html
npm run build

# Watch mode during development
npm run watch

# Run unit and golden-transcript tests
npx vitest run
```

---

## Repository Structure

```text
CS1000/
├── index.html
├── vite.config.js
├── jsconfig.json
├── package.json
├── src/
│   ├── main.js                 # Wires store, persistence, session, overlays, and UI
│   ├── engine/                 # DOM-free TTY session, overlay runner, formatters, route tracer, overlays/
│   ├── store/                  # Schema, Acme seed DB, derived rules, transactions, localStorage, TNB importer
│   ├── teach/                  # Original tutorials, overlay/prompt docs, guided labs, fault/call simulator
│   └── ui/                     # xterm view, Preact Toolbar/Panel/Explain/Guide/Inspect/Labs, styles
├── tests/
│   ├── harness.js              # Golden transcript replay harness
│   ├── transcripts/            # Character-exact capture/NTP session transcripts
│   └── unit/                   # Session, runner, persistence, TN, Phase 1-5, and guide/lab tests
└── agents/                     # Build plan, verified CS 1000 reference, and review notes
```

---

## Fidelity & Reference Policy

Terminal outputs and command rules are documented in [agents/cs1000-reference.md](agents/cs1000-reference.md) and tagged `[NTP]` (manuals), `[CAP]` (real captures), or `[UNV]` (unverified). Any unverified command or printout implemented for usability is tagged `approx` in code and badged **Approximated** in the side panel rather than presented as verified switch output. All explanatory prose is original; no copyrighted manuals are included in this repository.
