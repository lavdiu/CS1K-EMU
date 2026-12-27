Independent review of Gemini's first CS 1000 emulator plan and reference, with what was wrong, what was changed and what is still unverified.

# Review of the first plan (2026-12-27)

## Verdict

The product idea is sound and stays: an authentic terminal on the left, teaching on the right, a
working copy versus a saved database, engine separate from UI, phased delivery. A handful of searches
found no existing CS 1000 overlay simulator to reuse, so building one is justified.

The problem was the reference. It was labelled "verified" but about 30 of its statements about the
real system were wrong, and an emulator built on it would have taught wrong commands. The reference
has been rewritten from Avaya's manuals and real terminal captures, and the plan now forbids
unverified behaviour from being presented as authentic.

## How it was checked

Four research passes against:

- Avaya manuals for Release 7.0–7.6: *Software Input Output Reference* (Administration NN43001-611,
  Maintenance NN43001-711, System Messages NN43001-712), *Signaling Server IP Line Applications
  Fundamentals* (NN43001-125), and two older Nortel documents.
- Real sessions pasted by technicians on tek-tips.com and in Mike's PBX Cookbook (pbxbook.com).

Limits: manual tables were read through PDF text extraction, which scrambles columns; forum captures
lose leading whitespace. Each fact in the new reference is tagged with where it came from.

## What was wrong in the first reference

### Session and conventions

| First draft | Real system |
|---|---|
| Prompt is `OVL000 >` | Prompt is a bare `>`. `OVL000` is a status line printed when you press Enter at `>` |
| Idle line `OVL111 00 IDLE` | Two lines: `TTY 04 SCH MTC TRF BUG OSN 12:47` then `OVL111 IDLE 0` |
| Nothing printed on login | `TTY #03 LOGGED IN ADMIN1 09:21 1/11/2011` |
| Wrong password not covered; lockout `OVL400` | Wrong password prints `OVL428`. `OVL400` on a locked port is reported by technicians but is not in the 7.5 manual |
| `****` mid-transaction returns to `REQ`; only at `REQ` does it exit | `****` aborts the overlay from any prompt. `**` returns to `REQ`. `*` re-asks the prompt |
| Input echoed in uppercase | Input is left as typed |
| `REQD:`, `REQS:`, `REQT:` prompt variants | Do not exist. `REQ:` with a colon in LD 10/11/15/20/21; `REQ` without in most others |
| No `?`, `!`, abbreviations, linked overlays | All real, and central to how technicians work |

### Banners

| Overlay | First draft | Real |
|---|---|---|
| LD 10 | `CCAN000` | `PBX000` |
| LD 11 | `CCAN000` | `SL1000` |
| LD 21 | `PT0000` | `PT1000` |
| LD 22 | `PT0000` | `PT2000` |
| LD 30 | `NPR000` | `NWS000` |
| LD 117 | none | `OAM000` |

`CCAN000` appears nowhere in the manuals. Correct in the draft: LD 20 `PT0000`, LD 32 `NPR000`,
LD 43 `EDD000`, the `=>` prompt.

### Station administration

| First draft | Real |
|---|---|
| Set types `1140E`, `1120E`, `I2004` | Input is `1140`, `1120`, `2004P2`. `I2004` appears only in printouts |
| LD 10 types `500` and `2500` | `500` only; touch-tone is `CLS DTN` |
| `CDEN` prompted in LD 11 | Not prompted on superloops; it is printed in the TNB |
| LD 20 requests `PRT, LUVU, LUDN, LUU` | `LUDN` is a `TYPE` under `PRT`; requests are `PRT LTN LUC LUDU LUU LUVU` |
| Two keys of one DN both show `MARP` | One MARP per DN |
| `HFA` = handsfree active | Handsfree allowed |
| `MTD` = main telephone designated | Maintenance telephone denied |
| `FWD` = call forward allowed | Not a class of service; forwarding is a `CFW` key or `FTR CFW` |
| Class of service as a short list of flags | A fixed block of ~100 slots, each printing its allowed/denied value |
| Errors `SCH000`, `SCH001` | Four-digit codes with specific meanings (`SCH0099`, `SCH0127`, `SCH0181`…); only the code prints |
| DNB printout layout | Different: one `TN … KEY nn H MARP DES … date` line per appearance |
| No LD 95 | Naming a DN is among the most common daily tasks |

### Hardware

