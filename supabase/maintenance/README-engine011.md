# Engine 011 — canonical verification and event parity

Integration successor to Engine 010. The atomic transaction validates new C1 GV
attempts against the canonical question row independently of displayed position.
It requires the question to belong to C1 GV, the user to have scope and private
ownership (if applicable), and the key to match; forged/unknown keys fail closed.
Known C1 questions cannot be submitted under a different curriculum.
Existing exact replay does not regrade historical attempts against today's key.
The parser no longer silently substitutes "a" for an absent or invalid key.
Persist changed_from_correct separately from changed_answer (null for missing
legacy telemetry); compare recorded known telemetry on exact retry.

Test the atomic RPC only on synthetic data before deploying the sync edge.
The QA branch requires the production-shaped changed_from_correct boolean
column; production already has it. Do not install the atomic RPC independently
of the ordered, reviewed release. C1 canonical check does not establish access
or shared-question parity for other curricula. Full authenticated HTTP and
browser tests must pass before any production change. The QA Edge deployment
uses a distinct function name and requires JWTs; do not route production to it.

Read-only production verification: 1,014 C1 events, zero missing bank rows,
wrong curriculum, key mismatch, private ownership mismatch or absent scope.
192 historical repair candidates remain (183 eligible, 9 excluded); recompute
under a maintenance lock and fingerprint before applying. No historical grades
or events are to be changed. Do not activate production pilot before release gates.
