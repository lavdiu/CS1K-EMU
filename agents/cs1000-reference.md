# CS 1000 Technical Reference for Emulator Implementation

Ground truth for what the emulated terminal prints and accepts. Rewritten 2026-12-27 after checking the
first draft against Avaya's manuals and real terminal captures; about 30 claims in that draft were wrong
(listed in `agents/2026-12-27-plan-review.md`).

## 0. How to use this file

**Target system:** CS 1000E, Release 7.5, Large-System TN format (`l s c u`), named login enabled.

**Every fact carries one of three tags. Implementers must respect them.**

| Tag | Meaning | Rule |
|---|---|---|
| `[NTP]` | Stated in an Avaya manual (list in §12) | Implement as written |
| `[CAP]` | Seen in a real pasted terminal capture | Implement as written; spacing may be approximate where noted |
| `[UNV]` | Unverified: no source found | Do **not** present as authentic. Implement a best guess only if the feature needs it, tag it `fidelity: 'approx'` in code so the side panel shows an "approximated" badge, and never write a golden test for it |

If something is not in this file at all, treat it as `[UNV]`. Do not fill gaps from memory: the first
draft did, and that is where the wrong banners, card types and error codes came from.

Captures copied from forums had their leading whitespace collapsed unless a block says "whitespace
reliable". Explanatory text in the side panel must be written in our own words (the manuals are
Avaya-copyrighted); prompt names, response mnemonics, ranges and output formats are interface facts
and may be reproduced.

---

## 1. Session: idle TTY, login, the `>` loader

### 1.1 Before login

Pressing Enter on an idle port prints a TTY header, then the overlay-area status `[CAP]`:

```
TTY 04 SCH MTC TRF BUG OSN 12:47
OVL111 IDLE 0
>
```

- Header: `TTY nn <USER classes of the port> hh:mm`.
- Real output puts the state first: `OVL111 IDLE 0`, `OVL111 BKGD 44` (background task LD 44 is
  running). The manual writes the generic form the other way round (`OVL111 nn IDLE`); emulate the
  captured form.
- With another user logged in (multi-user): an extra line `OVL111 TTY 00 117 ADMIN1`
  (port, loaded overlay, name).
- A `>` appears even though nobody is logged in; `LOGI` is typed at it.

### 1.2 LOGI

```
>logi admin1
PASS?
```

- Password is not echoed `[NTP]`. Default password for every account is `0000` `[NTP]`.
- Named login (`LNAME_OPTION YES` in LD 17): default names `ADMIN1` (level 1), `ADMIN2` (level 2),
  `USER0`–`USER99` `[NTP]`. The emulator assumes named login.
- Bare `LOGI` with named login on reportedly prompts `USERID?` `[UNV]` (one second-hand source).
- Input is case-insensitive; the system does not rewrite what you typed (captures show lowercase
  input left as typed). **Do not uppercase the echo.**

### 1.3 Successful login `[CAP]`

```
>logi admin1
PASS?
<security banner text, only when BANR = YES on the port>
OVL111 IDLE 0
.
TTY #03 LOGGED IN ADMIN1 09:21 1/11/2011
>
```

- Line format: `TTY #nn LOGGED IN <name> hh:mm d/m/yyyy` (day and month not zero-padded).
- The prompt afterwards is a bare `>`. **There is no "OVL000 >" prompt.**
- Write our own short banner text for the emulator; do not copy the Nortel/Avaya legal banner.

### 1.4 Failed login and lockout

```
>logi admin2
PASS?
OVL428
TTY 04 SCH MTC TRF BUG OSN 12:47
OVL111 IDLE 0
>
```

- `OVL428` = login name and password combination is invalid `[NTP][CAP]`.
- Lockout: after `FLTH` failures (default 3) the **port** is locked for `LOCK` minutes
  (default 60) `[NTP]`. Technicians report `OVL400` printing on a locked port, with `PASS?` no longer
  offered `[CAP, text only]`. The exact on-screen form of that line is `[UNV]`; print bare `OVL400`.
- `OVL403` is **not** a bad-password code (it means HOST-mode login).

### 1.5 At the `>` prompt

| Input | Result | Tag |
|---|---|---|
| Enter | prints `OVL000`, then `>` | `[NTP][CAP]` |
| `LD nn` | loads overlay nn (banner per §3) | `[NTP]` |
| `LOGO` | logs out; background routines resume | `[NTP]` |
| `WHO` | lists logged-in ports (below) | `[CAP]` |
| `ERR SCH0600` / `ERR SCH600` | prints the message text for a code | `[CAP]` |
| `SEND xx`, `SEND ALL`, `FORC xx`, `MON xx`, `HALT`, `HALT OFF`, `LON`, `LOF`, `STAT` | multi-user and loader commands | `[NTP]`, output `[UNV]` |
| unknown command | `OVL013` (invalid input command) | `[NTP]`, no capture |
| `LD nn` for a program not on the system | `OVL003 nn` | `[NTP]` |
| `LD nn` not allowed for this password | `OVL309` | `[NTP]` |
| overlay conflict with another user | `OVL429-OVERLAY CONFLICT` | `[NTP]` |

Codes print in 3-digit form on screen (`OVL013`, `OVL428`) although the manual indexes them with four
(`OVL0013`).

```
>who
PORT ID  OVERLAY  NAME       SPRT  MONITOR
 TTY 00      0    ADMIN2
 TTY 01    135    ADMIN1
```

Logout lines `[CAP]`:

```
TTY #05 LOGGED OUT admin1 10:23 25/7/2012
SESSION DURATION: 00:05
```

Inactivity logout: `LOUT` default 20 minutes `[NTP]`; what prints is `[UNV]`.

---

## 2. Input conventions inside overlays

| Input | Effect | Tag |
|---|---|---|
| `****` | **Aborts the overlay from any prompt** and returns to `>` (an `OVL000` line follows). The transaction in progress is not saved. Does not log out. | `[NTP][CAP]` |
| `**` | Abandons the current transaction and restarts at `REQ` (service-change overlays 10/11/14) | `[NTP]` |
| `*` | Re-issues the last prompt (same overlays) | `[NTP]` |
| `END` | At `REQ`: exits the overlay | `[NTP]` |
| Enter | Keeps the existing value, or takes the default if there is none; ends repeating prompts (`KEY`, `ITEM`, `FTR`, `DN` in LD 95) | `[NTP]` |
| `X<value>` | Deletes a value / resets to default (e.g. `FTR XCFW`) | `[NTP]` |
| `?` | **Only at prompts that end with a colon**: lists valid responses | `[NTP]` |
| abbreviation | **Only at colon prompts**: nearest match is taken; ambiguous → `SCH0099 xxx : AAA BBB CCC` | `[NTP]` |
| `!` | Shell-out: gives a `>` to run one loader command (`!` then `ERR SCH0600`, `WHO`); Enter returns to the same prompt | `[NTP][CAP]` |
| Backspace | Edits the line only when line mode is on (`LON`); default is `LOF`. Emulator: always allow backspace. | `[NTP]` |

Exception: at the LD 17 `ADAN` prompt, `****` saves the changes and exits `[NTP]`.

**Prompt formatting rules** `[CAP]`:

- Colon prompts: `REQ: ` and `TYPE: ` in LD 10, 11, 15, 20, 21.
- No-colon prompts: the mnemonic padded with spaces to 5 columns, then the input:
  `TN   `, `DES  `, `CUST `, `KEY  `, `ECHG `, `ITEM `. LD 16, 17, 22, 49, 57, 86, 90, 95 use
  `REQ  ` and `TYPE ` without colons.
