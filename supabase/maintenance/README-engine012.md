# Engine 012 — CI closure and safe active-exam drafts

CI for Engine 011 failed lint and three browser runs (desktop and two mobile
viewports) because the active C1 simulacro draft serialized explicit grading.
New drafts serialize only selection identity and timing evidence; correctness
is restored only when the recorded question fingerprint still matches.
Legacy grade evidence is checked in memory before migration, not overwritten.
The fingerprint detects accidental changes, not malicious tampering: the
server-side canonical validation remains essential.

Regression checks cover correct restoration, changed source rejection, legacy
grade disagreement, and the absence of grading keys in active local storage.
The browser scenario additionally exercises the approved neutral explanation
and practical example after finalizing the simulation, with mocked transport.

No production data or pilot grants are changed by this candidate. An actual
authenticated staging user and a complete green CI remain mandatory gates.
