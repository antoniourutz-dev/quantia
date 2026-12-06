# GOLD student interface verification

Base: `e1b288af3e7794f3fe4fd1f769f025a7f4e5f1db`, `release/gold-learning-pilot-001`.

The main coach now presents the next action before any plan, statistics or itinerary. `Ver mi progreso` and daily goal settings are native disclosures, closed initially. The daily status distinguishes a workload goal from elapsed time; detailed estimates retain their original labels. The reader bar, transition handlers, server preflight, synchronization, permissions, planner and additional-learning algorithm are unchanged.

The fixture imports the real `GoldPilotCoach` and project CSS, replacing only its journey API with synthetic data. It has no authenticated learner session and refuses writes. Its surrounding header is representative, not the complete authenticated application shell. It is not a production route or a learner activation.

Run the local fixture with:

```
node node_modules/vite/bin/vite.js --config checks/gold-student-ui/vite.config.mjs
node checks/gold-student-ui/verify.mjs
```

The browser check uses installed Chrome and checks 12 states at 375×667, 390×844 and 1280×800: additional learning (20-minute goal, 83 estimated workload minutes, 48 answers, three questions from topics 1 and 3), ordinary proposal, study proposal, saved reading, ready practice, pending practice, feedback, retryable error, loading, empty material, waiting and no eligible additional work.

It checks CTA position without scrolling, closed disclosures, hidden phases, horizontal overflow, accessibility with axe, expansion of all 34 topics and goal editing. Screenshots and `evidence/results.json` are generated locally. Results are fixture evidence, not proof of an authenticated learner's end-to-end session.

Validation: the project build includes the editorial, GOLD, access-control and production-regression suites (348 tests), followed by TypeScript and Vite/PWA compilation. The continuity tests include the original after-goal launch, fresh server revalidation, duplicate-click protection and retry behavior, plus a new disclosure/action-order check. No database, permissions, history, questions, daily objective policy, pedagogical algorithm or student activation changes are included.