- Maintenance overlays (30, 32, 43, 48, 60, 80, 96, 135, 137) prompt with `.`
- LD 117 prompts with `=> `. LD 2 uses `.`
- There is no `REQD:`, `REQS:` or `REQT:` prompt anywhere.

**Linked overlays:** LD 10, 11, 20 and 32 are linked: LD 20 requests and LD 32 commands are accepted
at `REQ:` in LD 10/11 and vice versa (pbxbook shows `REQ: mov` typed inside LD 20) `[NTP][CAP]`.

---

## 3. Overlay banners

Printed on the line after `>LD nn`.

| LD | Purpose | Banner | Tag |
|---|---|---|---|
| 2 | Traffic; time and date | `TFC000` | `[NTP][CAP]` |
| 10 | Analog sets | `PBX000` | `[NTP][CAP]` |
| 11 | Digital and IP sets | `SL1000` | `[NTP][CAP]` |
| 14 | Trunks | `TRK000` | `[NTP]` |
| 15 | Customer data | `CDB000` | `[NTP]` |
| 16 | Routes | `RDB000` | `[NTP][CAP]` |
| 17 | Configuration record | `CFN000` | `[NTP]` |
| 20 | Print: sets, DNs | `PT0000` | `[CAP]` |
| 21 | Print: customer, routes | `PT1000` | `[CAP]` |
| 22 | Print: system | `PT2000` | `[CAP]` |
| 23 | ACD | `ACD000` | `[NTP]` only |
| 30 | Network and signaling diagnostic | `NWS000` | `[NTP][CAP]` |
| 32 | Network and peripheral equipment | `NPR000` | `[NTP][CAP]` |
| 37 | I/O diagnostic | `IOD000` | `[NTP][CAP]` |
| 43 | Data dump | `EDD000` | `[NTP][CAP]` |
| 45 | Background signaling diagnostic | `BSD000` | `[NTP]` |
| 48 | Link diagnostic | `LNK000` | `[NTP][CAP]` |
| 49 | (new flexible code restriction etc.) | `DGT000` | one capture |
| 57 | Flexible feature codes | `FFC000` | one capture |
| 60 | Digital trunk diagnostic | `DTI000` | `[NTP][CAP]` |
| 80 | Call trace | `TRA000` | `[NTP][CAP]` |
| 86, 90 | ESN | `ESN000` | `[CAP]` |
| 87 | ESN | `ESN000` | `[UNV]` (inferred) |
| 96 | D-channel diagnostic | `DCH000` | `[NTP][CAP]` |
| 117 | OAM / IP | `OAM000`, then `=>` | `[CAP]` |
| 135 | Core common equipment | `CCED000` | `[CAP]` |
| 137 | Core I/O | `CIOD000` | `[NTP][CAP]` |
| 81, 83, 95, 97 | | banner `[UNV]` | none found |

"CCAN000" does not exist.

**Memory header.** Administration overlays (10, 11, 14, 15, 16, 17, 49, 57, 86, 90, 95) print a header
after the banner; print overlays (20/21/22) and maintenance overlays do not `[CAP]`:

```
>ld 11
SL1000
MEM AVAIL: (U/P): 4763305 USED U P: 434696 110414 TOT: 5308415
DISK SPACE NEEDED: 193 KBYTES
TNS AVAIL: 32412 USED: 355 TOT: 32767
REQ:
```

- Rls 7.5 adds licence lines between those (`TRADITIONAL TELEPHONES`, `IP USERS`, `BASIC IP USERS`,
  `ACD AGENTS`, … each `AVAIL: n USED: n TOT: n`); a licence at 32767 is not printed `[NTP]`.
- The emulator computes these from the store: `TNS USED` = configured TNs, and so on.
- The header reprints after a transaction completes (seen after LD 95) `[CAP]`.

---

## 4. Error codes

Only the **code** prints on the terminal for most errors; the text is looked up with `!` then
`ERR SCHnnnn` `[CAP]`. Codes are four digits on screen for SCH (`SCH0099`). Write the lookup text in our
own words.

| Code | Meaning | Use in emulator |
|---|---|---|
| `SCH0099 <input>?` | Response not recognised. Variants: `xxx : AAA` (suggested match), `xxx : AAA BBB CCC` (ambiguous abbreviation, up to 3 listed), `xxx? {min} - {max}` (out of range) | bad answer at a colon prompt |
| `SCH0100` | Wrong number of input fields at REQ | |
| `SCH0101` | Cannot match input with stored mnemonics | bad mnemonic at a no-colon prompt |
| `SCH0121`–`SCH0125` | Loop not a terminal loop / loop / shelf / card / unit out of range | TN validation |
| `SCH0126` | Station type conflicts with existing card | wrong set type for the card |
| `SCH0127` | Terminal already exists | NEW on a used TN |
| `SCH0128` | Terminal does not exist | CHG/OUT/PRT on an empty TN |
| `SCH0130` | Terminal has conflicting station type | TYPE does not match the TN |
| `SCH0152` | Customer data block does not exist | |
| `SCH0181` | Directory number already exists | |
| `SCH0182` | Directory number conflicts with existing number | |
| `SCH0183` / `SCH0185` | Shorter / longer DN already exists | DN `42` vs `4200` |
| `SCH0187` | DN call arrangement conflicts (e.g. SCR vs MCR on the same DN) | |
| `SCH0231` | Directory number does not exist | |
| `SCH0274` | Null input not allowed | Enter at a mandatory prompt |
| `SCH0345` | Class of service not allowed | |
| `SCH0361` | Key number not valid on this set type | |
| `SCH0362` | Cannot match input with stored mnemonics (real capture: `KEY xx NULL`) | bad key feature |
| `SCH0387` | Enter YES or NO | |
| `SCH0461` | Key number out of range | |
| `SCH0600` | Illegal input character | |
| `SCH0617` | DES must be entered on NEW | |
| `SCH0655` / `SCH0659` | MWK cannot be key 0 / MWK already defined | |
| `SCH1510` | Invalid CLS input | |
| `SCH1550` | Zone not configured (configure it in LD 117) | |
| `SCH1966` / `SCH1967` | IP sets must be on virtual superloops / only IP sets allowed there | |
| `SCH1968` | Key 0 must be a DN key on an IP set | |
| `SCH2102` / `SCH2105` | CPND block does not exist / already exists | LD 95 |
| `SCH2115` / `SCH2116` | CPND name does not exist / already exists | LD 95 |
| `SCH5524 DN xxxx NEW MARP l s c u` | Informational: the MARP moved | after MOV / key change |
| `SCH5525` | Informational: copy done, new TNs are MARPs | after CPY |
| `SCH5526` | Warning: no MARP or more than one MARP for a DN | |
| `NPR001` / `NPR002` / `NPR003` | LD 32: illegal character / wrong number of parameters / illegal command | |
| `NPR047` | LD 32 command not valid on a virtual TN | |
| `NPR048` | `IDU` on an unregistered IP phone | |
| `NPR301 loop` / `NPR302` | Loop is DTI/PRI (use LD 60) / conference loop | |
| `NPR503` | No response to IDU within 2 seconds (set unplugged) | |
| `NWS002` | LD 30: `END` with no test running | |
| `PRI010` | LD 60: cannot disable loop while its D-channel is enabled | |

The manual lists several texts under more than one number (e.g. "terminal already exists" is 0127,
0142 and 0472). Which one LD 11 emits in each case is `[UNV]`; use the number in this table.

