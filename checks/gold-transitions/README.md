# GOLD transition verification

Run from the repository:

```
node node_modules/vite/bin/vite.js --config checks/gold-transitions/vite.config.mjs
node checks/gold-transitions/verify.mjs
```

The fixture uses the real GOLD coach, topic library, reader and result component.
Only service responses, document data and the practice destination are synthetic.
RPCs, module preparation and document/catalog requests are deliberately delayed.
External HTTPS is blocked. No learner account, permission or database write is used.

Six scenarios cover 375×667 and 1280×800: complete block, reinforcement round,
and direct manual entry. Each animation frame records the rendered destination,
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

The build includes transition guards, reader regression tests and authenticated
shell tests. This is a synthetic browser flow, not a measured real learner session.
No pedagogical rule, scoring, authorization or saved history is changed.
