# CS 1000 Terminal Emulator & Learning Workbench: Build Plan

Revision 2 (2026-12-27). Replaces Gemini's first plan after an independent review; what changed and
why is in `agents/2026-12-27-plan-review.md`. Facts about the real system live in
`agents/cs1000-reference.md` and are not repeated here.

## 1. Goal

A browser page that behaves like the administration terminal of a Nortel/Avaya CS 1000 PBX, so the
commands can be learned safely. Two panes:

1. **Terminal** (left): prints and accepts exactly what the real system does, as far as we can verify.
2. **Side panel** (right): explains the overlay and prompt you are on, decodes error codes, shows the
   live state of the emulated switch, and runs guided labs. One toggle ("Exam mode") hides it.

Everything runs in the browser. No backend.

## 2. Principles (these override convenience)

1. **Never invent switch behaviour.** A prompt, banner, error code or printout goes into the terminal
   only if `cs1000-reference.md` backs it. Each one carries a fidelity level in code:
   - `capture`: matches a real pasted session
   - `ntp`: matches the manuals
   - `approx`: best guess; the side panel shows an "approximated" badge whenever such output is on
     screen
2. **The terminal stays authentic.** No hints, colours or friendly text in the terminal stream. All
   teaching goes in the side panel.
3. **Engine and UI are separate.** The engine is plain JavaScript with no DOM access, driven by
   characters in and text out, so it can be tested from Node.
4. **Working memory vs saved database.** Changes take effect immediately but survive a simulated
   reload only after `LD 43` → `EDD`, as on the real system.
5. **Build in vertical slices.** Each phase ends with something usable, verified against transcripts.

## 3. Target system

One profile only until the optional last phase:

| Aspect | Value |
|---|---|
| System | CS 1000E, Release 7.5 (`VERSION 4121`, `RELEASE 7`, `ISSUE 50 Q +`) |
| TN format | `l s c u`, printed `004 0 05 00` |
| Login | Named login: `ADMIN1` / `0000`, `ADMIN2` / `0000` |
| Port | `TTY 00`, user classes `SCH MTC BUG` |

Release 7.5 is chosen because the manuals we could read in full are 7.5. If the workplace system
turns out to be a different type or release, change this table first (see §12).

## 4. Stack

| Need | Choice | Why |
|---|---|---|
| Modules and build | **Vite**, native ES modules | Normal `import`/`export`; no hand-rolled namespace |
| Portable output | **vite-plugin-singlefile** | Build produces one `dist/index.html` that opens by double-click on a PC with no server |
| Terminal | **@xterm/xterm** + **@xterm/addon-fit** | Scrollback, selection, copy/paste, resize; delivers keystrokes one at a time so the engine controls echo |
| Side panel | **Preact** + **@preact/signals** | Small; panel re-renders from engine state without manual DOM code |
| Tests | **Vitest** | Runs engine and transcript tests in Node |
| Language | JavaScript with JSDoc types and `// @ts-check` | Requested language; still catches shape errors in the data model |
| Persistence | `localStorage` | State is small JSON |

No runtime dependency beyond xterm and Preact. Do not add a state-management or CSS framework.