| First draft | Real |
|---|---|
| `NTDK20` digital line card | `NTDK20` is the Option 11C controller. The digital line card is `NT8D02` |
| Cards at slot 0 on loop 4 | Slots 1–10 on a CS 1000E gateway |
| 8 units per line card | `NT8D02` has 32 TNs (16 voice, 16 data); `NT8D09` has 16 |
| PRI2 card with units 00–07 as `l s c u` | A PRI is a digital loop addressed `loop ch`; T1 has 23 bearer channels plus D on 24. `PRI2` means E1 |
| Loop 96 as "the" IP superloop | Any free multiple of 4, built in LD 97; 96–112 is a small-system rule |
| LD 32 output `00 = IDLE (2616)` | `00 = UNIT 00 = IDLE  (2616)` |
| LD 30 `SLFT`, `LPBK` | `LPBK` does not exist; `SLFT` there is BRI-only. PRI tests are in LD 60 |

### Customer data and routing

| First draft | Real |
|---|---|
| Customer `{ ncosMax: 15, ac1: "9", options: ["CLS","CFW","MWA"] }` | None of these is a customer field. The block is a set of gates (`NET_DATA`, `FTR_DATA`…); NCOS is 0–99 |
| Route 0 with `ACOD 9` | `ACOD` is a route's direct-access code (e.g. 7000). "9" is `AC1` in LD 86, resolved through LD 90 and route lists, gated by NCOS → FRL |
| LD 21 prints `SDB` speed call | No such type. Speed call is LD 18 / LD 20 `TYPE SCL` |
| LD 43 EDD prints `DATA DUMP COMPLETE` | `DATADUMP COMPLETE` … `Database backup Complete!` |

Correct in the draft: `DAT` exists in LD 43; `STAT SS` and `STAT HOST` exist in LD 117; the
zero-padded TN print style; easy change with `ECHG YES` and `ITEM`.

## What was changed in the plan

| Area | First plan | Now | Why |
|---|---|---|---|
| Fidelity | "Uncompromising realism", no mechanism | Every prompt and printout tagged `capture` / `ntp` / `approx`; approximations badged in the panel; golden tests only from captures | The reference showed that confident invention is the main risk |
| Packaging | Ordered `<script>` tags, `window.CS1000`, UMD wrappers | Vite, ES modules, single-file build | Owner allowed libraries; still opens by double-click |
| Terminal | Hand-built | xterm.js | Scrollback, selection and paste for free; character-level input suits engine-side echo |
| Side panel | Manual DOM | Preact + signals | Panel is a pure function of engine state |
| Overlay engine | One declarative object per overlay with `validate`/`next` | Generator scripts for flow, data tables for prompts, one runner for the conventions | Real flows branch and loop too much for a state table; conventions are implemented once |
| Transactions | Not defined | Draft, commit on completion, discard on `**` / `****` | Matches the real system; no half-built sets |
| Profiles | CS 1000E and Option 11C from the start | CS 1000E only; Option 11C optional at the end | Two TN formats double every test |
| Phase 1 | Shell plus four overlays plus panel in one step | Phase 0 (session only, proven against captures), then read-only overlays | Verify the foundation before building on it |
| Overlay list | No LD 95, LD 2, LD 60, LD 96, LD 80, LD 87, LD 90 | Added | These are everyday or needed for the dial plan to make sense |
| Tests | One `engine.test.js` | Transcript files replayed through the engine | A session transcript is the natural test for a terminal |
| New | | Import from real printouts (Phase 5) | Practise on a copy of the actual workplace configuration |
| New | | Route tracer explains AC1 → translation → route list → FRL | The part of the system learners find hardest |

Also recorded in the plan: the workspace rules (Apache already serves the folder, no extra servers,
no test runs or git writes without being asked).

## Still unverified

Listed with `[UNV]` in the reference. The ones that matter most:

- The exact lines printed by `DISU`, `ENLU`, `DISC`, `ENLC`, single-unit `STAT`, and `IDU`.
- Any analog set (TYPE 500) TNB printout.
- A Release 6–7.6 TNB for an 1140, and a digital-set `NEW` session.
- LD 117 output for `PRT ZONE`, `STAT SERV`, `STAT SS`, `PRT HOST`.
- Banners for LD 81, 83, 87, 95, 97.
- The on-screen form of the lockout line, and what prints on inactivity timeout.
- `LUU`, `LUC`, `LTN` output; `PRT PKG` output.
- Which of several duplicate error numbers LD 11 uses for "already exists".
- North American PRI interface values in LD 16.
- Only the Release 7.0/7.5 Administration manual was read; 7.6 may differ in detail.

Section 11 of the reference lists eight read-only commands that would settle most of these if run on
the real system.

## Risks

1. **Drift back to invention.** The builder will hit gaps. The rule is: tag it `approx`, badge it,
   no golden test.
2. **The workplace system may differ** (type or release). Confirm with `LD 22` → `ISSP` before
   Phase 2.
3. **Copyright.** The manuals are Avaya's. Reproduce interface facts; write all explanations fresh;
   do not commit the PDFs.
4. **Scope.** Phases 0–2 already deliver the stated goal (learning the everyday commands). Phases 3–5
   are worth doing only if the earlier ones get used.
