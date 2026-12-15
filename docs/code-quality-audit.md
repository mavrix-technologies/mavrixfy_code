# Code quality audit — 15 December 2026

Repository-wide static inventory covered 625 project text files (about 132,000 lines), including 524 JavaScript/TypeScript files. Import traversal, cross-file references, compiler diagnostics, lint, artifact searches, and targeted code review were used together. Generated bundles, dependencies, local credentials, and build caches were excluded from source analysis. This is a static audit with targeted runtime regression coverage, not a claim that every execution path was manually tested.

## Cleanup applied

- Removed the unreferenced AI mark, obsolete assistant response renderer, retired Home pager helpers, and an unused cache manager. The latter had no producers or consumers; authentication only cleared its empty maps.
- Removed the developer test-song loader, its empty-player button, hook state, callbacks, props, and styles.
- Removed obsolete component props and their callers, an unused player style computation, redundant imports, and an unused cached-festival parameter.
- Removed the test for the retired response renderer and stale pager assertions. Kept the Home test that checks the current single-feed category behavior.
- Deleted tracked Python bytecode; Git and EAS now exclude Python cache artifacts. Removed a duplicate ignore entry and deduplicated Metro extension lists.
- Enabled TypeScript `noUnusedLocals` and `noUnusedParameters`. Existing CI already runs typecheck, tests, and lint.

## Reliability fixes

- **Authentication rate limiter:** serialize checks and clears per identifier; validate stored JSON; retain bounded session state during storage failures; report the actual remaining attempts. Failed cleanup cannot turn successful authentication into an error or reload an old block during the session.
- **Network state:** older async checks cannot overwrite a newer native event or recheck. Pending checks are ignored after unmount.
- **Lyrics cache:** serialize persistent writes so concurrent song lookups keep both entries; load storage once; bound positive and negative caches to 120 entries.
- **Remote configuration:** share one hydration promise; wait for hydration before forced refreshes; handle failed storage writes; retain the request deadline through response parsing.
- **Standby player:** correct the artwork memo dependency so React Compiler can preserve its optimization.

New regressions cover concurrent requests, invalid/full storage, cleanup ordering, expired blocks, stale network responses, unmounts, parallel lyrics writes, and remote-config hydration.

## Validation

- TypeScript: passed, including the new unused-declaration checks.
- ESLint: passed.
- Regression suite: 923 passed, zero failed.
- Android production JavaScript/Hermes export: passed.
- Diff whitespace check: passed.

Dependency candidates were checked against build configuration and implicit framework/type usage; there was no confirmed unused dependency to remove. Native instrumentation, full APK/IPA compilation, and physical-device playback were not run in this audit. Existing unrelated workspace changes were preserved.