LD 32 reports unequipped hardware with words, not codes: `LOOP UNEQ`, `SHELF UNEQ`, `CARD UNEQ`,
`UNIT UNEQ` `[NTP][CAP]`.

---

## 5. Hardware model

### 5.1 Terminal numbers

- CS 1000E: `l s c u` `[NTP]`
  - `l` superloop: 0, 4, 8 … 252 (multiples of 4)
  - `s` shelf 0–1: each superloop + shelf pair is one Media Gateway
  - `c` card **1–10** (1–4 and 7–10 on a chassis gateway). **Card 0 is not a line-card slot.**
  - `u` unit 0–31
- Printed zero-padded: `004 0 05 00`. Input accepts unpadded (`4 0 5 0`). IP sets print
  `065 0 00 00  VIRTUAL` in a TNB and `VTN 104 0 00 00` in LD 80.
- Small systems (Option 11C) use `c u`. **Out of scope until the optional last phase.**

### 5.2 Virtual superloops (IP phones)

- Built in LD 97: `REQ CHG`, `TYPE SUPL`, `SUPL Vxxx` `[NTP]`. Not LD 17. (`VXCT` in LD 17 is a virtual
  conference loop.)
- Any free multiple of 4 on a CS 1000E. The 96–112 range is a small-system rule.
- Up to 1024 virtual TNs per virtual superloop `[NTP]`; shelf 0–1, card 0–15, unit 0–31 is inferred.

### 5.3 Circuit cards

| Code | Card | Units | Tag |
|---|---|---|---|
| NT8D02 | Digital line card | 32 TNs: 0–15 voice, 16–31 data | `[NTP][CAP]` |
| NT8D09 | Analog message-waiting line card | 16 | `[NTP]` |
| NT8D14 | Universal trunk card | 8 | `[NTP]` |
| NT8D15 | E&M trunk card | 4 | `[NTP]` |
| NTDK20 | Small System Controller (Option 11C CPU), **not** a line card | | `[NTP]` |
| MGC, CP PM part numbers | | | `[UNV]` |

`CDEN` (card density) = SD / DD / 4D / 8D. Printed in every TNB (`CDEN 8D` for digital and IP sets).
**Not prompted in LD 11** (superloops) `[NTP][CAP]`; prompted in LD 10 with default 4D.

### 5.4 PRI spans

- A PRI is a **digital loop**, not a card with units. B-channels are addressed `loop ch` `[NTP][CAP]`:
  `TN 012 01`.
- T1 PRI: channels 1–23 bearer, 24 D-channel. E1 (`PRI2`): 1–30 bearer, D on 31.
- Defined in LD 17: `CEQU` → `DLOP lll dd ff` (frame format default ESF), `MG_CARD supl sh card` ties it
  to a gateway slot on a CS 1000E; `ADAN NEW DCH n` defines the D-channel `[NTP]`.
- The loop number must not collide with a superloop.

---

## 6. Station administration

### 6.1 LD 11: digital and IP sets

**REQ:** `NEW`, `CHG`, `OUT`, `MOV`, `MOV PAIR`, `CPY 1-32`, `CHGTYP`, `END` `[NTP]`.
`NEW n` / `OUT n` in LD 11 are `[UNV]` (they exist in LD 10).

**TYPE: (input mnemonics)** `[NTP]`: `1110 1120 1140 1150 1165 1210 1220 1230 2001P2 2002P1 2002P2
2004P1 2004P2 2007 2033 2050PC 2050MC 2006 2008 2016 2216 2616 3901 3902 3903 3904 3905`.
`1140E`, `1120E` and `I2004` are **not valid input**. Printouts of a 2004 show `TYPE I2004` `[CAP]`; what
a 1140 prints as is `[UNV]` (print `1140`).

