Review of how the lessons and guides are formatted, how deep they go, and which loads (LDs) are thinly covered.

# Content coverage review (2026-12-29)

Counts come from the content files at v0.10.0. "Mentions" means the item names the LD, not that it teaches it.

## Format

- 33 lessons, about 175 words each: summary, 3-5 sections (paragraph, optional code), one "try it" line.
- 24 walkthroughs, 46 labs, 12 tickets, 68 quiz questions.
- 37 load reference entries: summary, plain-English line, 1-6 commands. 206 prompt entries.

## Coverage by load

| Group | Loads | State |
|---|---|---|
| Good | 10, 11, 20, 32, 43, 95 | Lessons, labs, quizzes and tickets |
| Moderate | 2, 14, 16, 17, 21, 22, 60, 86, 96, 117, 135 | Taught, but compressed |
| Thin | 15, 18, 23, 30, 48, 57, 80, 81, 83, 87, 90, 97, 137 | A few sentences or one lab |
| No lesson | 12, 37, 45, 49, 56, 73, 93 | Reference entry and one walkthrough mention each; 49 and 73 also have a quiz question, 49 two labs |

## Gaps

- SIP trunking has labs but no lesson.
- ACD, CDR, E1, night service, attendant consoles and CPU switchover get a passing mention or none in lessons.
- LD 87, 90 and 97 list one command each in the reference; LD 117 lists five although the engine supports many more.
- The Guide reference shows only the first three commands per load (`src/ui/Guide.jsx`, `slice(0, 3)`).
- Lesson numbers do not follow track order (Lesson 23 is in Basics).

## Suggested order

1. One full page per load: purpose, when to use it, commands, prompt order, annotated session, mistakes, undo/save, related loads.
2. Start with 15, 16/14, 86/87/90, 117, 60/96; then the thin group.
3. The no-lesson group needs sources first (see backlog); until then keep it labelled approximate.

## Done in v0.11.0

- 37 load pages (Guide → Loads), one per overlay.
- 12 new lessons: D-channel trace, clock sync, ports and self-tests, CPU redundancy, date and DST, code restriction and DID, SIP trunks, E1 and second customer, speed call/hunt/star codes, consoles/night/tenants, ACD, CDR. 45 in total.
- The 33 existing lessons were rewritten: shorter text, lists, and examples replayed through the engine. Numbers now follow the track order.
- Corrected: `SRCH RRB` (LD 16 takes `RR`), `****` in LD 17 `ADAN` (saves only at the `ADAN` prompt), "Equipment Data Dump" (no source), quiz `scn-7`, `scn-9` and `ovl-22`.
- 12 new quiz questions (80). The reference shows all commands per load.

Still open: night service data (LD 15 `NIT`) and the effect of FCR trees on calls are not modelled in the engine, so they are described only.
