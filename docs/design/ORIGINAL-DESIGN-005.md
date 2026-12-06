# QUANTIA DESIGN 005 — Original and navigation

## Exact design source
Reviewed quantia(1).zip, variant Original:
- studioEngine.ts:424–465: 20px/12px radius, balanced 20/24/16px geometry, 200ms motion.
- ComposableKuantiaApp.tsx:149–215: 200ms easing cubic-bezier(0.16, 1, 0.3, 1).
- ComposableKuantiaApp.tsx:1311–1414: catalogue search, filter and compact list.
- ComposableKuantiaApp.tsx:1416–1462: descriptive activity cards.
- ComposableKuantiaApp.tsx:1011–1045: two restrained chart surfaces.
- ComposableKuantiaApp.tsx:2033–2085: persistent chrome and 1140px content cap.
The demo has in-memory data. Do not equate its latency with authenticated production latency.

## Controlled adaptation
- Local Original typography: Plus Jakarta Sans variable normal/italic and IBM Plex Mono 400/600 normal, Latin WOFF2 assets pinned to fontsource/font-files commit 8bc6a3515f2b74c0aa48c1b66955f42868e1bb28. Verified Git blob IDs against source. Original SIL OFL notices kept in source and published under assets/font-licenses. No external runtime font request, no CSP or dependency changes.
- Persistent shell, 1140px core content width, short 160ms opacity-only view entry, 200ms control easing. Reduced-motion honored. Gold flow and active test/reader navigation not re-keyed or delayed.
- Intent-based code prefetch (focus/pointer), idle prefetch only after initial dashboard data, skip data-saving and slow networks. No speculative user-data queries. No navigation awaits a preload. Network/render latency still needs real-device measurement.
- Catalogue: compact list for C1, retain existing official wording, study/repaso/practice/materials, availability and actual reading state. Do not substitute demonstration mastery or weights.
- Activities: descriptions added to currently allowed modes, preserving mode selection, case availability, preferences, validation and configuration.
- Statistics: compact numerical hierarchy, consistent spacing and immediate chart rendering; retain real series, filters, scoring and dark readiness contrast.
- Tests: connection eligibility and existing route/regression suite. No release to main, no backend changes. Real desktop/mobile visual and performance verification remain required before production.