**NEW, IP phone, real session** `[CAP]` (right-hand text is the page author's commentary, not output):

```
REQ: new
TYPE: 1120
TN   252 0 0 0
DES
CUST 0
NUID
NHTN
KEM
ZONE 1
ERL
ECL
FDN
TGAR 5
LDN
NCOS 5
RNPG
SSU
SGRP
CLS  UNR LNA
HUNT
SCI
PLEV
DANI
AST
IAPG
MLWU_LANG
MLNG
DNDR
KEY 00 scr 3000
  MARP
  CPND
VMB
KEY
```

Then the header reprints and `REQ:` returns.

**NEW, digital set** (no capture found; manual order with CDEN removed) `[NTP]`:
`REQ: TYPE: TN DES CUST [AOM for 2616 | KBA DBA for 3904] FDN TGAR LDN NCOS RNPG SSU XLST SCPW SGRP CLS
RCO HUNT LHK LPK PLEV AST IAPG MLWU_LANG [MLNG for 39xx] DNDR KEY…`
Which optional prompts appear depends on packages: tag the exact sequence `approx`.

- `DES` is mandatory on NEW (`SCH0617`), max 6 characters.
- `ZONE` must exist in LD 117 (`SCH1550`).
- IP sets must be on a virtual superloop and digital sets must not (`SCH1966`/`SCH1967`).

**MOV** `[CAP]`:

```
REQ: mov
TYPE: 2616
TN   12 0 0 1
TOTN 12 0 0 10
SCH5524 DN  5000 NEW MARP   012 0 0 10
```

Not for IP sets on virtual TNs.

**CPY** `[CAP]`:

```
REQ: CPY 1
TYPE: 2008
CFTN 12 0 14 11
DES  C1B015
*** MAKE PRINTER READY ***
TN   08 0 13 01
DN   3456
NEW 2008    TN12 0 14 12     DN  3456
SCH5525
*** FINISHED ***
```

**CHGTYP** (IP sets only) `[NTP]`: `REQ: CHGTYP`, `TYPE:`, `TN`, `NEWTYP 1140`, `PROCEED YES`.
Digital sets cannot change type: OUT and NEW.

**OUT:** `REQ: OUT`, `TYPE:`, `TN`. Output after it is `[UNV]`.

### 6.2 Easy change

`ECHG` is prompted when `REQ = CHG`. `YES` → `ITEM` loops until a bare Enter, then back to `REQ:`
`[NTP][CAP]`. The block joins two real captures (the MARP one ended at `MARP yes` and also showed an
unexplained `HNT FNA` line after the ITEM line, omitted here):

```
REQ: chg
TYPE: 2616
TN   4 1 12 1
ECHG yes
ITEM key 0 scr 4378
MARP on TN 004  0  11  01
MARP yes
ITEM
```

- `ITEM` takes any prompt mnemonic of the overlay plus its value: `ITEM CLS HFA`, `ITEM FDN 5555`,
  `ITEM KEY 6 CFW 16`, `ITEM KEM 1`; in LD 10 `ITEM FTR CFW 4`.
- A DN key on a DN that already exists elsewhere triggers `MARP on TN l s c u` and a `MARP` (NO)/YES
  prompt.
- `ECHG NO` (or Enter) walks every prompt, each showing nothing and accepting Enter to keep the value.

### 6.3 KEY syntax `[NTP]`

`KEY xx aaa yyyy (cccc) zz..z`, prompted repeatedly until bare Enter.

| Feature | Input | Printed in TNB |
|---|---|---|
| SCR / SCN / MCR / MCN | `KEY 0 SCR 4300` (optional CLID entry after DN) | `00 SCR 4300 0     MARP` |
| ADL | `KEY 9 ADL 16 95551212` (max length, optional number) | `09 ADL 16`, `11 ADL 24  96984207` |
| CFW | `KEY 19 CFW 16` (max length, optional target) | `19 CFW 16  3301` |
| MWK | `KEY 16 MWK 5555` (voicemail DN) | `16 MWK 5555` |
| TRN AO3 AO6 RGA PRK PRS CHG CPN RNP CWT MSB NRD DPU GPU | `KEY 17 TRN` | `17 TRN` |
| SCU / SCC | `KEY 23 SCU 0080` (list number) | `04 SCC 0080` |
| HOT D | `KEY 5 HOT D 4 4200` | `[UNV]` |
| ACD | `KEY 0 ACD 5000 0 6001` | `[UNV]` |
| NUL | `KEY 5 NUL` (blank the key). `NULL` → `SCH0362` | bare key number |

- SCR/SCN = single call ringing / non-ringing; MCR/MCN = multiple call. All appearances of one DN
  must use the same arrangement family (`SCH0187`).
- The CLID entry always prints after the DN, default 0.
- **MARP** (Multiple Appearance Redirection Prime): exactly one TN/key per DN. A new unique DN gets
  it automatically. Only that key line shows `MARP`.
- Key 0 must be a DN key on IP sets (`SCH1968`). MWK cannot be key 0.

**Key ranges** `[NTP]`: M2008 0–7; M2616 0–15 (key 15 is the handsfree key when CLS HFA; more with
add-on modules); M3904 0–11 programmable, 12–15 not accepted, 16–28 soft keys, 29–31 NUL only;
IP 2004 0–31. 1120/1140 programmable range is `[UNV]` (pbxbook: 1120E has keys 0–3; assume 0–5 for
the 1140) with soft keys 16–26.

**Soft-key positions for 3903/3904/3905 and IP sets** `[CAP]`: 16 MWK, 17 TRN, 18 AO6, 19 CFW, 20 RGA,
21 PRK, 22 RNP, 23 SCU/SCC, 24 PRS, 25 CHG, 26 CPN, 27 CLT, 28 RLT. These are where each feature must
be programmed; whether NEW pre-fills them is `[UNV]` (emulator: do not pre-fill). The M2616 has no
fixed layout.

### 6.4 LD 10: analog sets

- Banner `PBX000`. `TYPE: 500` only (there is no `2500`); touch-tone is `CLS DTN`, rotary `CLS DIP`
  `[NTP]`.
- REQ: `NEW x`, `CHG`, `OUT x`, `MOV`, `CPY n`, `END`.
- NEW order `[NTP]`: `REQ: TYPE: TN CDEN DES CUST DIG DN [- MARP] [- CPND] AST IAPG HUNT TGAR LDN NCOS
  RNPG XLST SCPW SGRP SFLT CLS RCO LNRS SCI PLEV FTR…`
- `DN xxxx` is a prompt here (one DN per set); HUNT comes before TGAR/NCOS/CLS.
- `FTR` repeats until Enter: `FTR CFW 4`, `FTR FDN 4200` (needs CLS MWA or FNA), `FTR ADL 16 5551212`,
  `FTR SCU 12`, `FTR XCFW` (remove). In LD 10, FDN is an `FTR`, not a prompt.
- **No verbatim analog TNB was found.** Build the print from the LD 11 layout rules (§6.5) with
  `TYPE 500`, `CDEN 4D`, a `DN   xxxx 0  MARP` line and `FTR` lines; tag `approx`.

### 6.5 LD 20: printing sets and DNs

Banner `PT0000`. May print `MARP NOT ACTIVATED` after it on some systems `[UNV]`.

**REQ:** `PRT`, `LTN`, `LUC`, `LUDU`, `LUU`, `LUVU`, `END` `[NTP]`.
**TYPE:** `TNB`, `DNB`, `LUDN`, a set type (`500`, `2616`, `3904`, `1140`…), `2000` (all digital),
`BCS` (all key sets), `SCL` (speed call lists), `HNT`, `HTL`, trunk types (`COT`, `DID`, `TIE`) `[NTP]`.
**`LUDN` is a TYPE under `PRT`, not a REQ.**

**PRT TNB** `[CAP]`:

```
REQ: PRT
TYPE: TNB
TN   077 0 00 07
DATE
PAGE
DES
```

`TN` accepts a full TN, `l s c` (a card), a range, or Enter (all). `CDEN` and `CUST` prompts appear in
some cases `[UNV]`: prompt only TN, DATE, PAGE, DES.

**TNB of an M3904** `[CAP]`, whitespace reliable:

```
DES  SWITCH
TN   056 0 14 14
TYPE 3904
CDEN 8D
CTYP XDLC
CUST 0
FDN  3301
TGAR 4
LDN  NO
NCOS 7
SGRP 0
RNPG 99
SCI  0
SSU
LNRS 16
XLST
SCPW
CLS  UNR FBD WTA LPR PUA MTA FNA HTA TDD HFA GRLD CRPD STSA
     MWA LMPN RMMD SMWD AAD IMD XHD IRA NID OLD VCE DRG1
     POD DSX VMD CMSD SLKD CCSD SWD LNA CNDA
     CFTD SFD MRD DDV CNID CDCD MSID DAPA BFED RCBD
     ICDD CDMD LLCN MCTA CLBD AUTU
     GPUA DPUD DNDA CFXA ARHA FITA CLTD ASCD
     CPFA CPTA ABDD CFHD FICA NAID RNGI AGRD MOAD AHD
     DDGA NAMA
     DRDD EXR0
     USMD USRD ULAD RTDD RBDD RBHD PGND OCBD FLXD FTTC DNDY DNO3 MCBN

CPND_LANG ENG
RCO  1
HUNT 3301
LHK  2
LPK  10
PLEV 02
AST
IAPG 0
AACS NO
ITNA NO
DGRP
MLWU_LANG 0
MLNG ENG
DNDR 0
KEY  00 MCR 4940 5     MARP
        CPND
          NAME Switchroom John
          XPLN 15
          DISPLAY_FMT FIRST,LAST
     01 MCR 4940 5
        CPND
          NAME Switchroom John
          XPLN 15
          DISPLAY_FMT FIRST,LAST
     03 TRC
     04 SCC 0080
     06
     07
     11 ADL 24  96984207
     16 MWK 3301
     17 TRN
     18 AO6
     19 CFW 16  3301
     20 RGA
     21 PRK
     22 RNP
     23
     24 PRS
     26 CPN
     27 CLT
     28 RLT
     29
     30
     31
DATE 10 OCT 2005
```

(Some key lines removed here for length; the real print lists every key 00–31.)

**TNB of an IP set (2004)** `[CAP]`, whitespace reliable, CLS block as printed:

```
DES  USER
TN   065 0 00 00  VIRTUAL
TYPE I2004
CDEN 8D
CUST 0
ZONE 002
FDN  5555
TGAR 1
LDN  NO
NCOS 5
SGRP 0
RNPG 0
SCI  0
SSU
XLST
SFLT NO
CAC_MFC 0
CLS  UNR FBD WTA LPR MTD FNA HTA TDD HFD CRPD
     MWA LMPN RMMD SMWD AAD IMD XHD IRD NID OLD VCE DRG1
     POD DSX VMD CMSD SLKD CCSD SWD LND CNDD
     CFTA SFA MRD DDV CNID CDCA MSID DAPA BFED RCBD
     ICDD CDMD LLCN MCTD CLBD AUTU
     GPUD DPUD DNDD CFXD ARHD CLTD ASCD
     CPFA CPTA ABDD CFHD FICD NAID BUZZ AGRD MOAD
     UDI RCC HBTA AHD IPND DDGA NAMA MIND PRSD NRWD NRCD NROD
     DRDD EXR0
     USRD ULAD CCBD RTDD RBDD RBHD PGND FLXD FTTC DNDY DNO3 MCBN
     FDSD NOVD VOLA VOUD CDMR
CPND_LANG ENG
RCO  0
EFD  5555
HUNT 5555
EHT  5555
LHK  0
PLEV 02
CSDN
AST
IAPG 0
AACS NO
ITNA NO
DGRP
MLWU_LANG 0
DNDR 0
KEY  00 SCR 4300 0     MARP
        CPND
          CPND_LANG ROMAN
            NAME John Smith
            XPLN 27
            DISPLAY_FMT FIRST,LAST
     01
     02
     16 MWK 5555
     17 TRN
     18 AO6
     19 CFW 16
     20 RGA
     21 PRK
     22 RNP
     23
     24 PRS
     25 CHG
     26 CPN
     27
DATE 29 MAY 2007
```

(Empty key lines 03–15 and 28–31 removed here for length; the real print lists every key.)

An M2616 prints `AOM  0` after `CUST`, no ZONE/CTYP, and keys 00–15 only `[CAP]`.

**TNB layout rules:**

- Labels of up to 4 characters are padded to 5 columns; longer labels take one space.
- Line order: DES, TN, TYPE, CDEN, [CTYP], CUST, [AOM | ZONE], FDN, TGAR, LDN, NCOS, SGRP, RNPG, SCI,
  SSU, [LNRS], XLST, [SCPW], [SFLT], [CAC_MFC], CLS…, CPND_LANG, RCO, [EFD], HUNT, [EHT], LHK, [LPK],
  PLEV, [CSDN], AST, IAPG, AACS, ITNA, DGRP, MLWU_LANG, [MLNG], DNDR, KEY…, DATE.
- Empty fields print the label alone. Empty keys print the bare two-digit number.
- The CLS block is a fixed slot layout: every class-of-service pair has a fixed position and prints
  its current value (allowed or denied). Changing `HFD` to `HFA` changes that slot in place. Model the
  set's CLS as the full slot list per set type (copy the two blocks above as the defaults for
  39xx and IP sets), not as a short list of flags.
