# GOLD block completion

Base: `ac03dfef422996d8bf311ab288d6e5ae8438e22b` on `release/gold-learning-pilot-001`.

For a GOLD-issued session, the protected continuation is now the first content on the result screen. Confirmed answers lead to one primary action: continue learning or follow the existing targeted reinforcement. The conventional test menu is replaced by secondary answer review and return-to-GOLD actions. Scores, penalties, timing, per-topic results and statistics remain available under a closed `Ver resultado del bloque` disclosure. The confirmed pedagogical evidence and phases remain under a separate closed learning-follow-up disclosure. Conventional practice retains its existing interface.

No transition API, authorization, database, question selection, scoring, daily-goal policy or journey persistence has changed. Results still wait for synchronization and matching server confirmation. Closed or invalidated journeys return to GOLD rather than relaunching the old block. A correct answer to the target family with complementary errors keeps the existing differentiated reinforcement.

Run the synthetic full-component check:

```
node node_modules/vite/bin/vite.js --config checks/gold-session-close/vite.config.mjs
node checks/gold-session-close/verify.mjs
```

The fixture uses the real `PostTestStats` and `GoldPilotCoach`, replacing journey requests, annotation storage and the explicit synchronization retry with local synthetic responses. External HTTPS requests are blocked by the browser test. No real learner session, account, permission or database write is used. The surrounding header is representative rather than the complete authenticated shell. Animations are disabled during contrast measurements to avoid sampling the entry fade.

The check covers twelve result states at 375×667, 390×844 and 1280×800: success, reinforcement, partial answers, saving, retryable synchronization, empty submission, read error, mismatched session, saved reading, closed journey, advance failure and loading. It verifies CTA position without scrolling, collapsed disclosures, absence of the conventional menu, no horizontal overflow, no browser exceptions and axe accessibility. It also opens result details and answer review, reads explanations, follows the synthetic next-step/manual callbacks and retries failed preparation and synchronization.

`evidence/results.json` records the 36 visual scenarios; screenshots are generated beside it. Browser checks demonstrate synthetic component behavior, not an authenticated end-to-end learner session. The required build also runs the new menu tests and existing conventional-result regression tests.
