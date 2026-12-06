# GOLD transition verification

Run from the repository:

```
node node_modules/vite/bin/vite.js --config checks/gold-transitions/vite.config.mjs
node checks/gold-transitions/verify.mjs
```

The fixture uses the real GOLD coach, topic library, reader, practice and result components.
Only service responses and document/question data are synthetic. Practice is local-only.
RPCs, module preparation and document/catalog requests are deliberately delayed.
External HTTPS is blocked. No learner account, permission or database write is used.

Twenty-six scenarios cover 320×568, 375×667 and 1280×800, normal and reduced motion:
complete block, reinforcement round, and direct manual entry. Each animation frame records the rendered destination,
the target heading's top position and whether a mismatched-session fallback is
present. The check fails if the catalog flashes during guided navigation, the
wrong-session fallback appears, or the anchored heading moves after it becomes
visible. Traces and screenshots are written to `evidence/`; the summary is
`evidence/results.json`.

Changes verified:

- Server-issued journey transitions update the continuity snapshot while the
  source panel remains stable until authorization and destination preparation
  finish. Failed preparation retains retry and the saved server journey.
- A direct manual URL initializes the authenticated shell at the study route.
- Library route resolution happens before paint, avoiding a catalog frame.
- Catalog, reader-code and guided-body loading use one consistent pending view.
- The reader aligns its anchor before paint, including the contents-column
  layout update, with no second animation-frame scroll correction.
- Busy announcements do not insert a new visible row above the current action.
- Primary buttons show immediate pending feedback without moving or resizing.
  Pointer-to-feedback timing and button rectangles are recorded at each transition.
- GOLD uses a single 160ms opacity entry, without translating text or animating
  shell padding. Reduced motion disables the entry and pending spinner motion.
- Pending reader surfaces retain the light, dark or sepia reading preference.
- Saving and fresh result validation reserve the final card layout. Every frame
  checks the card height and the position of the options below it (zero shift).
- The reserved area also remains when a different saved session requires safe
  itinerary recovery. Six focused cases verify this branch without allowing
  continuation against the stale session (`--stale-only`).
- Normal motion is verified by changing opacity over multiple rendered frames,
  with `prefers-reduced-motion` explicitly false, as well as the 160ms duration.
- Width and height changes retain the guided heading and, after scrolling, the
  actual paragraph being read. The check crosses mobile, tablet and desktop.

Latest local run: 403 required build tests passed.
The twenty-six browser scenarios verify stable action geometry and reading anchors,
stable saving layouts, actual normal animations, correct loading themes, reduced
motion and zero browser errors. Feedback timings
are synthetic local measurements, not real learner performance metrics.

The build includes transition guards, reader regression tests and authenticated
shell tests. This is a synthetic browser flow, not a measured real learner session.
No pedagogical rule, scoring, authorization or saved history is changed.
