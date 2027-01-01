# Change log

The initial worktree was already modified. File coverage reflects the working copy rather than only committed history. This audit adds twelve reports under audit/. Implementation entries and final validation follow after the baseline review.

## Implementation

The pre-edit scan was compared to a second digest pass. The following 35 existing files changed in this audit. The existing app and tests had other uncommitted edits at baseline, which were left intact. No application source files were deleted. The temporary debug screenshot experiment was reverted.

| Paths | Change and consequence |
|---|---|
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackEngine.kt` | Rebase recovery on seeks, preserve a matching refresh token, identify EOF occurrences, avoid paused recovery, cancel obsolete writers, disallow cross-protocol redirects and clear play intent on reset and owner replacement. Allow fully buffered short tails and explicitly hand off to an unresolved successor. Add service state to diagnostics. Rebuild required. |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/MavrixfyPlaybackModule.kt`, `src/services/audio/NativePlaybackPlayer.ts` | Route setup and play through the shared service-start helper and expose optional diagnostics and refresh fields in TypeScript. Background refusal remains recoverable and can be observed without logging private details. |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackService.kt` | Stop outstanding preload on remote Stop. Gate controller access. Verify third-party controller compatibility. |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackSourceRefreshTest.kt` | Add generated HTTP audio beyond 75 seconds, backward seek with rejected and refreshed ranges, repeat-one, service diagnostics and reset intent coverage. Isolate loopback URLs across runs. Longer emulator suite. |
| `modules/mavrixfy-playback/ios/MavrixfyPlaybackModule.swift`, `modules/mavrixfy-playback/ios/NativePlayback.swift`, `scripts/ios-playback-engine.test.swift` | Ownership-scoped emitter teardown and a replacement test. Requires a macOS build and device verification. |
| `modules/mavrixfy-playback/README.md` | Correct active Media3 version in overview while retaining historical notes. |
| `src/services/audio/audioSyncListeners.ts`, `scripts/audio-app-flow.regression.test.cjs` | Use the live position on a confirmed stall and test stale EOF/seek behavior. |
| `.easignore`, `.gitignore` | Exclude signing properties, also exclude graph cache from build archive. |
| `app.json`, `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/values/strings.xml`, `scripts/native-runtime.regression.test.cjs` | Remove unused location configuration and block coarse location. Update native runtime identifiers and matching test expectations. Older binaries remain on their own update runtime. |
| `package.json`, `package-lock.json`, `functions/package-lock.json` | Remove three packages and apply scoped dependency fixes. See [dependency report](DEPENDENCY_REPORT.md) for versions and tradeoffs. |
| `src/lib/downloads/licenseSync.ts`, `src/lib/downloads/downloadManager.ts`, `src/lib/downloads/downloadStore.ts`, `scripts/offline-license.regression.test.cjs` | Validate grants, limit refresh concurrency, guard account-generation writes, retain explicit missing-function grace. Other server failures now block new grants. |
| `src/contexts/NetworkContext.tsx`, `src/lib/query-client.ts`, `scripts/network-state.regression.test.cjs` | Feed guarded network results to TanStack and forward the default request abort signal. Online-only queries can now pause offline. |
| `src/features/home/components/FestivalHeaderBanner.tsx`, `scripts/home-feed.regression.test.cjs` | Connect existing artwork and query navigation, bound cached dimensions and supply test dependencies. Remote assets still take precedence. The only shipped winter asset is the dark WebP, currently shared by both themes. |
| `src/lib/apiUrlPolicy.ts`, `src/services/lyricsService.ts`, `scripts/lyrics-service.regression.test.cjs`, `scripts/preview-yuma-lyrics.cjs` | Normalize trailing dots and private IPv6 ranges. Filter initial TTML URLs and provide URL support to the preview VM. Insecure endpoints now fall through to alternatives. |
| `src/services/notificationService.ts`, `scripts/startup-native-compat.regression.test.cjs` | Prevent external notification targets reaching the internal router. Ignore delayed responses after unsubscribe, before consuming a tap ID. Existing internal paths, queries and Mavrixfy custom links are covered by the new tests. |

## Added reports

- `audit/EXECUTIVE_SUMMARY.md` gives the release decision.
- `audit/FILE_COVERAGE.md` records pre-repair file status.
- `audit/ARCHITECTURE_REPORT.md` maps routes and connections.
- `audit/AUDIO_ENGINE_REPORT.md` explains playback ownership and failure paths.
- `audit/BUG_REGISTER.md` tracks findings and remaining work.
- `audit/PERFORMANCE_REPORT.md` records observations and measurement limits.
- `audit/SECURITY_REPORT.md` details security and privacy controls.
- `audit/DEPENDENCY_REPORT.md` maps direct packages and advisories.
- `audit/NATIVE_ANDROID_IOS_REPORT.md` documents platform configuration.
- `audit/FIX_PLAN.md` records priorities and remaining verification.
- `audit/CHANGES.md` records changes relative to the initial working tree.
- `audit/VALIDATION_REPORT.md` records commands, failures and individual results.

Regenerated dependency trees and ignored compiler outputs are build products and excluded from the source change list. No commit, publish or deploy was performed.

## Follow-up repairs

- `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackEngine.kt` uses the selected duration to recover short remote timelines, retains the correct transition position, removes stale duration on URL replacement, records recovery details and hashes progressive cache keys.
- `src/services/audio/NativePlaybackPlayer.ts` exposes optional numeric pause reasons and bounded recovery diagnostics.
- `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackSourceRefreshTest.kt` adds short response, queue, repeat, catalog control and cache cases plus HTTP diagnostics assertions.
- `scripts/audio-app-flow.regression.test.cjs` drives the background listener and command hook through duplicate requests, delayed completion and Pause.
- `package.json` and `package-lock.json` scope the selector override and pin its transitive updates. The lock also includes the compatible lint dependency patches.
- New `scripts/svg-selector.regression.test.cjs` exercises the installed SVG CSS adapter.

See [validation](VALIDATION_REPORT.md#follow-up-verification). Revert the override with its lock changes as a unit if rendering regresses. Rebuild Android for any engine rollback. No cloud change was made.

## Connected handset pass

- `package.json` and `package-lock.json` scope the second override to Babel's glob dependency. It clears the glob and Babel audit entries and removes the older minimatch path.
- `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackSourceRefreshTest.kt` moves the HTTP rejection fixture's backward-seek target away from the startup cache and the initial late range.

See [handset evidence](VALIDATION_REPORT.md#connected-vivo-1901-on-31-december-2026).