- `KEY  00 …` on the first key; later keys are 5 spaces plus the two-digit number. `MARP` sits 5
  spaces after the CLID entry.
- `DATE d MMM yyyy` last; day not zero-padded.

**PRT DNB** `[CAP]`, whitespace reliable:

```
REQ: PRT
TYPE: DNB
CUST 0
DN   1635
DATE
PAGE
DES

DN   1635
     CPND
       NAME Don Donaldson
       XPLN 13
       DISPLAY_FMT FIRST,LAST
TYPE SL1
TN   077 0 00 07 V  KEY 01 H MARP  DES 1635      28 FEB 2007
     (I2004 )
```

- `TYPE SL1` for any key set, real type in brackets on the next line; `TYPE L500` for analog
  (`TN   156 0 00 10  MARP          DES E         20 MAR 2007`).
- One `TN` line per appearance; `MARP` only on the MARP appearance; `V` marks a virtual TN.
- The `H` after the key number is `[UNV]` in meaning; print it on DN keys.

**LUVU** `[CAP]`:

```
REQ: LUVU
TYPE: 2616
TN
TYPE 2616 TN   008 0 13 01  8D VCE
TYPE 2616 TN   008 0 13 02  8D VCE
```

**LUDN** `[CAP]`:

```
REQ: PRT
TYPE: LUDN
CUST 0
DN
CUSTOMER 00  - UNUSED DNS:
3448    3449    3452    3453    3454    3455    3456    3457    3458    3459
3460    3461    3462    3463    3464    3467    3469    3470    3472    3473
```

`DN` takes `xxxx xxxx` (range) or Enter. Which DNs count as "unused" on a real system depends on the
numbering plan; the emulator lists DNs inside the seeded DN ranges that are not assigned.

`LUU`, `LUC`, `LTN` output: `[UNV]`.

### 6.6 Class of service

Meanings from the manual `[NTP]`. Default in brackets.

| Mnemonic | Meaning |
|---|---|
| `UNR` | Unrestricted |
| (`CTD`) | Conditionally toll denied |
| `CUN` | Conditionally unrestricted |
| `TLD` | Toll denied |
| `SRE` | Semi-restricted |
| `FRE` / `FR1` / `FR2` | Fully restricted (three classes) |
| `FBA` / (`FBD`) | Call forward busy allowed / denied |
| `FNA` / (`FND`) | Call forward no answer allowed / denied |
| `HTA` / (`HTD`) | Hunting allowed / denied |
| `HFA` / (`HFD`) | **Handsfree allowed** / denied |
| (`WTA`) / `WTD` | Warning tone allowed / denied |
| (`LPR`) / `HPR` | Low / high priority station |
| (`MTD`) / `MTA` | **Maintenance telephone denied** / allowed |
| `ADD` / `DDS` / `NDD` / `TDD` | Automatic / delayed / no / tandem digit display |
| `MWA` / (`MWD`) | Message waiting allowed / denied |
| `PUA` / (`PUD`) | Call pickup allowed / denied |
| `XFA` / (`XFD`) | Transfer allowed / denied (analog) |
| `DTN` / (`DIP`) | Digitone / dial pulse (analog) |
| `CNDA` / (`CNDD`) | Called-party name display allowed / denied |
| `DNDA` / (`DNDD`) | **Dialed name display** allowed / denied (not do-not-disturb) |
| `CFXA` / (`CFXD`) | Forward to external DN allowed / denied |
| `CFTA` / (`CFTD`) | Forward by call type allowed / denied |
| `LNA` / (`LND`) | Last number redial allowed / denied |
| `LPA` / (`LPD`) | Message-waiting lamp (analog) |

`FWD` is **not** a class of service. Call forward all calls is a `CFW` key (LD 11) or `FTR CFW nn`
(LD 10). Invalid CLS → `SCH1510`.

Voicemail recipe: digital/IP `CLS MWA FNA HTA`, `FDN` and `HUNT` = voicemail DN, `KEY 16 MWK <vm DN>`;
analog `CLS MWA FNA HTA LPA`, `HUNT`, `FTR FDN`.

### 6.7 LD 95: names (CPND)

Prompts have no colons. `TYPE NAME` needs the customer CPND block to exist (`SCH2102`).

Add a name `[CAP]`:

```
REQ  new
TYPE name
CUST 0
DIG
DN   4115
NAME fred
XPLN
  DISPLAY_FMT
DN
MEM AVAIL: (U/P): 1186482    USED U P: 126100 63673    TOT: 1376255
DISK RECS AVAIL: 418
REQ
```

- `NAME` takes `First,Last` (comma separator) `[NTP]`; a name that exists → `SCH2116`.
- `DN` re-prompts for the next name; Enter there finishes.
- Change: `REQ chg`, same prompts. Remove: `REQ out`, `TYPE name`, `CUST`, `DIG`, `DN` (`ALL` asks
  `ARE YOU SURE? (YES) NO`).

Print `[CAP]`:

```
REQ  prt
TYPE name
CUST 0
PAGE
DIG
DN   all
SHRT yes
    4100     System, A
    4106     John Smith
```

Customer block print: `REQ prt`, `TYPE cpnd`, `CUST 0` → `TYPE CPND / CUST 0 / CNFG ALON / MXLN 23 /
STAL YES / DFLN 13 / DES  YES / RESN YES / CFWD F / CFNA N / HUNT B / PKUP P / XFER T / AAA  A /
NITC NI`.

