# QUANTIA DESIGN 004 — Original visual contract

Reference reviewed: AI Studio export quantia(1).zip, variant Original (all overrides disabled).
- src/design-lab/studioEngine.ts:199–220 (palette), 381–389 (font pairings), 424–465 (geometry, balanced density, elevation, motion).
- src/design-lab/ComposableKuantiaApp.tsx:149–215 (surfaces and controls), 308–320 (progress), 521–544 (rendered 240px sidebar), 739–765 (header), 1049–1281 (home), 1311–1414 (catalogue), 1987–2029 (mobile).
- ds-r1-studio-default.png: hero, indicator row, compact priorities list. The catalogue says 256px sidebar but the actual renderer uses w-60 (240px); follow the renderer.
- Do not copy demoData.ts, the design-lab shell, invented scores, weights, rachas or session recommendations.

Shared tokens and opt-in classes: src/index.css, --qt-* and q-panel, q-card-pad, q-section-pad, q-button, q-control, q-nav-group, q-nav-tab, q-progress.
Original: 20px cards, 12px controls, 20px card padding / 24px section padding / 16px grid gap, 200ms transitions, 1px borders and subtle shadow. Mobile keeps 64px navigation and 44px controls for usability; 16px padding / 12px gap at small widths. Use indigo for primary actions; risk is amber and has explicit labels. No changes to routes, access, API or database.

Home order: recommendation → actual progress → prioritized topics → quick access → exam horizon → optional detail. Unified programmes retain one coverage metric; programmes with real common and specific parts retain both. The progress percentage describes coverage, not mastery. Priority bars express registered failure rate, not mastery. Keep meaningful empty states and missing values.
Study: adapt catalogue, filters and bank presentation; preserve reader layout, annotations, document routes and reader themes. Statistics: shared white surfaces and tabs; retain existing dark overview contrast as a deliberate exception, without decorative blur. Settings: shared fields and actions. Test modes and validation remain intact.
Typography: Original uses Plus Jakarta Sans and IBM Plex Mono. ZIP has remote Google Fonts links but no font files. Production CSP only permits self-hosted fonts; do not broaden it. The CSS specifies the intended font stacks with system fallbacks until locally bundled fonts are available. No external font requests or new dependencies in this phase.
Release: experimental branch only; require successful build, regression checks and actual visual review on desktop and mobile before promotion.
