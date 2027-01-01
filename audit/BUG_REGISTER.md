# Findings and disposition

Baseline rows record the evidence available before implementation. Final dispositions and checks appear below. Paths under `android-player/` expand to `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/`.

| ID / severity | Location and function | Reproduction and root cause | Remedy and evidence |
|---|---|---|---|
| A01 high | android-player/PlaybackEngine.kt updateTrackedProgress, onPlayerError and src/services/audio/audioSyncListeners.ts watchBuffering | Play beyond 30 s, seek backward, then interrupt the stream. Kotlin retains a maximum clock. JS also chooses the larger stale clock. | Rebase recovery on a seek and prefer a valid active snapshot. Add native and JS regressions. |
| A02 high | android-player/PlaybackEngine.kt onPlaybackStateChanged | Let EOF queue up then change selection. Normal Android EOF sends no ID or index despite JS occurrence filters. | Include selected track, index and time at emission. Replay delayed EOF in tests. |
| A03 medium | android-player/PlaybackEngine.kt scheduleUpcomingPreload and PlaybackService.kt stop | Replace a warming queue or stop remotely during a byte read. Generation checks alone do not cancel in-flight writers. | Cancel obsolete writers and recheck generation. Cover Stop and successor changes. |
| A04 high | modules/mavrixfy-playback/ios/MavrixfyPlaybackModule.swift OnDestroy | Attach bridge B before A's delayed teardown. A clears B's shared emitter. | Bind/detach by ownership on main queue. Verify on macOS. |
| S01 high | android-player/PlaybackService.kt onConnect | Exported library accepts every controller with default and custom commands for personal content. | Gate trust and verify own browser, Android Auto and system media buttons. Static exposure review only. |
| S02 high | .easignore archive selection | Local android/keystore.properties not explicitly ignored. | Exclude it, credentials variants and graph outputs. Verify exact matches. |
| S03 high | src/lib/downloads/licenseSync.ts issueOfflineLicense | Simulate missing profile or malformed success. Most failures lead to a client grant. | Reject explicit failures and invalid grants. Preserve documented function-not-found behavior. |
| S04 medium | android-player/PlaybackEngine.kt buildCacheDataSourceFactory | Cross-protocol redirect option permits changing transport security level. | Disable cross-protocol redirects. Verify same-protocol HTTP fixtures and retest authorized CDN redirects. |
| S05 medium | app.json and android/app/src/main/AndroidManifest.xml | Merge release manifest. Coarse location appears although no location-consuming source was found. | Block coarse permission and remove unused config if verified. Check release merge. |
| D01 critical advisory | functions/package-lock.json websocket-driver, semver | Run npm audit on the separate Functions lock. | Refresh within compatible constraints. Validate lock and callable tests. |
| D02 high advisory | package.json overrides, package-lock.json | Root npm audit includes pinned vulnerable XML parser, node-forge and indirect design/parser dependencies. | Apply safe compatible fixes only. Re-audit and record remaining chains. |
| N01 medium | src/contexts/NetworkContext.tsx NetworkProvider | Emit offline state. Context updates, QueryClient online state does not. | Forward latest checked and event state once, test race and cleanup. |
| N02 medium | src/lib/downloads/licenseSync.ts refreshLicenses and src/lib/downloads/downloadManager.ts syncLicenses | Many downloads trigger concurrent renewal for all. Account changes during await can apply revoked status in another account. | Bound concurrency and check generation at write boundaries. |
| U01 medium | src/features/home/components/FestivalHeaderBanner.tsx | Missing remote artwork and configured search. Baseline ignores bundled source and targetQuery. | Use existing bundled asset and route. Baseline festival-theme regression failed. |
| T01 low | scripts/home-feed.regression.test.cjs ambient fixture | Run suite. The isolated loader lacks the new palette dependency. | Supply dependency without weakening existing assertions. |
| R01 release risk | src/services/youtube/SharedYouTubeStreamResolver.ts and native lifecycle | Historical stop around 60–75 s. No confirmed single failure mechanism. | Authorized instrumented long-stream and physical lock tests remain open. |
| R02 medium | android-player/MavrixfyPlaybackModule.kt setup and command | startService is wrapped in discarded runCatching results. Silent failures can leave foreground state unknown. | Add safe diagnostic status and test background restart before changing service policy. |
| R03 medium | android-player/PlaybackEngine.kt setQueue | Reverse a large preserved queue. Repeated linear scans can block the main queue. | Benchmark first and retain occurrence semantics. |
| R04 high policy | functions/index.js issueOfflineLicense | Missing rights document defaults to permissive metadata. No explicit policy for uncatalogued songs was supplied. | Confirm catalog rights and grace policy before release. No silent policy rewrite. |