Names can also be entered inline in LD 11 after a DN key (`CPND new`, `NAME`, `XPLN`, `DISPLAY_FMT`).

---

## 7. Print and system overlays

### 7.1 LD 22 (`PT2000`, prompts `REQ  ` / `TYPE `)

**REQ:** `PRT`, `ISS`, `ISSP`, `SLT`, `TID`, `END` `[NTP]`.
**TYPE under PRT:** `PKG`, `CFN`, `ADAN` (`ADAN TTY`, `ADAN DCH`…), `CEQU`, `OVLY`, `PARM`, `PWD`,
`VAS`, `AHST` (history file; each line prefixed `% `).

ISS `[CAP]`: `VERSION 4021` / `RELEASE 5` / `ISSUE 00 W +` (`+` = patches present). For the emulator:
`VERSION 4121`, `RELEASE 7`, `ISSUE 50 Q +`. Release 7 issue 50 Q matches the `750Q` seen in a real
`DAT` capture; the version number 4121 is `[UNV]`.

ISSP `[CAP]` (Rls 6.0):

```
REQ  issp
12/03/11 11:45:26
TID: 178829037
VERSION 4021
System type is - Communication Server 1000E/CP PM
CP PM - Pentium M 1.4 GHz
IPMGs Registered: 4
IPMGs Unregistered: 0
IPMGs Configured/unregistered: 0
RELEASE 6
ISSUE 00 R
IDLE_SET_DISPLAY NORTEL
SYSTEM HAS NO IN-SERVICE DEPLISTS
SYSTEM HAS NO IN-SERVICE PEPS
```

SLT `[CAP]` (older release; real output aligns the numbers in columns:
`ANALOGUE TELEPHONES      434    LEFT   136    USED   298`):

```
REQ  slt
ANALOGUE TELEPHONES 88 LEFT 41 USED 47
DIGITAL TELEPHONES 336 LEFT 142 USED 194
INTERNET TELEPHONES 8 LEFT 3 USED 5
ACD AGENTS 80 LEFT 80 USED 0
AST 120 LEFT 120 USED 0
TNS 32760 LEFT 32426 USED 334
TRADITIONAL TRUNKS 32760 LEFT 32713 USED 47
DCH 255 LEFT 253 USED 2
```

`PRT ADAN TTY` `[CAP]`:

```
ADAN     TTY 0
  CTYP QSDI
  GRP
  DNUM 0
  DES
  FLOW NO
  USER MTC OSN
  XSM  YES
  TTYLOG       0
  BANR YES
```

`PRT PKG` output format: `[UNV]`.

### 7.2 LD 21 (`PT1000`, `REQ: ` / `TYPE: `)

**REQ:** `PRT`, `LTM` (list trunk members), `END` `[NTP]`.
**TYPE:** `CDB` (whole customer block), or one gate: `NET FTR TIM RDR LDN NIT INT ATT CDR PWD ANI FFC…`
(short forms, no `_DATA`), and `RDB`. There is no speed-call or trunk type here.

PRT RDB, start of a real print `[CAP]` (full version in the review notes; ~90 lines):

```
REQ: prt
TYPE: rdb
CUST 0
ROUT 3

TYPE RDB
CUST 00
ROUT 3
DES ATTNET
TKTP TIE
ESN NO
DTRK NO
ISDN NO
ICOG IAO
SRCH LIN
TRMB YES
ACOD 4
TARG 03
CLEN 1
...
```

LTM `[CAP]`:

```
REQ: ltm
CUST 0
ROUT 27

TYPE TLST
TKTP TIE
ROUT 27
DES SWBNEWTRKS
TN 012 01 MBER 1 SWBELL
TN 012 02 MBER 2 SWBELL
```

### 7.3 LD 43 (`EDD000`, prompt `.`)

Commands `[NTP]`: `EDD` (save), `DAT` (database dates), `BKO`, `RES`, `SWP`, `EDD CLR`, `EDD NBK`.

```
.DAT
DATABASE ISSUE DATE(d/m/y)/TIME SIZE(bytes) SEQNO
Main 750Q 15/04/2015 at 01:00:14 345088 4252
Secondary 750Q 14/04/2015 at 01:00:14 345088 4251
Backup 750Q 15/04/2015 at 01:00:14 345088 4252
.
```

```
.edd
DB SEQ NUM = 5743
CONFIG
PHYSICAL MAP
BCS TEMPLATE
PBX TEMPLATE
SUPER
CUST
ROUTE
LTN TN
...
CHECKING
SIZE (KBYTES) = 877
DATADUMP COMPLETE
Starting database backup
...
Database backup Complete!
.
EDD000
```

Both `[CAP]`. There is no "RECORD COUNT" line. The sequence number increases by one per dump; `DAT`
"Main" takes the new one and the old Main becomes Secondary.

### 7.4 LD 2 (`TFC000`, prompt `.`)

- `TTAD` prints time and date; `STAD dd mm yyyy hh mm ss` sets it `[NTP]`.
  Example: `TTAD WED 24 11 1976 15 41 49`. Whether the reply is on the same line as the command is
  `[UNV]`; print it on the next line as `WED 24 11 1976 15 41 49`.

---

## 8. Maintenance overlays

### 8.1 LD 32 (`NPR000`, prompt `.`)

Commands `[NTP]`: `STAT`, `STAT l`, `STAT l s`, `STAT l s c`, `STAT l s c u`, `DISU l s c u`,
`ENLU l s c u`, `DISC l s c`, `ENLC l s c`, `DISI l s c` (disable when idle), `DISL l`, `ENLL l`,
`DISS l s`, `ENLS l s`, `IDC l s c`, `IDU l s c u`, `LDIS l s`, `LBSY l s`, `LIDL l s`,
`ECNT CARD l s c`, `ECNT ZONE z`, `ECNT NODE n`.

Card status: line format `[CAP]`; this block is a composite (real captures show the `IDLE  (2616)` and
`UNEQ` lines; the `DSBL` line follows the same pattern). An NT8D02 lists 00–31; spacing before the
bracket is approximate:

```
.stat 4 0 5
00 = UNIT 00 = IDLE  (2616)
01 = UNIT 01 = UNEQ
02 = UNIT 02 = DSBL  (3904)
...
31 = UNIT 31 = UNEQ
```

Trunk units show `(TRK)`; analog sets `(L500)`.

System-wide `STAT`: format `[CAP]`, loop numbers changed to match the seed database (the real capture
had `001 = DTI TRK LOOP` and also listed `CNFC LOOP` and `TDS TDMF LOOP` entries):

```
.stat

004 = SUPER LOOP
000 DSBL     003 BUSY
012 = DTI TRK LOOP
00 DSBL     01 BUSY  NPR301
```

`LDIS` `[CAP]`:

```
.ldis 4 0

CARD 13 UNIT 02 05 06 11
CARD 14 UNIT 08
```

`IDC` `[CAP]`: `=> NT8D02GA 06 NNTM60G3JAEW 0000`

Unit states `[NTP]`: `IDLE`, `BUSY`, `DSBL`, `MBSY`, `UNEQ`; IP sets add `IDLE REGISTERED`,
`IDLE UNREGISTERED`, `DSBL REGISTERED`, `DSBL UNREGISTERED`.