**Workspace constraints** (from the owner's machine setup):

- Apache already serves this folder. View the build at `http://localhost/CS1000/dist/`. Do not start
  another server (`vite dev`, `vite preview`, `python -m http.server`…). Use `vite build --watch`
  while developing.
- Set `base: './'` in `vite.config.js` so the build works under a subpath and from `file://`.
- Do not run the test suite unless the owner asks in the current conversation. Write the tests, give
  the command (`npx vitest run`), and fix from the failures they report. Lint, type-check and build
  may be run freely.
- Do not commit, push or otherwise write to git unless asked.

## 5. Directory layout

```text
CS1000/
├── index.html
├── vite.config.js
├── package.json
├── src/
│   ├── main.js                    # wires terminal, engine, panel
│   ├── engine/
│   │   ├── session.js             # char stream in, text out; login, `>` loader, shell-out
│   │   ├── runner.js              # runs overlay scripts; handles ****, **, *, ?, !, abbreviations
│   │   ├── prompt.js              # prompt formatting (colon vs 5-column padded) and input parsing
│   │   ├── tn.js                  # parse, validate, format terminal numbers
│   │   ├── errors.js              # code table with our own explanatory text
│   │   ├── format/                # printouts: tnb.js, dnb.js, stat.js, header.js …
│   │   └── overlays/              # ld02.js, ld10.js, ld11.js, ld20.js, ld22.js, ld32.js, ld43.js …
│   ├── store/
│   │   ├── store.js               # state, transactions, change events
│   │   ├── schema.js              # JSDoc types, schema version, migrations
│   │   ├── seed.js                # the default lab database
│   │   ├── rules.js               # cross-entity rules: DN conflicts, MARP, key ranges, licences
│   │   └── persist.js             # working copy vs saved copy in localStorage; export/import
│   ├── teach/
│   │   ├── explain/               # per-overlay prompt notes, CLS and key glossaries (own words)
│   │   └── labs/                  # lab definitions and their checks
│   └── ui/
│       ├── terminal.js            # xterm setup, pacing, paste handling
│       ├── Panel.jsx              # tabs: Explain, Inspect, Labs
│       ├── Explain.jsx, Inspect.jsx, Labs.jsx, Toolbar.jsx
│       └── styles.css
├── tests/
│   ├── harness.js                 # feeds a transcript to the engine and diffs the output
│   ├── transcripts/               # *.txt golden sessions
│   └── unit/                      # tn, rules, formatters
└── agents/                        # plan, reference, review
```

## 6. Engine design

### 6.1 Terminal contract

```js
const session = createSession({ store, clock, write });   // write(text) → terminal
session.input(chars);                                      // keystrokes or pasted text
session.onState(listener);                                 // { phase, overlay, prompt, tx, lastError, fidelity }
```

- The engine does the echo. It echoes what was typed, unchanged (the real system does not uppercase
  your input), handles Backspace, and suppresses echo at `PASS?`.
- A line is processed on Enter. Output lines end with `\r\n`.
- `clock` is injected so tests are deterministic and `LD 2` `STAD` can set the emulated time.
- Pasted multi-line text is fed line by line, waiting for each prompt, so scripts can be pasted the
  way technicians do on a real system.

### 6.2 Session phases

```text
IDLE ──Enter──▶ prints TTY header + OVL111 IDLE 0 + ">"
IDLE ──LOGI name──▶ PASSWORD ──ok──▶ LOADER (">")
PASSWORD ──bad──▶ OVL428, back to IDLE; after 3 → LOCKED (OVL400) for a configurable time
LOADER ──LD nn──▶ OVERLAY
OVERLAY ──**** or END──▶ LOADER (prints OVL000 path per reference)
LOADER ──LOGO──▶ IDLE (prints LOGGED OUT + SESSION DURATION)
any OVERLAY prompt ──!──▶ SHELL (one loader command) ──Enter──▶ same prompt
```

Loader commands in scope: `LD`, `LOGO`, `WHO`, `ERR <code>`, Enter (`OVL000`). An overlay we have not
built answers `OVL003 nn`; the side panel then says "not implemented in the emulator yet" so the
learner is not misled into thinking the real system lacks it.

Lockout defaults to the real 3 attempts but lasts 60 seconds, not 60 minutes, with the real values
explained in the panel. The toolbar can clear it.

### 6.3 Overlays are scripts, prompts are data

Gemini's plan had each prompt declare `validate` and `next` functions in one big object. Real
overlays branch on set type, on earlier answers and on existing data, and loop (`KEY`, `ITEM`, `FTR`);
expressed as a state table that becomes unreadable. Instead:

- **Flow is a generator function**, read top to bottom like the real session:

```js
export function* ld11(ctx) {
  ctx.banner('SL1000');
  ctx.memHeader();
  for (;;) {
    const req = yield ctx.ask(P.REQ);            // colon prompt: ?, abbreviations
    if (req === 'END') return;
    const type = yield ctx.ask(P.TYPE);
    const tn = yield ctx.ask(P.TN);
    if (req === 'NEW') yield* newSet(ctx, type, tn);
    else if (req === 'CHG') yield* changeSet(ctx, type, tn);
    // …
  }
}
```

- **Prompts are data.** Each overlay exports a table the runner and the side panel both read:

```js
export const P = {
  REQ:  { name: 'REQ', colon: true, choices: ['NEW', 'CHG', 'OUT', 'MOV', 'CPY', 'CHGTYP', 'END'],
          error: 'SCH0099', fidelity: 'ntp', explain: 'ld11.req' },
  TN:   { name: 'TN', parse: parseTn, error: 'SCH0124', fidelity: 'capture', explain: 'common.tn' },
  // …
};
```

- **The runner owns the conventions**, once, for every overlay: `****` (abort to `>`), `**` (drop the
  transaction, restart at `REQ`), `*` (re-ask), `?` and abbreviations at colon prompts, `!`
  shell-out, Enter for default, `X` prefix, printing the error code and re-asking on invalid input.
- **Dot-prompt overlays** (30, 32, 43, 48, 60, 80, 96, 135, 137) and LD 117 are command tables:
  `{ pattern, run, fidelity }` behind a shared command-line parser.
- **Linked overlays:** the runner lets LD 10, 11, 20 and 32 accept each other's requests at `REQ:`.

A page reload mid-overlay drops the session back to the idle terminal (as a dropped serial line
would); the database itself is safe because of §7.2.

### 6.4 Printouts

Formatters are pure functions `state → string[]`, one per printout, each tagged with a fidelity
level. The TNB formatter follows the layout rules in reference §6.5; the CLS block is rendered from a
fixed slot layout per set family, not from a list of flags.

## 7. Data model and storage

### 7.1 State

```text
meta        schemaVersion, release, systemName, dbSeq, dumps[] (for LD 43 DAT), clockOffset
accounts    [{ name, level, password }]                     + port lockout state
customers   { 0: { gates: { NET, FTR, TIM, RDR, LDN, … }, cpnd: { block, names: { dn: {name, xpln, fmt} } } } }
esn         { 0: { AC1, AC2, DLTN, TGAR, nctl: { ncos: frl }, dmi: {}, rli: {}, net: { spn, npa, nxx } } }
hardware
  superloops  { 4: { kind: 'IPMG', shelves: { 0: { cards: { 1: { code:'NT8D02', kind:'DLC', enabled }, … } } } },
                96: { kind: 'VIRTUAL' } }
  dloops      { 12: { kind: 'PRI', frame: 'ESF', enabled, dch: 5, channels 1..24 } }
  dchannels   { 5: { loop: 12, app: 'OPER', link: 'EST ACTV' } }
terminals   { '004 0 01 00': { kind:'set', type:'3904', des, cust, zone?, fdn, tgar, ncos, hunt, …,
                               cls: { slot: value }, keys: { 0: { feat:'SCR', dn:'4200', clid:0 }, … },
                               ftr: [], status:'IDLE'|'BUSY'|'DSBL', registered?: bool, ip?: … , date } }
routes      { 0: { tktp, dtrk, dgtp, icog, acod, targ, … } }
trunks      { '012 01': { type, rtmb:[route, member], … } }
zones       { 1: { intraBw, intraStrategy, interBw, interStrategy, intent } }
events      ring buffer of unsolicited messages
```

Derived, never stored: the DN index (`dn → appearances`), MARP holder checks, licence and TN counts
for the memory header and `SLT`, lists of unused units and DNs.

### 7.2 Transactions

An overlay script edits a draft. The runner commits it when the transaction ends normally and throws
it away on `**`, `****`, or a dropped session. `rules.js` validates at the same points the real system
does (per prompt where an error code exists; otherwise at commit).

### 7.3 Persistence

- `cs1000.work.v1`: the working copy, written after every commit, so a browser refresh loses nothing.
- `cs1000.saved.v1`: written only by `LD 43` → `EDD`.
- Toolbar: **Reload system** (replace working copy with saved copy, with a confirmation), **Reset
  lab** (both back to seed), **Export / Import** JSON.
- An "unsaved changes" indicator compares a hash of the two copies.
- `schemaVersion` plus a migration function per bump; an unreadable copy falls back to seed with a
  notice.

## 8. Seed database ("Acme")

Corrected to a hardware layout that can exist on a CS 1000E.

| Where | What |
|---|---|
| Superloop 4, shelf 0 (Media Gateway 1) | |
| card 1, NT8D02 digital | units 0–5: 3904 and 2616 sets, DNs 4200–4205; 6–15 free; 16–31 data units unequipped |
| card 2, NT8D02 digital | units 0–1 sets (4210, 4211); unit 2 a set left `DSBL` for a lab; rest free |
| card 3, NT8D09 analog | units 0–2: `500` sets 4100 (lobby), 4101 (fax), 4102 (warehouse, `DSBL`); rest free |
| card 4, NT8D14 universal trunk | units 0–3: COT trunks, route 1 |
| Virtual superloop 96 | `096 0 00 00`–`03`: IP sets (1140, 1120, 2004P2), DNs 4300–4303, zone 1, one unregistered |
| Digital loop 12 | T1 PRI: channels 1–23 on route 0, D-channel 5 on channel 24 |
| Routes | 0 = PRI, `ACOD 7000`; 1 = analog COT, `ACOD 7001` |
| Dial plan | `AC1 9`; NCOS 0–7 mapped to FRL 0–7; RLI 1 (local) and RLI 2 (long distance); a few NXX/NPA/SPN entries |
| Customer 0 | realistic gate values; CPND block with names for every DN |
| Voicemail | DN 5555 (a hunt target only; no voicemail system is emulated) |
| Zones | 1 (main office), 2 (branch) |
| Accounts | `ADMIN1`, `ADMIN2`, password `0000` |

One shared DN (4200 on two sets) and one set with voicemail keys are included so MARP and `MWK`
show up in printouts.

## 9. Side panel

- **Explain**: current overlay and prompt; what the prompt wants; valid answers; a short example.
  Glossaries for CLS codes and key features. "Last error" card decoding the most recent code. An
  "approximated" badge when anything on screen is `approx`. All text original.
- **Inspect**: hardware tree (superloop → shelf → card → unit) with status; DN directory; a diff of
  working copy vs saved copy; fault buttons from Phase 3 (unplug a set, drop the PRI).
- **Labs**: task list with automatic checks against the store.
- **Toolbar**: unsaved-changes indicator, Reload system, Reset lab, Export/Import, output pacing
  (instant / 9600 baud), Exam mode.

Design it as a tool, not a retro toy: the terminal is plain monospace on a dark ground; no CRT
glow or scanlines.

## 10. Phases

Every phase ends with: transcripts written for what it added, a build that opens from
`http://localhost/CS1000/dist/` and from `file://`, and the milestone table in `agents.md` updated.

### Phase 0: skeleton and session
- Vite project, xterm terminal, panel shell, toolbar.
- Store, seed, persistence (working vs saved copy), export/import.
- Session: idle header, `LOGI`, `PASS?`, `OVL428`, lockout, `>`, `OVL000`, `LOGO`, `WHO`, `ERR`,
  `OVL013`, `OVL003`.
- Runner with all input conventions; test harness.
- **Done when:** login, a mistyped command and logout match reference §1 character for character.

### Phase 1: look, don't touch
- `LD 20`: `PRT TNB`, `PRT DNB`, `PRT LUDN`, `LUVU`, `LUU` (approx).
- `LD 22`: `ISS`, `ISSP`, `SLT`, `PRT ADAN TTY`.
- `LD 32`: `STAT` (all forms), `LDIS`, `LBSY`, `LIDL`, `IDC`, `DISU`, `ENLU`, `DISC`, `ENLC`, `IDU`
  (approx).
- `LD 43`: `EDD`, `DAT`. `LD 2`: `TTAD`, `STAD`.
- Explain and Inspect tabs.
- **Done when:** a learner can find any phone by TN or DN, read its printout, disable and re-enable
  it, and save.

### Phase 2: moves, adds, changes
- `LD 11`: `NEW`, `CHG` (easy change and full walk), `OUT`, `MOV`, `CPY`, `CHGTYP`; full key and CLS
  handling; MARP rules; inline CPND.
- `LD 10`: `NEW`, `CHG`, `OUT`, `FTR`.
- `LD 95`: names.
- Linked-overlay behaviour.
- Labs v1 (8 tasks: add a phone, change a DN, add a key, set up voicemail forwarding, rename, move,
  remove, find and fix the disabled set; each ends with "save").
- **Done when:** every lab can be completed and its check passes; all rule errors return the codes in
  reference §4.

### Phase 3: IP, trunks status, faults
- `LD 117`: `STIP`, zones, `PRT DNIP`/`IPDN`, `STAT` commands (approx).
- `LD 60`, `LD 96`, `LD 30`, `LD 80`, `LD 48`, `LD 135`, `LD 137` (status commands).
- `LD 21`: `PRT CDB`/gates, `PRT RDB`, `LTM`.
- Unsolicited messages and fault injection from the Inspect tab; a simple "place a call between two
  sets" control so `BUSY` and `LD 80` traces have something to show.
- Troubleshooting labs.

### Phase 4: configuration and dial plan
- `LD 15`, `LD 16`, `LD 14`, `LD 17` (`ADAN TTY`, `PWD`), `LD 86`, `LD 87`, `LD 90`, `LD 97` (print).
- Route tracer in the panel: enter a set and dialled digits; shows AC1 stripping, translation, route
  list choice, FRL check and digit manipulation step by step.

### Phase 5 (optional)
- **Import from real printouts:** paste `LD 20` TNB output captured from the workplace system and
  build the lab database from it, so practice happens on a copy of the real configuration. Data stays
  in the browser.
- Option 11C profile (`c u` TNs).
- `LD 81`, `LD 83`, `LD 57`, `LD 18`, `LD 23`.

## 11. Verification

1. **Transcript tests** are the main check. A transcript is a text file of a session; lines starting
   with `< ` are typed, everything else is expected output. Sessions taken from real captures in the
   reference are copied in as-is and marked `# source: capture`; these are the tests that prove
   fidelity. `approx` output gets behaviour tests (state changed correctly) but no golden text.
2. **Unit tests**: TN parsing/formatting, DN and MARP rules, key ranges, each formatter.
3. **Persistence**: change → refresh keeps it; change → Reload system loses it; change → `EDD` →
   Reload system keeps it; export → reset → import restores it.
4. **Browser check**: build opens with no console errors from both URLs in §4.

Test command for the owner to run: `npx vitest run`.

## 12. Open questions for the owner

1. **Which system is at work?** Type (CS 1000E, CS 1000M, Option 11C) and release decide the TN format
   and some printouts. `LD 22` → `ISSP` answers it. Until then the target is CS 1000E Rls 7.5.
2. **Can you capture read-only printouts from it?** The list in reference §11 would turn most
   `approx` items into verified ones. None of those commands changes anything.
3. **Which tasks matter most to you?** The phase order assumes day-to-day phone administration first
   and dial-plan work last.