## Additional findings from validation

| ID / severity | Location | Reproduction and cause | Action |
|---|---|---|---|
| A05 high | android-player/PlaybackEngine.kt reset and catalog | Play, reset and load a new queue. The instrumented delayedSourceUpdates test observed true instead of false at PlaybackIntegrationTest.kt:227. stop() preserved Play. | Pause explicitly and share cleanup between reset and account switch. |
| S06 medium | src/services/lyricsService.ts TTML retrieval | A provider-controlled string was fetched without URL checks. Non-HTTPS, credential-bearing or local targets could be attempted. | Restrict initial candidate URLs and preserve safe fallbacks. Test with a mocked provider. DNS and redirect validation remain separate. |
| N03 low | src/lib/query-client.ts default query function | Cancel an in-flight default query. Query's signal is ignored by fetch. Most current queries specify their own functions. | Forward the supplied signal. |
| D03 low | modules/mavrixfy-playback/README.md and package-lock.json | Prior module README cites Media3 1.9.0 while Gradle resolves 1.11.2. Lock root cites 3.7.0. | Correct baseline metadata and verify with Gradle/npm. |
| A06 high | android-player/PlaybackEngine.kt load control and item boundary | Queue a 30 s WAV then a blank source. Seek to 29.9. Media3 waits at a fully buffered short tail for the successor which depends on transition. | Permit a complete tail to start, then select the unresolved successor on the end reason. The unchanged automaticAdvanceWaitsForUnresolvedSourceThenUsesResolvedAudio test passed after both adjustments. |
| A07 high | android-player/PlaybackEngine.kt requestSourceRefresh and onMediaItemTransition | Seek from 80 to 4 s, return 403. A queued playlist replacement retires the refresh token and issues a plain request. | Retain the token when ID, index and replacement reason agree. The two-case rerun showed exactly one refresh near 4 s. |
| R05 medium | android-player/PlaybackEngine.kt and PlaybackService.kt Android TV sleep | Send sleep during background HTTP playback. Position remained 20.552 s, speed zero, foreground service still attached. Explicit Play resumed. | Open device-specific behavior. Capture OS pause/focus reason on phone and TV. Do not override user or OS pause. |
| R06 medium | android-player/CarMediaRepository.kt and PlaybackEngine.kt cacheKeyFor | Persist a prepared remote selection. Private app storage may retain headers and signed URLs. | Review only. Confirm deletion and credential lifetimes on sign-out and storage eviction before changing cold restoration. |
| R07 medium | app.json iOS transport | Inspect media transport exceptions. Media loading is more permissive than the API policy. | Verify licensed hosts and redirect behavior on iOS before tightening. |
| R08 medium | android-player/PlaybackEngine.kt renderer and PlaybackService.kt onConnect | Compile against 1.11.2. Deprecated audio provider and command APIs remain. | Compatible today. Profile replacement renderers and retest controls before the next Media3 update. |

## Disposition and traceability