`[UNV]`: the single-unit `STAT l s c u` line, the text printed by `DISU`/`ENLU`/`DISC`/`ENLC`, and
the layout of `IDU`. IDU field labels are known `[CAP]`: digital `TN ID CODE: M2008`,
`NT CODE: NT2K08WC`, `COLOR CODE:`, `RLS CODE:`, `SER NUM:`; IP adds `ISET MAC ADR`, `ISET IP ADR`,
`LTPS IP ADR`, `MODEL`, `FW/SW VERSION`. Emulator: after DISU/ENLU print nothing and return to `.`
(tag `approx`).

Rules: on a virtual TN only STAT, DISU, ENLU and IDU are valid (others `NPR047`). A PRI loop gives
`NPR301`.

### 8.2 LD 30 (`NWS000`, prompt `.`)

Commands `[NTP]`: `STAT`, `STAT loop`, `LOOP loop | ALL`, `SHLF l s`, `DISL loop`, `ENLL loop`,
`LDIS`, `LENL`, `UNTT l s c (u)`, `END`.
Responses `[NTP]`: `STAT` → `x ENBL, y DSBL`; `STAT loop` → `UNEQ` | `DSBL: RESPONDING` |
`DSBL: NOT RESPONDING` | `x BUSY, y DSBL`; a clean test prints `OK`.
There is no `LPBK`; `SLFT` here is BRI-only.

### 8.3 LD 60 (`DTI000`): digital loops

Commands `[NTP]`: `STAT`, `STAT loop`, `STAT loop ch`, `LCNT loop`, `RCNT loop`, `DISL loop`,
`ENLL loop`, `DSCH l ch`, `ENCH l ch`, `SLFT loop`, `RLBK`/`DLBK`.

T1 header `[CAP]`: `PRI* TRK LOOP 2 - ENBL` / `SERVICE RESTORE: YES` / `YEL ALM PROCESS: YES` /
`ALARM STATUS: NO ALARM`. No full T1 channel listing was found. The channel lines below come from an
E1 capture, where the last line read `CH 31 - DCH 5`; a forum T1 capture confirms channel 24 carries
the D-channel. Tag the T1 listing `approx`:

```
CH 01 - IDLE DID   VOD  *           CH 02 - IDLE DID   VOD  *
...
CH 24 - DCH 5
```

Channel states: `IDLE`, `BUSY`, `MBSY`, `DSBL`, `UNEQ`. A loop cannot be disabled while its D-channel
is up (`PRI010`).

### 8.4 LD 96 (`DCH000`): D-channels

Commands `[NTP]`: `STAT DCH (x)`, `ENL DCH x`, `DIS DCH x`, `EST DCH x`, `RLS DCH x`.

```
.STAT DCH
DCH 010 : OPER RLS DES :IPTRUNK
DCH 015 : OPER EST ACTV AUTO DES :ITAUCEIC
```

`[CAP]`. Application state `OPER`/`DSBL`; link state `EST ACTV`/`RLS`/`FAIL`.

### 8.5 LD 80 (`TRA000`): call trace

Commands `[NTP]`: `TRAC c dn`, `TRAC l s c u`, `TRAD loop ch`, `TRIP ip`.

```
ACTIVE TN 004 0 05 00
ORIG 004 0 05 00 6 SCR 0 5100 2008
TERM 008 0 03 06       6 2121 500
DIAL DN 2121
MAIN PM ESTD
TALKSLOT ORIG 22 TERM 22
QUEUE NONE
```

