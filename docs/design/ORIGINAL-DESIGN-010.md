# DESIGN 010 — Statistics with progressive depth

Reference re-opened: exact AI Studio export quantia(1).zip, src/design-lab/ComposableKuantiaApp.tsx lines 1011–1044, Original chart branch: weekly activity and net-score trend in simple white surfaces. Prototype uses DEMO_WEEKLY_ACTIVITY and DEMO_EVOLUTION. We use only existing real statistics and keep the live evolution metric as accuracy, not relabelled as net score.

- Keep all three existing sections (overview/simulator, syllabus/blocks, evolution/habits) and all analytical tools, detailed data, score assumptions, tabs, matrix, laws, mosaic, calendar and practice actions. No changes to metrics, scoring, models or source data.
- Light overview with three explicitly labelled preparation/accuracy/coverage indicators, confidence and interval, memory distribution, backlog and weekly volume. Preserve missing-versus-zero distinctions. Compact weekly bars use existing evolution helper, recent available sessions, and no fabricated chart data.
- Top three existing risk-classified topics, sorted by fragile count descending then lower observed accuracy. Direct practice callback and filter to full risk list. No new mastery algorithm; partial data remains identified.
- Topic rows label coverage and accuracy separately, expose risk as text, maintain expandable detailed memory and trend. Compact simulator, chart legend and controls; 70% is a training reference, not an official cutoff.
- Preview only. Automated regression plus visual checks required. No database or production changes.