| IDs | Status | Evidence and next gate |
|---|---|---|
| A01, A02 | Fixed within tested scope | JS stall and stale EOF fixtures, rejected HTTP range and single identified native completion. Still test same-ID queue replacement and long network stalls. |
| A03 | Implemented | Kotlin compilation and Stop/replay coverage. No direct byte counter for a blocked in-flight socket. |
| A04 | Implemented, native verification pending | Swift ownership test added. Windows cannot run Xcode or AVFoundation. |
| A05, A06, A07 | Fixed within tested scope | See Android case ledger for reset, unresolved transition, repeat-one and rejection/retry. |
| S01 | Implemented, partial platform verification | Same-app browser and media keys verified in instrumentation. One independent Android platform browser with a different UID was rejected on API 30. Other legacy clients and car hardware remain open. |
| S02 | Fixed locally | Ignore matcher and unaffected EAS workflow. No past build archives inspected. |
| S03, N02 | Fixed for tested inputs | Offline license regressions cover denial, malformed grants, legacy missing-function fallback, two-worker bound and account changes. R04 remains. |
| S04, S05, S06 | Implemented | HTTP regression, merge review and mocked TTML tests. Redirect chains, DNS resolution and iOS privacy remain separate. |
| N01, N03 | Implemented | Network fixtures, source review and type check. Retest real reconnect and abort timing. |
| U01, T01 | Fixed within tested scope | Both original failing tests now pass. Check remote error fallback and banner layout on devices. |
| D01, D03 | Fixed in lock and metadata | Functions audit clean and Node 22 export check. Gradle resolves 1.11.2 and lock root matches manifest. |
| D02 | High findings cleared | A scoped selector update cleared both high entries. Eleven moderate root findings remain. See [dependency report](DEPENDENCY_REPORT.md#selector-update). |
| R02 | Diagnostic added | Setup and Play now record refusal and attachment. No automatic policy workaround. Force a rejected start under OS restrictions before claiming recovery. |
| R01, R03–R08 | Open | Follow the [release gates](FIX_PLAN.md). These risks include hypotheses and unmeasured cases. |

## Late navigation review

| ID / severity | Location | Reproduction and cause | Required change |
|---|---|---|---|
| S07 medium | src/services/notificationService.ts resolveNotificationRoute | Send a notification target beginning with two slashes. The parser forwards it as an internal route. The installed Expo Router global-state/router code treats it as an external HTTPS navigation on native. | Accept only single-root app paths or normalized Mavrixfy links. Exercise the handler with local fixtures. |
| N04 medium | src/services/notificationService.ts setupNotificationResponseHandler | Unsubscribe while the initial notification read is pending. The promise can still log and navigate, or consume an ID intended for a new listener. | Guard pending callbacks after teardown. Test remount and deduplication. |

S07 and N04 were both reproduced with injected notification callbacks and fixed. The original six startup compatibility cases and both added regressions passed. Remote notification delivery has not been tested.

## Follow-up diagnoses

| ID and severity | Location and reproduction | Repair and status |
|---|---|---|
| A08 high | Android PlaybackEngine.kt. Advertise a 95 s selected recording and serve a playable 65 s response. Media3 reached its reported EOF successfully. The original queue ended or selected the successor without requesting the rest of the recording. | Fixed the tested Android path. Compare decoder and selected stream duration, preserve the boundary position and reuse the bounded same-item refresh. Final, prepared, unresolved and repeat-one cases are covered. See [timing evidence](VALIDATION_REPORT.md#follow-up-verification). |
| S08 medium | Android PlaybackEngine.kt cacheKeyFor. Keys contained the URL and literal header values. Different headers containing separators could also produce the same key. | New progressive cache keys use a digest over length-prefixed fields in deterministic order. The cache regression covers redaction and ambiguous inputs. Existing disk entries can persist and the private car library has separate storage. |
| R01 high, R05 medium | The reported provider stop remains unattributed. The earlier TV sleep result was a pause. | API 30 phone emulator continued at normal speed through 75 s during forced deep idle and a source replacement. Verify actual phone network and focus behavior and an authorized stream. Keep the TV and physical-device gates open. |