`[NTP]` (the manual's own example has `ORIG 04 0 0 05 00`, an apparent typo, corrected here).
Idle set: `IDLE TN 004 0 05 00`. Disabled: `DSBL TN …`.

### 8.6 LD 135 / 137 / 48

- LD 135 (`CCED000`): `STAT CPU`, `STAT HEALTH`, `STAT MEM`. Only a redundant-CPU capture exists;
  output for a single CP PM is `[UNV]`.
- LD 137 (`CIOD000`): `STAT`, `STAT ELNK`, `STAT HOST`. Output `[UNV]`.
- LD 48 (`LNK000`): `STAT ELAN` `[CAP]`:

```
.STAT ELAN

SERVER TASK: ENABLED
ELAN #: 016
APPL_IP_ID: 10 .0 .74 .5 LYR7: ACTIVE EMPTY APPL ACTIVE
```

### 8.7 Unsolicited messages

Printed on ports whose `USER` includes `MTC`/`BUG`. Real lines `[CAP]`:

```
TIM001 10:00 25/7/2012 CPU 0
DTA021 4
DCH: 10 RLS RED ALRM TIME: 4:44:57 22/12/2009
DTA023 4
DCH: 10 EST CONFIRM TIME: 4:45:29 22/12/2009
XMI001 8 1 0 XUT
DROL000 DAILY ROUTINE BEGIN
AUD000
```

- `TIMxxx hh:mm d/m/yyyy CPU n`: hourly timestamp.
- `DTA021 loop`: frame alignment alarm; `DTA023 loop`: PRI loop is up `[NTP]`.
- `XMI001 l s c`: card polling failure `[NTP]`.
- `AUD000`: clean background audit.
- `OVL021 aaa`: the system needs the overlay area (finish and `****` + `LOGO`) `[NTP]`.

No real line was found for a digital set being unplugged or an IP phone unregistering: do not invent
one.

---

## 9. LD 117 (`OAM000`, prompt `=> `)

Command form `=> COMMAND OBJECT [fields]`; `?` help and abbreviations work; errors are `SCH0099` and
`SCH0105` only `[NTP]`. `****` exits.

Commands `[NTP]`: `STIP TN l s c u`, `STIP TYPE aaa`, `STIP ZONE z`, `STIP NODE n`, `STIP TERMIP ip`;
`PRT DNIP dn cust`, `PRT IPDN ip`; `NEW ZONE n [intraBW intraStrategy interBW interStrategy intent]`
(strategies `BQ`/`BB`, intent `MO`/`BMG`/`VTRK`), `CHG ZONE`, `OUT ZONE n`, `PRT ZONE ALL`,
`PRT ZONE n`; `STAT SS`, `STAT SERV`, `STAT HOST`, `PRT HOST`, `PRT ELNK`, `STAT IPMG`,
`STAT ISET ALL`; `INV GENERATE SETS`, `INV PRT SETS`.

```
=> stip tn 61 9
TN        type HWID   STATUS HOSTIP  SIGNALING IP
61 0 0 9 i2004 MAC:           REG 47.11.216.138 47.11.215.47:5000
18000ae401ddb26602
```

```
=> PRT DNIP 4000 0
CUST 00 DN 4000
TN Type Key IP Address Zone Status
061-01 i2002 03 SCR 47.11.215.41 000 REG
061-00 i2004 00 SCR 47.11.215.39 000 REG
```

Both `[NTP]`; column alignment was lost in extraction, so tag the layout `approx`.
Output of `PRT ZONE`, `PRT HOST`, `PRT ELNK`, `STAT SERV`, `STAT SS`, `STAT IPMG`: `[UNV]`.

---

## 10. Customer, routes, trunks, dial plan

### 10.1 What "dial 9 for an outside line" really is

1. LD 86 `FEAT ESN`: `AC1 9` (the access code users dial).
2. LD 90 `FEAT NET`, `TRAN AC1`, `TYPE NPA | NXX | SPN`: the digits after 9 select a route list index
   (`RLI`).
3. LD 86 `FEAT RLB`: each `RLI` has ordered entries: `ROUT`, minimum `FRL`, digit manipulation `DMI`.
4. LD 87 `FEAT NCTL`: maps the set's `NCOS` (0–99) to an `FRL` (0–7). An entry is usable when the
   caller's FRL is at or above the entry's FRL and the route has a free trunk.
5. LD 86 `FEAT DGT`: `DMI` tables delete/insert digits before outpulsing.
6. The access code is always stripped.

`ACOD` in LD 16 is something else: a route's own direct-access code (real values: `5007`, `7001`),
used for testing, normally blocked by `TGAR`/`TARG`. It must not equal AC1.

`TGAR` (on the set/trunk) vs `TARG` (list on the route): direct access is denied when the caller's TGAR
is in the route's TARG list. For AC1 calls this check is skipped unless ESN `TGAR YES` `[NTP]`.

### 10.2 LD 15 (`CDB000`)

`REQ:` `NEW CHG OUT END`; `TYPE:` is a gate: `NET_DATA FTR_DATA TIM_DATA RDR_DATA LDN_DATA NIT_DATA
INT_DATA ATT_DATA CDR_DATA PWD_DATA ANI_DATA FFC_DATA…` or `CDB` for all `[NTP]`. Abbreviations accepted
(first three unique characters).

Sample prompts per gate `[NTP]`: NET `CUST OPT AC2 FNP ISDN PNI CLID(SIZE, ENTRY, HNTN, HLCL, DIDN,
HLOC, LSC) HNPA HNXX`; FTR `CUST OPT DGRP SPRE MUS`; TIM `CUST FLSH PHDT DIND DIDT`; RDR `CUST OPT FNAD
FNAT FNAL CFNA CFN0 CFN1 CFN2`. NCOS range is 0–99. There is no `AC1` prompt in LD 15.

### 10.3 LD 16 (`RDB000`) and LD 14 (`TRK000`)

LD 16 `REQ` `NEW CHG OUT END`, `TYPE RDB`. Main prompts `[NTP]`: `CUST ROUT DES TKTP … DTRK - DGTP
ISDN - MODE - DCH - IFC - PNI … ICOG SRCH TRMB STEP ACOD TARG … CDR …`. Typical PRI answers:
`TKTP DID` (or COT/TIE), `DTRK YES`, `DGTP PRI`, `ISDN YES`, `MODE PRA`, `ICOG IAO`. North American
`IFC` values are `[UNV]` (use `NI2`, tag `approx`).

LD 14 `REQ` `NEW x CHG OUT x MOV END`; `TYPE` `COT DID TIE WAT…` `[NTP]`. PRI session, prompt order
`[CAP]`; the values are adapted for a T1 (the real capture was an E1: `new 30`, `tie`, `TN xx 1`,
with a `PCML a` prompt after DES):

```
REQ: new 23
TYPE: did
TN   12 1
DES  PSTN
CUST 0
NCOS 0
RTMB 0 1
TGAR 1
CLS  unr dtn
```

`RTMB route member`. Analog trunk TNs are `l s c u` with an `XTRK` card type (`XUT` for NT8D14).

### 10.4 LD 86 / 87 / 90 (`ESN000`)

`REQ` `NEW CHG OUT PRT END`; `FEAT`: LD 86 `ESN RLB DGT`, LD 87 `CDP NCTL FCAS`, LD 90 `NET` `[NTP]`.

```
REQ prt
CUST 0
FEAT rlb
RLI 2

RLI 2
ENTR 0
LTER NO
ROUT 27
TOD 0 ON 1 ON 2 ON 3 ON
4 ON 5 ON 6 ON 7 ON
FRL 3
DMI 0
ISET 0
MFRL 4
```

```
REQ  prt
CUST 0
FEAT net
TRAN ac1
TYPE spn

SPN  01
FLEN 9
INPL YES
RLI  2
SDRR NONE
ITEI NONE
```

```
FEAT dgt
DMI  1
DEL  1
INST 035
CTYP UKWN
```

All `[CAP]`.

### 10.5 LD 17 (`CFN000`)

`REQ chg` only; `TYPE` gate: `ADAN PWD PARM CEQU OVLY VAS ATRN ALARM` `[NTP]`. Printing is LD 22.

```
REQ  chg
TYPE adan
ADAN new tty 3
CTYP pty
PORT 1
DNUM 03
DES  ELAN
FLOW
USER mtc bug sch
TTYLOG
BANR
```

`[CAP]`. `PWD` gate holds `FLTH`, `LOCK`, `LOUT`, `LNAME_OPTION` and the accounts. `OVLY` holds
`BKGD 044`, `TODR`, `DROL`, `MULTI_USER`.

---

## 11. Captures worth getting from the real switch

All read-only; none changes the database. Each closes an `[UNV]` gap above.

1. Press Enter, `LOGI`, a wrong password once, then log in: the exact header, banner and error lines.
2. `LD 20` → `PRT` / `TNB` for one digital set, one IP set and one analog set.
3. `LD 20` → `LUU` and `LTN` for one type.
4. `LD 22` → `ISS`, `SLT`, `PRT` / `PKG`.
5. `LD 32` → `STAT l s c u` on one digital and one IP set; `IDU` on each; `IDC` on a card.
6. `LD 117` → the banner, `STAT SERV`, `PRT ZONE ALL`, `STIP TN` for one phone.
7. `LD 95` → `PRT` / `NAME` for a few DNs; `LD 97`, `LD 95`, `LD 81`: just the banner line.
8. `LD 43` → `DAT` only (not `EDD`).

Remove or change real names and numbers before saving captures into the repo.

---

## 12. Sources

| Tag | Document |
|---|---|
| NTP-611 | *Software Input Output Reference: Administration*, NN43001-611 (Rls 7.5 issue 05.09; Rls 7.0 issue 04.09) |
| NTP-711 | *Software Input Output Reference: Maintenance*, NN43001-711 (Rls 7.5 05.05; Rls 7.6 06.03) |
| NTP-712 | *Software Input Output Reference: System Messages*, NN43001-712 (Rls 7.5 05.06; Rls 7.6 06.06) |
| NTP-125 | *Signaling Server IP Line Applications Fundamentals*, NN43001-125 |
| 553-3001-211 | *Circuit Card Description and Installation* (Rls 4.5) |
| 553-2751-100 | *Basic and Network Alternate Route Selection: General Description* |

Where to read them:

- Rls 7.5 set, linked from https://www.pbxbook.com/meridian/admin/adminovl.html and
  https://pbxbook.com/meridian/maint/sysmsg.html
- Rls 7.6: https://support.avaya.com/css/public/documents/100170584 (711),
  https://support.avaya.com/css/public/documents/100170585 (712),
  https://support.avaya.com/css/public/documents/100170587 (125)
- Rls 7.0 Administration: https://www.pbxmechanic.com/manuals/avaya/Avaya-Nortel-CS1000-software-inputoutput-Admin-1.pdf

Do not commit the PDFs to this repository (Avaya copyright).

Capture sources: Mike's PBX Cookbook (https://pbxbook.com/meridian/admin/contents.html, especially
`comcmds.html`, `meridian-faq.html`, `keys.html`, `cls.html`, `cpnd.html`, `mer_copy.html`,
`mer_mov.html`, `marp.html`, `/voip/i2004_tnb.html`, `/voip/1120e_tnb.html`) and tek-tips threads
(`https://www.tek-tips.com/threads/<id>/`): 1075110 (LD 10/11 header, SLT), 1513857 (OVL428),
1689023 (login/logout lines, unsolicited messages), 1749824 (DAT), 1613537 (EDD), 1642096 (ISSP),
1804052 (LD 117), 1793564 (TNB/DNB), 1138500 (3904 TNB), 1465066 (2616), 1347651 (DNB), 1505917
(STAT DCH), 1584110 (PRI alarms), 647269 (RLB, LTM), 1605945 (RDB).
