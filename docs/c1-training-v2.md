# C1 training increment — isolation and adaptive challenge
- Ordinary C1 snapshots, ID lookup, question bank and approved topic rows exclude linked practical question IDs (including draft cases when the question itself is approved). Published case assembly opts in and retains exact IDs/order. Other curricula keep existing selection.
- Deploy and test the read-only classification RPC in DEV before the client. Client fails closed if unavailable. No production migration or import.
- Desafío: target 60% new and 40% reviewed, using the existing adaptive selector; fill from available pool. Not official exam weights.
- Remaining: audit alternate paths and resumed sessions, integration/RLS tests, existing tests/mocks, rank full cases, mixed sessions and separate statistics. No GOLD publication before verification.
