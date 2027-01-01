# Validation evidence

The [follow-up results](#follow-up-verification) supersede earlier counts and Android artifact details. Previous attempts are preserved for comparison.

## Baseline

| Check | Expected | Actual | Result |
|---|---|---|---|
| npm test | All JS regressions | 944 cases, 942 passed, 2 failed. FestivalHeaderBanner missing Image and HomeAmbientBackdrop unmocked festivalPresets. | Fail |
| npm run typecheck and npm run lint | No diagnostics | Both exited 0. | Pass |
| npm ls --depth=0 --json | Installed root tree | Exit 0. legacy-peer-deps is configured, so this does not establish peer safety. | Pass within scope |
| npx expo install --check and npx --yes expo-doctor | SDK consistency | Compatible, 19/19 enabled checks. appConfigFieldsNotSyncedCheck disabled in project. | Pass within scope |
| npm outdated --json, npm audit --json and npm --prefix functions audit --json | Review available updates and advisories | Registry results in dependency report. Root 6 high, 23 moderate. Functions 1 critical, 1 moderate. | Findings |
| Gradle :app:processReleaseMainManifest and :app:dependencyInsight --dependency media3-exoplayer --configuration releaseRuntimeClasspath | One service and resolved player | Manifest generated, dependency 1.11.2, production JS bundled. Combined build failed later on connection. | Outputs inspected |
| :mavrixfy-playback:connectedDebugAndroidTest | Instrumentation run | Initial emulator disappeared before test dispatch. Isolated API 37.0 AVD streamed install failed. Push install worked but Android reported System has crashed. Crash buffer named launcher and surfaceflinger. | Aborted, no test pass |

Windows host, Node 26.15.1 and npm 11.21.3. The baseline did not inject release credentials. No backend deploy, OTA update or prebuild clean was performed. Automated baseline indexed the entire enumerated tree, syntax and module references. No separate formatter command is defined. App execution, provider reliability and release readiness are independent gates.

## Initial verification on 30 December 2026

Tests below cover this working copy, including the pre-existing local edits. Test ledgers follow the command results. Individual test names identify the asserted behavior, and source file/line or Kotlin class identifies the implementation of each check. A static assertion is evidence for source shape only. A mock only exercises the simulated behavior.

| Expected check | Actual result | Remaining boundary |
|---|---|---|
| `node --test --test-concurrency=2 --test-reporter <local-file-URL> scripts/*.regression.test.cjs` | 958 passed in 78 files, including the two new notification cases. No failures, skips or todo. An initial Windows path supplied to the reporter caused a module URL error. Repeated with a file URL and recorded each result. | Same glob as npm test. No live service or rendered phone UI implied. |
| `npm run typecheck` and `npm run lint` | Both returned 0 on final sources. | TypeScript project scope and configured lint rules. No independent formatter task. |
| File, import and route scan using installed TypeScript | Re-indexed all 1878 original paths including 750 tracked. 578 syntax trees, 10839 functions. Zero parse or literal relative/alias resolution errors. No reachable static runtime cycle. 52 navigation calls. | Computed targets, plugin reflection, generated and native edges require additional checks. |
| `git diff --check` | Exit 0. Git warned about conversion of working-copy LF to CRLF. No whitespace errors. | Does not check untracked content. Post-run digests isolate 33 application, test and project files from earlier edits. IDE workspace metadata subsequently changed outside the audit. |
| `npm ls --depth=0 --json` and installed manifest comparison | Root 4.0.0, 88 direct packages matched the lock. | Project uses legacy peer resolution. |
| `npx expo install --check` and `npx --yes expo-doctor` | Dependencies compatible, all 19 enabled checks passed. | Sync check intentionally disabled by existing config. Android and Expo files require explicit comparison. |
| `npm audit --json` and `npm --prefix functions audit --json` | Root 29 → 15 affected packages. Two high and 13 moderate remain. Functions two → zero. | Root audit remains nonzero. See [dependency report](DEPENDENCY_REPORT.md). |
| `npm ci --ignore-scripts --no-audit` in an isolated Functions copy | Installation completed with a Node 26 engine mismatch warning. Loaded both function exports with `npm exec --yes --package=node@22 -- node` under v22.24.0. | No deploy, emulator transactions or live invocation. |
| `npx expo export --platform ios --output-dir <temp>/ios-export --max-workers 1` with production environment | Export completed. 3941 modules in 84438 ms. Checked metadata, all 52 asset paths and a 13604756-byte Hermes bundle. | Export measures build time only. No Swift compile, IPA, linking or background execution test. |
| `gradlew.bat :mavrixfy-playback:assembleDebugAndroidTest :mavrixfy-playback:compileReleaseKotlin -PreactNativeArchitectures=x86 --max-workers=2` from android/ | Final build successful in 12 s. | Debug module instrumentation and release Kotlin compilation are distinct from signed application testing. |
| `adb install --no-streaming -r -t <androidTest.apk>`, then `adb shell am instrument -w -r com.mavrixfy.playback.test/androidx.test.runner.AndroidJUnitRunner` | API 36 Android TV x86. Final 173.187 s. **32 passed, one skipped, zero failures.** Counted status lines individually. | Runner footer included all 33. CarColdStartIntegrationTest.onlineColdServiceLoadsAndPlaysBrowseAndVoiceSelections returned −4, an optional online assumption. No live provider audio was requested. |

### Native test history

1. Initial Gradle connected test exited with “No connected devices”. Disposable API 37.0 and 37.2 images later aborted during task snapshots/graphics handling. Crash traces involved surfaceflinger and system_server. Switching emulator graphics options and a temporary test-host change did not yield a clean run. The temporary host edit was reverted. Those attempts are inconclusive for application compatibility on API 37.
2. An early partial run also caught a real assertion in PlaybackIntegrationTest.delayedSourceUpdatesCannotOverwriteReorderedOrAdvancedTracks. A Play flag survived reset. The new reset test and original test pass after pausing before clearing.
3. First complete API 36 run had two failures among 32 declared cases, one optional skip and 29 passes. The player stalled at 29.9 seconds before an unresolved item. Rejected HTTP range recovery reported no refresh flag. Initial targeted changes still stalled, and one retry did not exercise the intended denial. The revised fixture isolates URLs and requires an actual 403. A trial using Kotlin delegation to LoadControl hit an unimplemented Java default method in both tests. The final implementation subclasses the installed DefaultLoadControl. The targeted pair then passed in 21.828 seconds. The expanded full run also verified renewed audio at the requested position and repeat-one behavior.
4. Generated WAV playback used local files and a loopback server. During a deliberate TV sleep test, `dumpsys media_session` showed zero speed at 20.552 s despite foreground service notification. An explicit media Play resumed. The separate unattended long case completed in 88.734 seconds. It crossed 75 seconds while backgrounded, emitted a single completion near 85 seconds and required no source refresh. Repeated successfully in the final suite. See [memory and transport samples](PERFORMANCE_REPORT.md).
5. `Get-Command swift,xcodebuild` found neither tool on this host. No Apple platform runtime test was counted. Physical Android lock/Doze, phone calls, unplug, Bluetooth, real automotive clients, account and provider integration, authenticated UI journeys, sustained low-memory use, smoothness, energy and production telemetry remain open. No blanket production or audio-quality guarantee is inferred.

## Late regression and build checks

- The notification route and teardown tests failed as expected when first run against the original handler. It forwarded external-looking targets to the app router and processed a stale callback. The corrected handler passed all eight cases in `node --test scripts/startup-native-compat.regression.test.cjs`. The complete JavaScript run, type check, lint, digest scan and whitespace check were then repeated. The 958-case ledger is from that last run.
- Direct XML parsing of the post-change merged release manifest verified one mediaPlayback foreground service, no blocked permissions including location, all six checked network/service/notification permissions, backup disabled and cleartext disabled. Android runtime XML matched the project configuration. The [native report](NATIVE_ANDROID_IOS_REPORT.md) identifies the paths and flags.
- The first local production ARM64 bundle completed in 9 min 11 s with `gradlew.bat :app:verifyReleaseSigning :app:bundleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2`. Local settings came from the ignored signing file in process scope only. A temporary Gradle init script disabled upload and publication tasks. The log confirms uploadCrashlyticsMappingFileRelease was skipped. No signing credentials or secret output appear in these reports.
- Metro generated the first Android asset before the late notification fix, so a second production build was required. The earlier iOS export also predates that fix. The results below distinguish those two earlier outputs from final verification.

## Supplementary checks

| Case | Expected and observed | Result and scope |
|---|---|---|
| Queue drag / src/services/audio/queueDrag.ts | Correct live source and destination indices for 100, 500, 1000 and 10000 items. Reversed stale order rejected each time. | Pass in Node. See [timings](PERFORMANCE_REPORT.md). |
| Queue shuffle / src/lib/arrayUtils.ts | 25 trials per size retained all occurrences exactly once and placed the selected object first. | Pass for 100 shuffle trials, no rendering or media session. |
| Command serialization / src/services/audio/NativePlaybackPlayer.ts | The same JSON round-trip preserved track count at each size. | Pass for fixture DTOs. No native bridge benchmark. |
| Observer lifecycle / src/services/audio/playbackProgressStore.ts | 10000 changed updates, duplicate updates ignored, zero excess calls after unsubscription and reset. | Pass for store only. |
| src/lib/musicData.ts quality ranking | Six combinations selected 96, 160, 320, 256, 128 and 256 kbps as expected. | Pass for synthetic catalog descriptors. Last three carry the fallback flag. See [audio](AUDIO_ENGINE_REPORT.md). |
| Final iOS production export | Same command, separate output directory. Exit 0. 3941 modules in 115735 ms. Verified 52 of 52 referenced assets and a new 13604995-byte Hermes bundle. | Pass for production JavaScript and assets only. |

## Previous signed Android artifact

The second ARM64 release completed in 3 min 33 s with 1387 actionable tasks, 40 executed. The same signing checks and local-only task filter applied. Production Metro bundled 4033 modules in 25833 ms. Re-reading the source inventory after the build found no changed source digests since the final test run.

| Verification | Observed result |
|---|---|
| Output | `android/app/build/outputs/bundle/release/app-release.aab`, 48688847 bytes. Only arm64-v8a was built. The pre-existing December 4 APK was not used as evidence. |
| SHA-256 | `8FC0543811F16A4AC73A0F56616989C017E88CB55923EC60E6CA70165006F85C` |
| `jarsigner -verify` | Exit 0, signature verified. JDK warnings report a self-signed signer, no trusted PKIX chain and no timestamp. Verification does not establish Play enrollment or signer approval. |
| Final bundle freshness | The packaged base/assets/index.android.bundle, 11267584 bytes, matched the generated release asset by SHA-256. That asset was written after the notification edit. |
| Archive inspection | One base manifest entry. No .jks, .keystore, keystore.properties, .p8 or matching environment file was found. The sole .pem was the public expo-root.pem, identical to node_modules/expo-updates/android/src/main/certificates/expo-root.pem. The certificate and Hermes bundle had no PEM private-key marker. This is a limited packaging check. |
| Boundaries | Signing and packaging were local. Crashlytics mapping upload was skipped. No Play install, actual store signing verification, remaining ABI build or release UI trial was performed. |

## Follow-up verification

### Android source and lock behavior

On 30 December 2026 the pre-fix playback engine failed three targeted cases. It treated the 65 s response as complete or requested the next song. The five targeted recovery and control cases then passed in 20.555 s. The full API 30 x86_64 AndroidJUnitRunner run took 291.894 s. There were 39 status 0 passes and one status −4 assumption skip for the opt-in online car test. The ledger below is for that phone emulator. The TV results above belong to the original run.

The separate locked test started from zero with a generated 65 s WAV, a selected duration of 95 s and a loopback HTTP server. The activity was moved to CREATED. The disposable phone's swipe keyguard was enabled, the display switched off and deep idle enabled and forced with adb. For the following media session samples the service remained foreground, keyguard was showing, screen was OFF, deep state was IDLE and speed was 1.0.

| Position in seconds | Buffered through in seconds |
|---:|---:|
| 9.872 | 59.400 |
| 59.666 | 65.000 |
| 65.019 | 72.619 |
| 67.983 | 95.000 |
| 77.010 | 95.000 |
| 91.986 | 95.000 |

The module requested one refresh at 65 s. The test supplied a new local URL. Playback reached one final completion for the same item at 95 s without an error in 96.364 s total test time. A continuous 85 s control also passed with the screen off. Battery and idle overrides were reset and the disposable AVD and temporary system image removed. The independently signed MediaBrowser client confirmed distinct UID and service visibility, then received connection failure.

The JavaScript background case calls the real listener and command hook using mocked native transport and a deferred provider. Two events produce one rejection of the stale source, one resolution and update, a seek to 65 s, Play or Pause according to intent and one settlement. Neither run demonstrates a live provider response while the OS suspends JavaScript. The tests do not cover WAN restrictions, physical audio output or a PIN-protected handset.

### Checks and artifacts

- All 960 Node cases in 79 files passed. TypeScript, lint, Expo dependency alignment, 19 enabled Doctor checks, direct dependency listing and whitespace checks passed. The existing app config synchronization check is disabled.
- npm audit changed from 15 affected root packages to 11 moderate, zero high and zero critical. Root exit remains nonzero. Functions audit passed with zero findings. The selector override was tested in an isolated lock copy. A subsequent patch updated only minimatch and its helper in lint tooling.
- The local signed ARM64 bundle built successfully in 4 min 21 s including the Android player and selector fixes. Metro bundled 4,033 modules. The archive `android/app/build/outputs/bundle/release/app-release.aab` is 48,690,103 bytes. SHA-256 is `1BF3514400ACAEE3C718B276DA8D0CC567097FBCAB5DB085DE9492CD5E0EDFBF`. Its 11,267,584-byte JS asset matched the generated bundle. The only restricted-extension candidate was the identical public Expo root certificate. The merged manifest showed one mediaPlayback service, no location permission, cleartext and backup disabled, version 4.0.0 code 40001. Mapping upload was disabled.
- jarsigner verification exited zero with self-signed, PKIX trust and timestamp warnings. The verified archive precedes the lint-only patch. A redundant rebuild after the patch was interrupted before completion. Its output hash still matched the verified archive. No release publication or store validation took place.
- The final iOS production export on 31 December bundled 3,941 modules. All 52 referenced assets were present and the JS bundle was 13,604,995 bytes. No Swift build ran on Windows.

## Connected Vivo 1901 on 31 December 2026

- The 95 s recovery case passed on a physical Android 11 arm64 handset in 101.126 s. The secure keyguard was visible, the display was off and the media service remained foreground at the 65 s cut. The player paused briefly at 65.009 s, resumed from that point, buffered to 95 s and crossed 80 s while locked. The fixture supplied the replacement URL. The app completed once at 95 s. The display was on for the final sampled stretch.
- The continuous 85 s control also passed. An attempted deep-idle test stopped at INACTIVE on this handset. The temporary forced-idle and simulated charging changes were cleared. The real phone evidence covers lock and background playback. The earlier emulator evidence covers forced deep idle.
- The initial complete handset suite recorded 38 passes, one opt-in online skip and one backward-seek failure. The failure repeated in isolation. The loopback server recorded a 403 while the session later continued using buffered audio. The revised fixture seeks from 180 s back to 90 s and requires a new range outside the tested cached startup and late ranges. It passed in isolation in 21.451 s and again in a six-case recovery and queue rerun, with all six passing. The fix changes the fixture only. The 39 applicable cases passed across the initial run and targeted rerun.
- The app installed on the Vivo was version 3.7.0, code 37002. Its signing certificate differed from the local 4.0.0 bundle. The separate module APK exercised real device decoding and media sessions. It preserved the installed app and its data.
- A temporary Firebase demo project ran Auth and Firestore locally. Five assertions covered owner profile access, cross-account and anonymous denials, prevention of owner role changes and denial of client offline-license writes. The run did not cover Storage rules, lease issuance or production configuration.
- After the Babel glob update, all 960 JavaScript tests, TypeScript, lint, Expo alignment, all 19 enabled Doctor checks and whitespace checks passed. The production exports included all 54 Android assets and 52 iOS assets. The 4,033-module Android bundle was 13,689,738 bytes and the 3,941-module iOS bundle was 13,604,995 bytes. The prior signed Android bundle was built before the Babel change. Only Windows and an Android handset were available for this run.

## Full-app Vivo verification

The signed Android 4.0.0 release APK, version code 40001 and ABI arm64-v8a, passed APK signature verification. SHA-256 is `07887A47C774257D0A0C06AD0F06134072DB6563071C6030874AFB08BD84348E`. A separate release-mode QA package used an isolated app ID, a loopback fixture and an on-screen test control. The signed production APK excludes those test hooks. Both APK signatures verified. The existing 3.7.0 package install metadata remained unchanged.

The full QA app reported one refresh at the end of the 65 s local HTTP source and requested the 95 s replacement. The locked foreground session reported 80.016 s at speed 1.0 and 95.017 s stopped, with one completion and no playback error. The JavaScript-to-native source handoff ran inside the full app.

After reinstalling the QA APK in place, the user selected a track and started a separate live playback session. The locked foreground session advanced through 65.553, 77.560 and 122.419 s at speed 1.0. The buffered endpoint advanced to 152.206 s. This covered one user-started track, one handset and one network. The native media session did not independently establish the upstream CDN, and observation stopped before track completion. The reported cutoff did not reproduce during this window.

The latest local rerun passed all 960 JavaScript tests, TypeScript, ESLint and whitespace checks.

## Android case ledger

All paths below are under `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/`. The case name identifies its executable expectations. Results use AndroidJUnitRunner status codes, 0 for all assertions satisfied and −4 for an unmet assumption. These are direct instrumentation results for the playback module in an emulator, without the full React UI.

| Source | Test case | Actual |
|---|---|---|
| CarColdStartIntegrationTest.kt | freshInstallHasBrowseContentWithoutAnExistingQueueOrLikes | Pass |
| CarColdStartIntegrationTest.kt | onlineColdServiceLoadsAndPlaysBrowseAndVoiceSelections | Skipped |
| CarColdStartIntegrationTest.kt | coldServiceBrowsesAndPlaysTheSavedLibraryWithoutLaunchingThePhoneApp | Pass |
| CarMediaRepositoryTest.kt | anExpiredSignedStreamNeverFallsBackToAnUnrelatedRecording | Pass |
| CarMediaRepositoryTest.kt | anAccountChangeCannotReuseThePreviousOwnersResolvedSource | Pass |
| CarMediaRepositoryTest.kt | aColdSelectionRestoresTheWholePreparedQueueAndSelectedIndex | Pass |
| CarMediaRepositoryTest.kt | restoredResumePositionRejectsNegativeAndCompletedSavedPositions | Pass |
| CarMediaRepositoryTest.kt | searchesEncodeTheQueryAndExposeOnlyPlayableDecodedMetadata | Pass |
| CarMediaRepositoryTest.kt | aNewRepositoryRestoresTheLibraryAndResolvedHeadersWithoutReact | Pass |
| CarMediaRepositoryTest.kt | anExactRecordingMatchRetainsTheOriginalLibraryIdentity | Pass |
| CarMediaRepositoryTest.kt | coldBrowseRespectsSavedStreamingQualityAndDataSaver | Pass |
| PlaybackBridgeBindingTest.kt | delayedOldBridgeTeardownKeepsTheNewEmitterAndServicePlayer | Pass |
| PlaybackIntegrationTest.kt | originalSoundBypassesEffectsAndDiagnosticsFollowTheActiveFile | Pass |
| PlaybackIntegrationTest.kt | delayedSourceUpdatesCannotOverwriteReorderedOrAdvancedTracks | Pass |
| PlaybackIntegrationTest.kt | pauseSeekAndQueueReorderPreserveNativeIntentAndPosition | Pass |
| PlaybackIntegrationTest.kt | namedPlatformMediaKeysPauseResumeAndSelectNextWithoutCrashing | Pass |
| PlaybackIntegrationTest.kt | nativeQueuePlaysTwoCompleteFilesWithoutReactRenderer | Pass |
| PlaybackIntegrationTest.kt | legacyBrowseSelectionWaitsForSharedControllerAndDoesNotClearItsQueue | Pass |
| PlaybackIntegrationTest.kt | transientAudioFocusResumesUnlessTheUserPausedDuringInterruption | Pass |
| PlaybackSourceRefreshTest.kt | sameUrlCurrentHeaderRefreshUsesNewHttpFactoryAndPreservesPausePosition | Pass |
| PlaybackSourceRefreshTest.kt | pendingSourceTokenFollowsReorderAndLateCompletionCannotCancelNewToken | Pass |
| PlaybackSourceRefreshTest.kt | queueReconciliationInstallsUpdatedUpcomingHeadersWithoutRestartingCurrent | Pass |
| PlaybackSourceRefreshTest.kt | catalogLengthAloneDoesNotTurnRealCompletionIntoARefresh | Pass |
| PlaybackSourceRefreshTest.kt | resettingPlayingQueueCannotAutoplayTheNextSession | Pass |
| PlaybackSourceRefreshTest.kt | backgroundShortResponseRefreshesAt65AndFinishesAt95 | Pass |
| PlaybackSourceRefreshTest.kt | autoQualityNetworkPolicyAndHttpTrackChanges | Pass |
| PlaybackSourceRefreshTest.kt | backgroundHttpAudioCrossesSeventyFiveSecondsAndEndsOnce | Pass |
| PlaybackSourceRefreshTest.kt | repeatOneDoesNotRequestAnUnresolvedSuccessor | Pass |
| PlaybackSourceRefreshTest.kt | shuffledCurrentHeaderRefreshDoesNotPublishAnotherSongOrQueueEnd | Pass |
| PlaybackSourceRefreshTest.kt | automaticAdvanceWaitsForUnresolvedSourceThenUsesResolvedAudio | Pass |
| PlaybackSourceRefreshTest.kt | queueMutationsAndResetPublishTheSameOrderToTheColdCarLibrary | Pass |
| PlaybackSourceRefreshTest.kt | shortRemoteTimelineCannotAdvanceToAPreparedSuccessor | Pass |
| PlaybackSourceRefreshTest.kt | backwardSeekThenHttpFailureRequestsTheNewPosition | Pass |
| PlaybackSourceRefreshTest.kt | rebuildingPreservedUnresolvedQueueRestartsItsSourceRequest | Pass |
| PlaybackSourceRefreshTest.kt | shortRemoteTimelineCannotAdvanceToAPendingSuccessor | Pass |
| PlaybackSourceRefreshTest.kt | cacheIdentityHidesSignedValuesAndSeparatesAmbiguousHeaders | Pass |
| PlaybackSourceRefreshTest.kt | shortRemoteTimelineAtQueueEndRequestsTheRemainingAudio | Pass |
| PlaybackSourceRefreshTest.kt | remoteStopThenPlayPreparesAndEndedQueueCanReplay | Pass |
| PlaybackSourceRefreshTest.kt | shortRemoteTimelineDoesNotLoopBackToZeroOnRepeatOne | Pass |
| PlaybackSourceRefreshTest.kt | upcomingHeaderUpdateRebuildsThePreparedSourceWithoutRestartingCurrent | Pass |

## JavaScript case ledger

Each row identifies the exact executable test and expected behavior. Pass means Node returned test:pass and the assertions completed, with no skip or todo. Milliseconds are test runner time. Fixtures, simulated hooks, static text assertions and historical renderer fixtures are included. These do not constitute a real decoder, live network or rendered device pass. Names are test identifiers.

| Evidence | Expected behavior | Actual | ms |
|---|---|---|---:|
| `scripts/admob-ads.regression.test.cjs:95` | AdMob production and dev Android unit IDs and AndroidManifest App ID match | Pass | 21.8 |
| `scripts/admob-ads.regression.test.cjs:119` | adDiagnostics classifies no-fill vs config error and logs analytics event | Pass | 8.0 |
| `scripts/admob-ads.regression.test.cjs:150` | UMP consent gates initialization on official canRequestAds and sets NPA from GDPR choices | Pass | 36.6 |
| `scripts/admob-ads.regression.test.cjs:211` | App Open enforces 4-hour expiry, destroys failed ads without retry timers, and logs errors | Pass | 21.3 |
| `scripts/admob-ads.regression.test.cjs:275` | Interstitial coalesces in-flight preload, checks loaded state, and destroys after close | Pass | 17.9 |
| `scripts/admob-ads.regression.test.cjs:320` | AdMobBanner enforces 60s cross-screen spacing and never remounts/loops on failure | Pass | 18.5 |
| `scripts/ambient-video.regression.test.cjs:41` | native visual leaves the audio player in charge of system media controls | Pass | 71.1 |
| `scripts/ambient-video.regression.test.cjs:50` | first decoded frame reveals once and screen inactivity pauses the decoder | Pass | 24.9 |
| `scripts/ambient-video.regression.test.cjs:55` | progress renders do not restart video, and auto chooses low quality on low-end devices | Pass | 15.6 |
| `scripts/ambient-video.regression.test.cjs:61` | reopening the player reuses a successful official-video miss without another catalog lookup | Pass | 37.0 |
| `scripts/ambient-video.regression.test.cjs:78` | player recommendations deduplicate YouTube songs and retain cache across open-close | Pass | 9.2 |
| `scripts/ambient-video.regression.test.cjs:107` | resolution selection respects every manual bandwidth ceiling | Pass | 5.0 |
| `scripts/ambient-video.regression.test.cjs:114` | official background video selection rejects audio uploads, fan uploads, wrong artists and mismatched songs | Pass | 6.9 |
| `scripts/ambient-video.regression.test.cjs:142` | unmount stops only the JS frame reveal animation | Pass | 14.0 |
| `scripts/ambient-video.regression.test.cjs:148` | native cover restores the original 260px top and bottom crop | Pass | 12.4 |
| `scripts/ambient-video.regression.test.cjs:153` | background uses only the current YouTube audio ID, ignoring alternate visual IDs and other providers | Pass | 5.6 |
| `scripts/ambient-video.regression.test.cjs:165` | the visible backdrop runs independently of song play/pause | Pass | 23.1 |
| `scripts/ambient-video.regression.test.cjs:198` | player artist profile uses one dismissible navigation action | Pass | 5.2 |
| `scripts/ambient-video.regression.test.cjs:222` | artist details are immediately cached across player reopen and keyed to the selected artist | Pass | 6.5 |
| `scripts/ambient-video.regression.test.cjs:260` | collapse retains the decoded backdrop until the player actually returns to the dock | Pass | 5.6 |
| `scripts/ambient-video.regression.test.cjs:287` | non-YouTube songs enable background video fetch and pipe-credited official titles match | Pass | 8.1 |
| `scripts/ambient-video.regression.test.cjs:322` | ambient video re-syncs to progressbar on readyToPlay and on progressbar seek jumps | Pass | 10.5 |
| `scripts/ambient-video.regression.test.cjs:399` | dark ambient gradient uses smooth opaque single-hue stops without top black breaks | Pass | 11.3 |
| `scripts/analytics-key-events.regression.test.cjs:26` | analytics attaches source_screen and user_type to download_complete, playlist_create, and search | Pass | 20.4 |
| `scripts/analytics-key-events.regression.test.cjs:67` | _layout sets user_type (guest/registered/admin) and native ad_impression/ad_click are not manually logged | Pass | 1.9 |
| `scripts/android-auto.regression.test.cjs:7` | prebuild retires the old car browser and leaves playback ownership to the native module | Pass | 2.5 |
| `scripts/android-auto.regression.test.cjs:39` | car controls publish app state and ignore actions for an old track | Pass | 67.1 |
| `scripts/android-auto.regression.test.cjs:149` | car cold-start configuration uses the production API when a developer has a private override | Pass | 104.1 |
| `scripts/app-showcase.regression.test.cjs:8` | the retired High Quality banner cannot open from cache or a live config update | Pass | 74.7 |
| `scripts/app-showcase.regression.test.cjs:109` | app showcase prompt opens route and appears on 160 kbps quality with 3s delay | Pass | 12.7 |
| `scripts/app-showcase.regression.test.cjs:120` | app showcase prompt never shows if quality is already high (320 kbps) | Pass | 10.9 |
| `scripts/app-showcase.regression.test.cjs:127` | app showcase prompt respects cooldown, limits, and background state in production | Pass | 20.0 |
| `scripts/app-showcase.regression.test.cjs:144` | dev mode allows testing when quality is 160 kbps | Pass | 6.1 |
| `scripts/app-showcase.regression.test.cjs:151` | showcase prompt appears when quality is 160 kbps even if highQualityUnlocked was true previously | Pass | 7.0 |
| `scripts/appearance.regression.test.cjs:6` | appearance defaults to light and only System follows the device | Pass | 0.6 |
| `scripts/appearance.regression.test.cjs:19` | Dark and System in a dark environment use the original shared palette | Pass | 0.1 |
| `scripts/audio-app-flow.regression.test.cjs:127` | native pending source resolves its selected occurrence and settles the exact token once | Pass | 136.7 |
| `scripts/audio-app-flow.regression.test.cjs:139` | pending source validation rejects Pause, Stop, account changes, new selection, reorder and unmount | Pass | 428.8 |
| `scripts/audio-app-flow.regression.test.cjs:161` | failed source resolver settles its token without auto-next or automatic retry | Pass | 54.9 |
| `scripts/audio-app-flow.regression.test.cjs:173` | foreground snapshot recovers a missed pending source event | Pass | 54.9 |
| `scripts/audio-app-flow.regression.test.cjs:181` | Expo decoder failure stops without a fresh-source loop or queue advance | Pass | 37.1 |
| `scripts/audio-app-flow.regression.test.cjs:192` | Expo verification failure never resets authentication or retries the decoder | Pass | 33.4 |
| `scripts/audio-app-flow.regression.test.cjs:203` | shared Next starts the selected audio even when output is temporarily paused | Pass | 36.6 |
| `scripts/audio-app-flow.regression.test.cjs:214` | native remote selection cancels a pending JS stream request before reconciling the selected track | Pass | 50.8 |
| `scripts/audio-app-flow.regression.test.cjs:225` | rapid Pause cancels an earlier resume while native initialization is pending | Pass | 32.5 |
| `scripts/audio-app-flow.regression.test.cjs:234` | a second toggle pauses while a resume is waiting for native state | Pass | 31.1 |
| `scripts/audio-app-flow.regression.test.cjs:244` | an earlier resume cannot reload or play after a new selection | Pass | 34.6 |
| `scripts/audio-app-flow.regression.test.cjs:255` | shuffle Play restores canonical playlist order before asynchronous playback completes | Pass | 37.4 |
| `scripts/audio-app-flow.regression.test.cjs:269` | repeat changes publish the value used by player UI | Pass | 31.9 |
| `scripts/audio-app-flow.regression.test.cjs:274` | removal from an unsynchronized native queue cannot remove its sole playing item | Pass | 38.6 |
| `scripts/audio-app-flow.regression.test.cjs:281` | startup cannot replace a Play selection while persistence is loading | Pass | 40.2 |
| `scripts/audio-app-flow.regression.test.cjs:292` | startup cannot restore a previous account after an account change | Pass | 50.3 |
| `scripts/audio-app-flow.regression.test.cjs:300` | persisted startup aligns the queue index with the stored current song | Pass | 36.5 |
| `scripts/audio-app-flow.regression.test.cjs:308` | native duplicate-track advancement updates the playing occurrence | Pass | 49.8 |
| `scripts/audio-app-flow.regression.test.cjs:315` | native track reconciliation preserves pause intent and does not restart the selected source | Pass | 51.8 |
| `scripts/audio-app-flow.regression.test.cjs:331` | native track advancement keeps active playback without loading it a second time | Pass | 43.9 |
| `scripts/audio-app-flow.regression.test.cjs:343` | iOS retains unresolved playlist entries so lock-screen Next represents the complete queue | Pass | 35.9 |
| `scripts/audio-app-flow.regression.test.cjs:355` | rapid unresolved lock-screen Next advances from the latest requested song | Pass | 49.3 |
| `scripts/audio-app-flow.regression.test.cjs:374` | unresolved lock-screen Previous selects the previous song after the restart threshold | Pass | 63.8 |
| `scripts/audio-app-flow.regression.test.cjs:384` | outgoing playing events cannot confirm a different pending song | Pass | 44.8 |
| `scripts/audio-app-flow.regression.test.cjs:395` | a delayed queue-end event from an outgoing track cannot skip the current song | Pass | 48.6 |
| `scripts/audio-app-flow.regression.test.cjs:404` | unresolved repeat-all wraps through the shared resolver | Pass | 45.2 |
| `scripts/audio-app-flow.regression.test.cjs:415` | a late queue-ended event cannot start another song after pause | Pass | 51.1 |
| `scripts/audio-app-flow.regression.test.cjs:424` | an unresolved native successor resolves through the shared controller without ending the sleep timer | Pass | 52.3 |
| `scripts/audio-app-flow.regression.test.cjs:440` | an unresolved successor cannot resume after user pause or compete with an active selection | Pass | 143.0 |
| `scripts/audio-app-flow.regression.test.cjs:453` | native progress keeps the effective seek position written by the progress hook | Pass | 49.1 |
| `scripts/audio-app-flow.regression.test.cjs:459` | native progress recovers a missed automatic track-change without mixing timelines | Pass | 47.8 |
| `scripts/audio-app-flow.regression.test.cjs:471` | outgoing progress cannot revert a newer native selection | Pass | 46.7 |
| `scripts/audio-app-flow.regression.test.cjs:478` | a delayed progress snapshot cannot revert a newer native track event | Pass | 50.4 |
| `scripts/audio-app-flow.regression.test.cjs:490` | an explicit unknown native track ID cannot borrow another song's artwork by index | Pass | 51.9 |
| `scripts/audio-app-flow.regression.test.cjs:497` | a single-item native queue keeps the requested duplicate occurrence | Pass | 47.1 |
| `scripts/audio-app-flow.regression.test.cjs:503` | confirmed pending selection is reconciled instead of losing its only active event | Pass | 50.2 |
| `scripts/audio-app-flow.regression.test.cjs:511` | progress from the outgoing source cannot complete a pending Play or pollute catalog duration | Pass | 49.5 |
| `scripts/audio-app-flow.regression.test.cjs:522` | native transport notifications reconcile intent without echoing Play Pause or Stop | Pass | 51.0 |
| `scripts/audio-app-flow.regression.test.cjs:532` | buffered progress follows the accepted source and ignores outgoing or invalid data | Pass | 46.4 |
| `scripts/audio-app-flow.regression.test.cjs:572` | a confirmed native buffer stall retries once at the existing position and then stops buffering | Pass | 50.8 |
| `scripts/audio-app-flow.regression.test.cjs:589` | stall recovery follows a backward seek even when the previous progress event is ahead | Pass | 58.0 |
| `scripts/audio-app-flow.regression.test.cjs:597` | a delayed buffer check cannot resume playback after Pause or a new selection | Pass | 147.8 |
| `scripts/audio-app-flow.regression.test.cjs:609` | native progress applies the new duration before clamping its position | Pass | 47.2 |
| `scripts/audio-app-flow.regression.test.cjs:624` | foreground reads cannot overwrite a selection made while the reads are pending | Pass | 50.6 |
| `scripts/audio-app-flow.regression.test.cjs:635` | foreground reconciliation consumes one native snapshot for track index duration and position | Pass | 56.2 |
| `scripts/audio-app-flow.regression.test.cjs:652` | end-of-queue sleep timer clears resume intent | Pass | 46.8 |
| `scripts/audio-app-flow.regression.test.cjs:660` | end-of-queue timer resolves a normal EOF's remaining logical song | Pass | 50.9 |
| `scripts/audio-app-flow.regression.test.cjs:674` | end-of-queue timer prevents unresolved repeat-all from wrapping at the logical tail | Pass | 49.4 |
| `scripts/audio-app-flow.regression.test.cjs:686` | end-of-queue pauses native output before releasing the repeat boundary | Pass | 44.5 |
| `scripts/audio-app-flow.regression.test.cjs:702` | a failed native pause retains the sleep boundary instead of restoring repeat | Pass | 50.7 |
| `scripts/audio-app-flow.regression.test.cjs:714` | end-of-queue timer suppresses proactive autoplay on Play and native advancement | Pass | 47.6 |
| `scripts/audio-app-flow.regression.test.cjs:724` | autoplay callers pass a live timer policy to a pending provider request | Pass | 44.7 |
| `scripts/audio-app-flow.regression.test.cjs:738` | arming end-of-queue during recommendation retrieval preserves the queue and permits retry after cancellation | Pass | 15.8 |
| `scripts/audio-app-flow.regression.test.cjs:785` | a selected duplicate song plays its requested queue occurrence | Pass | 30.8 |
| `scripts/audio-app-flow.regression.test.cjs:792` | shuffle preserves the active duplicate occurrence after resolved metadata changes its object | Pass | 34.5 |
| `scripts/audio-app-flow.regression.test.cjs:799` | old-session persistence and cleanup cannot write a queue into a different account | Pass | 45.4 |
| `scripts/audio-app-flow.regression.test.cjs:807` | the player view uses the authoritative duplicate queue index | Pass | 2.6 |
| `scripts/audio-app-flow.regression.test.cjs:815` | cached local files are revalidated while cached remote streams remain reusable | Pass | 8.6 |
| `scripts/audio-app-flow.regression.test.cjs:843` | a native error clears loading and publishes error plus paused intent | Pass | 50.0 |
| `scripts/audio-app-flow.regression.test.cjs:852` | an unavailable stream publishes a recoverable failure and clears optimistic playback | Pass | 42.8 |
| `scripts/audio-app-flow.regression.test.cjs:861` | a synchronized native queue cannot reuse an outgoing local URL after resolution changes it | Pass | 31.1 |
| `scripts/audio-app-flow.regression.test.cjs:871` | a previous end-of-queue pause cannot clear a newer selection's playback state | Pass | 37.2 |
| `scripts/audio-app-flow.regression.test.cjs:882` | a stale loading flag cannot swallow Play when no selection is pending | Pass | 32.0 |
| `scripts/audio-app-flow.regression.test.cjs:889` | Play toggles the latest intent while reported playback state lags | Pass | 31.4 |
| `scripts/audio-app-flow.regression.test.cjs:901` | Pause during Next loading keeps paused the selected song | Pass | 37.3 |
| `scripts/audio-app-flow.regression.test.cjs:901` | Pause during Next loading followed by Play starts the selected song | Pass | 67.5 |
| `scripts/audio-app-flow.regression.test.cjs:922` | verification failure keeps the selected song and cooldown, without retry or auto-next | Pass | 49.5 |
| `scripts/audio-app-flow.regression.test.cjs:937` | temporary stream failure retries the same song once after a delay and resumes it | Pass | 1246.7 |
| `scripts/audio-app-flow.regression.test.cjs:950` | YouTube extraction retry exhaustion and rate limits do not start another player retry | Pass | 65.8 |
| `scripts/audio-app-flow.regression.test.cjs:966` | temporary stream failure exhausts one retry without advancing the queue | Pass | 1245.6 |
| `scripts/audio-app-flow.regression.test.cjs:975` | Pause during retry delay prevents another resolve or audible restart | Pass | 1258.2 |
| `scripts/audio-app-flow.regression.test.cjs:985` | new selection supersedes delayed retry without replacing the new song | Pass | 1245.8 |
| `scripts/audio-app-flow.regression.test.cjs:995` | JioSaavn startup failure falls back on the same song once without auto-next | Pass | 39.0 |
| `scripts/audio-app-flow.regression.test.cjs:1008` | native JioSaavn terminal error retains position and falls back; paused intent prevents restart | Pass | 115.6 |
| `scripts/audio-app-flow.regression.test.cjs:1021` | late EOF from a different occurrence cannot advance the active queue | Pass | 48.3 |
| `scripts/audio-app-flow.regression.test.cjs:1034` | premature native queue end recovers the interrupted track instead of auto-changing songs | Pass | 52.9 |
| `scripts/audio-app-flow.regression.test.cjs:1050` | refresh source-required recovers mid-song stream errors even if an earlier loading flag was stale | Pass | 52.8 |
| `scripts/audio-app-flow.regression.test.cjs:1077` | background refresh at 65 seconds replaces the active YouTube source once and honors a pending pause | Pass | 103.3 |
| `scripts/audio-app-flow.regression.test.cjs:1115` | superseded song selection aborts the previous resolution signal | Pass | 35.8 |
| `scripts/audio-app-flow.regression.test.cjs:1138` | hot in-queue Next skip avoids beginTrackChange pause and loading flicker | Pass | 36.0 |
| `scripts/audio-app-flow.regression.test.cjs:1151` | togglePlay with no current song and an empty queue leaves desiredPlayState false | Pass | 31.8 |
| `scripts/audio-app-flow.regression.test.cjs:1160` | prevSong on an unloaded restored song resets position without a seek failure toast | Pass | 35.5 |
| `scripts/audio-app-flow.regression.test.cjs:1169` | nextSong at end of queue completes paused state even if native pause rejects | Pass | 31.9 |
| `scripts/audio-app-flow.regression.test.cjs:1180` | RemotePlay refreshes expired YouTube streams while skipping redundant reload when active | Pass | 112.9 |
| `scripts/audio-details-history.regression.test.cjs:15` | audio details identify media origin without trusting catalog labels or leaking signed URLs | Pass | 0.6 |
| `scripts/audio-details-history.regression.test.cjs:24` | legacy downloads and unknown bitrate do not claim a quality tier | Pass | 0.1 |
| `scripts/audio-details-history.regression.test.cjs:30` | history searches song and artist terms, and local calendar dates; filters are inclusive | Pass | 59.3 |
| `scripts/audio-engine-audit.regression.test.cjs:6` | Expo pause settles an outstanding start without destroying the paused source | Pass | 78.9 |
| `scripts/audio-engine-audit.regression.test.cjs:22` | Expo control failures reach command callers and readiness reflects native loading | Pass | 23.2 |
| `scripts/audio-engine-audit.regression.test.cjs:39` | a prepared Expo stream cannot reuse credentials from another source request | Pass | 14.1 |
| `scripts/audio-engine-audit.regression.test.cjs:49` | native invalid removals and seeks cannot report success or corrupt the active index | Pass | 54.0 |
| `scripts/audio-engine-audit.regression.test.cjs:59` | rapid native next commands advance past a still-resolving selection | Pass | 39.4 |
| `scripts/audio-engine-audit.regression.test.cjs:77` | moving a resolving native queue item preserves the selected source | Pass | 29.1 |
| `scripts/audio-engine-audit.regression.test.cjs:91` | a stale native Stop completion cannot overwrite a newer Play state | Pass | 32.4 |
| `scripts/audio-engine-audit.regression.test.cjs:102` | an immediate native focus-denial event cancels playback before the source can start | Pass | 25.8 |
| `scripts/audio-engine-audit.regression.test.cjs:122` | native Stop and queue exhaustion hide media controls while Pause retains them | Pass | 22.8 |
| `scripts/audio-engine-audit.regression.test.cjs:143` | native Play after queue exhaustion reloads the retired source from its beginning | Pass | 25.5 |
| `scripts/audio-engine-audit.regression.test.cjs:164` | Pause during native replay resolution wins over the delayed Play command | Pass | 21.4 |
| `scripts/audio-engine-audit.regression.test.cjs:188` | automatic native advance revalidates a managed download instead of opening a revoked queue URL | Pass | 22.8 |
| `scripts/audio-engine-audit.regression.test.cjs:210` | native volume changes use the live audio handle and survive track replacement without reloading the stream | Pass | 22.9 |
| `scripts/audio-engine-audit.regression.test.cjs:228` | Expo volume applies to the active player and survives prepared-data selection | Pass | 10.7 |
| `scripts/audio-progress.regression.test.cjs:35` | Expo startup error is owned by the pending command without competing status recovery | Pass | 72.9 |
| `scripts/audio-progress.regression.test.cjs:47` | Expo transport recovery covers ordinary remote songs and resumes at the last reported position | Pass | 21.6 |
| `scripts/audio-progress.regression.test.cjs:58` | Expo transport recovery does not resume a user-paused song or retry a decoder failure | Pass | 28.2 |
| `scripts/audio-progress.regression.test.cjs:66` | catalog updates cannot replace the decoder duration or reset position | Pass | 12.7 |
| `scripts/audio-progress.regression.test.cjs:73` | Expo completion clears a seek override, finishes progress and advances only once | Pass | 10.9 |
| `scripts/audio-progress.regression.test.cjs:81` | invalid native timestamps cannot corrupt progress | Pass | 12.5 |
| `scripts/audio-progress.regression.test.cjs:87` | a larger decoder timeline is installed before its position is clamped | Pass | 13.7 |
| `scripts/audio-progress.regression.test.cjs:96` | seek override ends as soon as the decoder acknowledges the target | Pass | 11.7 |
| `scripts/audio-progress.regression.test.cjs:105` | YouTube stream timeline survives a decoder duration jump from 3:20 to 6:16 | Pass | 9.3 |
| `scripts/audio-progress.regression.test.cjs:116` | native duration owns displayed progress even when resolver metadata disagrees | Pass | 8.7 |
| `scripts/audio-progress.regression.test.cjs:126` | native startup uses current stream duration only until the decoder publishes its clock | Pass | 9.8 |
| `scripts/audio-progress.regression.test.cjs:136` | fresh Play at zero does not read an old saved position for the same song | Pass | 13.4 |
| `scripts/audio-progress.regression.test.cjs:145` | startup progress restoration cannot overwrite a Play issued during its storage read | Pass | 12.6 |
| `scripts/audio-seek.regression.test.cjs:32` | Expo slider uses current media duration instead of a 6:16 catalog ceiling | Pass | 108.0 |
| `scripts/audio-seek.regression.test.cjs:39` | native slider clamps against engine duration and restores position on failure | Pass | 37.9 |
| `scripts/audio-seek.regression.test.cjs:47` | native seek follows the decoder clock while Expo preview uses its resolved timeline | Pass | 106.2 |
| `scripts/audio-seek.regression.test.cjs:61` | native seek uses current stream metadata before catalog fallback when decoder duration is unknown | Pass | 24.6 |
| `scripts/audio-seek.regression.test.cjs:68` | late native progress cannot seek a newly selected song | Pass | 21.9 |
| `scripts/audio-seek.regression.test.cjs:77` | late seek progress cannot seek a newer playback request for the same song | Pass | 26.0 |
| `scripts/audio-seek.regression.test.cjs:86` | rapid seeks keep the latest target when progress snapshots resolve out of order | Pass | 19.9 |
| `scripts/audio-seek.regression.test.cjs:98` | a rejected older seek cannot clear the latest seek position or show an obsolete error | Pass | 22.3 |
| `scripts/audio-source-quality.regression.test.cjs:51` | playback rejects malformed URLs, unsupported schemes and provider pages disguised as audio | Pass | 92.7 |
| `scripts/audio-source-quality.regression.test.cjs:64` | provider resolution cannot return an unplayable page as a stream | Pass | 38.9 |
| `scripts/audio-source-quality.regression.test.cjs:73` | saved High quality respects entitlement without an explicit quality override | Pass | 17.7 |
| `scripts/audio-source-quality.regression.test.cjs:79` | Lossless chooses a catalog FLAC but respects Data Saver, device support and YouTube fallback quality | Pass | 56.8 |
| `scripts/audio-source-quality.regression.test.cjs:100` | High uses the original source URL and reports its real AAC bitrate without upsampling claims | Pass | 14.8 |
| `scripts/audio-source-quality.regression.test.cjs:111` | Auto uses Medium on cellular and Low with Data Saver while respecting High entitlement | Pass | 36.5 |
| `scripts/audio-source-quality.regression.test.cjs:126` | Auto checks the current network despite a warm settings cache and honors native metering decisions | Pass | 25.1 |
| `scripts/audio-source-quality.regression.test.cjs:146` | offline quality uses stored source bitrate rather than claiming every download is 320kbps | Pass | 12.0 |
| `scripts/audio-source-quality.regression.test.cjs:156` | legacy downloads and direct local files with unknown bitrate show Offline without an invented value | Pass | 45.8 |
| `scripts/audio-source-quality.regression.test.cjs:167` | original catalog and unknown direct streams keep their own provider, with truthful bitrate reporting | Pass | 12.5 |
| `scripts/audio-source-quality.regression.test.cjs:179` | a YouTube source rejection never uses a retained JioSaavn URL or quality ladder | Pass | 11.8 |
| `scripts/audio-source-quality.regression.test.cjs:186` | a stale local queue URL cannot bypass managed download revocation or an unavailable file | Pass | 57.4 |
| `scripts/audio-transition.regression.test.cjs:23` | native queue load cannot replace requested Play with a transient Pause | Pass | 94.9 |
| `scripts/audio-transition.regression.test.cjs:29` | explicit user Pause wins over a late native resume during next-track loading | Pass | 37.3 |
| `scripts/audio-transition.regression.test.cjs:34` | system interruption stops output without clearing Play intent after loading completes | Pass | 31.2 |
| `scripts/audio-transition.regression.test.cjs:42` | manual Pause remains authoritative during a system interruption | Pass | 24.5 |
| `scripts/audio-transition.regression.test.cjs:49` | a late internal source-change pause cannot cancel requested playback | Pass | 24.1 |
| `scripts/audio-transition.regression.test.cjs:55` | native interruption events and shared listeners preserve intent together | Pass | 81.4 |
| `scripts/background-animation.regression.test.cjs:42` | loading skeleton stops its loop in background and resumes once | Pass | 56.2 |
| `scripts/background-animation.regression.test.cjs:51` | the active lyrics renderer pauses its media clock while backgrounded | Pass | 7.7 |
| `scripts/background-animation.regression.test.cjs:62` | overflowing marquee stops while backgrounded and restores on foreground | Pass | 25.7 |
| `scripts/bottom-sheet-shared-value.regression.test.cjs:7` | bottom-sheet layout listeners are released across repeated player mounts | Pass | 54.0 |
| `scripts/bottom-sheet-shared-value.regression.test.cjs:35` | bottom-sheet primitive updates commit without writing shared values during render | Pass | 9.3 |
| `scripts/download-audio.regression.test.cjs:39` | quality fallback reports the actual provider label and ranks numeric bitrates | Pass | 1.1 |
| `scripts/download-audio.regression.test.cjs:49` | a raw audio URL carries no invented 320kbps or 160kbps quality | Pass | 0.2 |
| `scripts/download-audio.regression.test.cjs:58` | catalog quality tiers pick different renditions and never derive FLAC from a quality label | Pass | 0.5 |
| `scripts/download-audio.regression.test.cjs:75` | offline recovery finds orphan WebM audio even without its recorded path | Pass | 14.0 |
| `scripts/download-audio.regression.test.cjs:86` | download quality preserves unrelated and signed stream URLs exactly | Pass | 0.6 |
| `scripts/download-audio.regression.test.cjs:96` | download quality still supports provider bitrate paths without changing query bytes | Pass | 0.2 |
| `scripts/download-audio.regression.test.cjs:127` | older finished songs get measured on disk once and contribute to the library size | Pass | 18.6 |
| `scripts/download-audio.regression.test.cjs:143` | revoked, expired, deleted and incomplete download records cannot fall through to an existing file | Pass | 104.1 |
| `scripts/download-audio.regression.test.cjs:151` | completed downloads respect grace expiry and retain orphan-file restoration | Pass | 35.6 |
| `scripts/download-audio.regression.test.cjs:161` | a delayed local-file validation cannot return a previous account download | Pass | 13.6 |
| `scripts/download-audio.regression.test.cjs:224` | downloads reuse an already resolved rendition for the same recording and quality | Pass | 24.7 |
| `scripts/download-audio.regression.test.cjs:235` | a licensed track uses its faster offline mirror before attempting the original provider | Pass | 22.1 |
| `scripts/download-audio.regression.test.cjs:252` | mirror selection measures a bounded audio sample and rejects HTML responses | Pass | 73.6 |
| `scripts/download-audio.regression.test.cjs:276` | extensionless FLAC is promoted with parsed stream info only after the file header passes | Pass | 38.5 |
| `scripts/download-audio.regression.test.cjs:304` | streaming FLAC reads only its header even when an origin ignores the byte range | Pass | 2.8 |
| `scripts/download-audio.regression.test.cjs:331` | verification stops this download after one attempt: SIGN_IN_REQUIRED: Upstream verification required. Try again later. | Pass | 17.8 |
| `scripts/download-audio.regression.test.cjs:331` | verification stops this download after one attempt: LOGIN_REQUIRED: Sign in to confirm you’re not a bot | Pass | 17.0 |
| `scripts/download-audio.regression.test.cjs:331` | verification stops this download after one attempt: Sign in to confirm you are not a bot | Pass | 22.6 |
| `scripts/download-audio.regression.test.cjs:348` | manual retry can recover a verification failure without leaving the queue occupied | Pass | 15.7 |
| `scripts/download-audio.regression.test.cjs:367` | pausing during resolution survives a late verification rejection without failure or retry | Pass | 22.1 |
| `scripts/download-audio.regression.test.cjs:378` | pausing during source resolution survives a late source rejection without retrying | Pass | 16.4 |
| `scripts/download-audio.regression.test.cjs:391` | pause records user intent before native cancellation can fail | Pass | 16.8 |
| `scripts/download-audio.regression.test.cjs:391` | cancel records user intent before native cancellation can fail | Pass | 15.6 |
| `scripts/download-audio.regression.test.cjs:404` | transfer failure retries three times, releases slots and stops after the fourth failure | Pass | 15.6 |
| `scripts/download-audio.regression.test.cjs:422` | cancelling one transfer frees exactly one slot and keeps queued transfers bounded | Pass | 17.7 |
| `scripts/download-audio.regression.test.cjs:435` | catalog refresh timeout remains active while the response body is still downloading | Pass | 17.4 |
| `scripts/download-audio.regression.test.cjs:454` | catalog download refreshes once for a rejected URL and persists the measured file size | Pass | 14.6 |
| `scripts/download-audio.regression.test.cjs:475` | progress measures actual throughput without persisting every native callback | Pass | 14.1 |
| `scripts/download-audio.regression.test.cjs:492` | paused audio resumes with the native token and verifies the final length against Content-Range | Pass | 19.1 |
| `scripts/download-audio.regression.test.cjs:506` | pause during file promotion cannot become completed | Pass | 15.3 |
| `scripts/download-audio.regression.test.cjs:506` | cancel during file promotion cannot become completed | Pass | 13.7 |
| `scripts/equalizer.regression.test.cjs:8` | LastWave curves use 15 ISO bands and ±8dB validated migration | Pass | 1.1 |
| `scripts/equalizer.regression.test.cjs:17` | ios: disabled/flat EQ bypasses filters, enabled EQ retains safe headroom and system ducking | Pass | 102.0 |
| `scripts/equalizer.regression.test.cjs:17` | android: disabled/flat EQ bypasses filters, enabled EQ retains safe headroom and system ducking | Pass | 46.2 |
| `scripts/equalizer.regression.test.cjs:51` | combined-response headroom is finite and bands above sample rate limit are skipped | Pass | 7.1 |
| `scripts/equalizer.regression.test.cjs:57` | android: preset commits atomically, stale restore cannot overwrite preview, Expo Go only persists | Pass | 5.0 |
| `scripts/equalizer.regression.test.cjs:68` | iOS preserves EQ preferences without pretending AVPlayer processes them | Pass | 4.7 |
| `scripts/equalizer.regression.test.cjs:78` | Original sound preference survives EQ save and native restore without deleting preset gains | Pass | 4.5 |
| `scripts/equalizer.regression.test.cjs:97` | android: a late startup restore cannot undo an explicit Original sound choice | Pass | 4.1 |
| `scripts/equalizer.regression.test.cjs:97` | ios: a late startup restore cannot undo an explicit Original sound choice | Pass | 4.6 |
| `scripts/expo-audio-resume.regression.test.cjs:6` | Expo mid-song buffering has a bounded timeout without reporting natural completion | Pass | 79.4 |
| `scripts/expo-audio-resume.regression.test.cjs:18` | Expo Pause or native buffer refill cancels the stall timeout | Pass | 25.0 |
| `scripts/expo-audio-resume.regression.test.cjs:30` | Expo early EOF reports interruption without finishing or advancing the song | Pass | 17.1 |
| `scripts/expo-audio-resume.regression.test.cjs:42` | Expo releases an unready source when its loading deadline expires | Pass | 19.9 |
| `scripts/expo-audio-resume.regression.test.cjs:52` | Expo does not treat a play request as confirmed playback | Pass | 17.0 |
| `scripts/expo-audio-resume.regression.test.cjs:61` | Expo resume retains YouTube headers and seeks before any playback | Pass | 14.3 |
| `scripts/expo-audio-resume.regression.test.cjs:72` | Pause while Expo resume waits for loading wins over the delayed play | Pass | 15.0 |
| `scripts/expo-audio-resume.regression.test.cjs:83` | a fresh Expo start waits for readiness before attempting playback | Pass | 14.1 |
| `scripts/expo-audio-resume.regression.test.cjs:91` | late ready status cannot seek or start an outgoing Expo source | Pass | 16.9 |
| `scripts/expo-audio-resume.regression.test.cjs:103` | Expo next-track prefetch creates no player and destroy clears its data | Pass | 16.5 |
| `scripts/expo-audio-resume.regression.test.cjs:110` | Expo completion reaches progress listeners even when the last status is paused | Pass | 13.9 |
| `scripts/expo-audio-resume.regression.test.cjs:120` | Expo seek clamps to media duration and immediately forwards native status | Pass | 17.8 |
| `scripts/expo-audio-resume.regression.test.cjs:135` | Expo status and seek share resolved YouTube duration despite an inflated decoder estimate | Pass | 15.0 |
| `scripts/expo-audio-resume.regression.test.cjs:148` | Expo accepts the same stream metadata and seek bounds for a catalog provider | Pass | 15.8 |
| `scripts/expo-audio-resume.regression.test.cjs:160` | Expo removes old native player before a replacement can play and ignores its late end | Pass | 16.6 |
| `scripts/expo-audio-resume.regression.test.cjs:174` | Expo approximate duration cannot mark a still-playing tail as ended | Pass | 12.0 |
| `scripts/expo-audio-resume.regression.test.cjs:187` | Expo native ended state advances once even without didJustFinish | Pass | 13.3 |
| `scripts/expo-audio-resume.regression.test.cjs:194` | Expo indefinite EOF timestamp uses last observed position and does not falsely interrupt | Pass | 11.3 |
| `scripts/expo-audio-resume.regression.test.cjs:201` | Expo decoder duration estimates cannot veto actual native completion without a resolved timeline | Pass | 16.2 |
| `scripts/expo-audio-resume.regression.test.cjs:208` | Expo next starts from prepared bytes without a second preload decoder | Pass | 15.4 |
| `scripts/expo-audio-resume.regression.test.cjs:219` | Expo media metadata uses resolved stream seconds instead of catalog or decoder duration | Pass | 8.6 |
| `scripts/expo-audio-startup.regression.test.cjs:5` | Expo status events without a timestamp do not reset elapsed playback | Pass | 74.4 |
| `scripts/expo-audio-startup.regression.test.cjs:19` | Expo audio keeps a buffering source alive for the native startup window | Pass | 23.9 |
| `scripts/expo-audio-startup.regression.test.cjs:34` | Expo load failures identify the source without signed URLs or credentials and do not retry | Pass | 32.5 |
| `scripts/expo-playlist-flow.regression.test.cjs:10` | Expo youtube: two entire songs play through the shared queue without a halfway pause | Pass | 156.0 |
| `scripts/expo-playlist-flow.regression.test.cjs:10` | Expo jiosaavn: two entire songs play through the shared queue without a halfway pause | Pass | 54.6 |
| `scripts/expo-playlist-flow.regression.test.cjs:59` | Expo youtube: real adapter completion goes through shared next command and starts the following playlist song | Pass | 47.2 |
| `scripts/expo-playlist-flow.regression.test.cjs:59` | Expo jiosaavn: real adapter completion goes through shared next command and starts the following playlist song | Pass | 47.5 |
| `scripts/expo-playlist-flow.regression.test.cjs:76` | Expo repeat-one creates a fresh playback owner for the same song | Pass | 40.2 |
| `scripts/expo-playlist-flow.regression.test.cjs:83` | Expo explicit pause prevents a late completion from advancing the queue | Pass | 43.1 |
| `scripts/expo-playlist-flow.regression.test.cjs:88` | Expo final playlist item stops normally; repeat-all returns to the first item | Pass | 40.0 |
| `scripts/expo-playlist-flow.regression.test.cjs:97` | Expo stopped-at-tail event without a native EOF advances the actual shared playlist flow | Pass | 42.8 |
| `scripts/expo-playlist-flow.regression.test.cjs:104` | Expo tail position alone, buffering and user pause cannot advance a playlist | Pass | 45.9 |
| `scripts/expo-playlist-flow.regression.test.cjs:112` | Expo inflated iPhone decoder timeline advances once at the resolved stream end | Pass | 36.8 |
| `scripts/expo-playlist-flow.regression.test.cjs:128` | Expo inflated timeline cannot complete while buffering or explicitly paused | Pass | 34.8 |
| `scripts/expo-playlist-flow.regression.test.cjs:137` | Expo catalog duration alone cannot trigger inflated-timeline completion | Pass | 37.7 |
| `scripts/festival-theme.regression.test.cjs:54` | winter_newyear, winter, and new_year presets resolve distinct dark and light palettes | Pass | 0.7 |
| `scripts/festival-theme.regression.test.cjs:75` | festival countdown badge and date window enforce expiry cleanly | Pass | 43.7 |
| `scripts/festival-theme.regression.test.cjs:107` | resolveFestivalThemeConfig merges preset defaults, expires past endAt, and notifies shared snapshot store | Pass | 24.3 |
| `scripts/festival-theme.regression.test.cjs:143` | FestivalHeaderBanner renders bundled WebP when no remote URL is set, overrides with remote URL, and navigates on press | Pass | 67.3 |
| `scripts/festival-theme.regression.test.cjs:232` | FestivalDecorationOverlay disables particles for none and pauses animation under reduced motion | Pass | 15.3 |
| `scripts/festival-theme.regression.test.cjs:268` | resolveLocalSeasonalTheme turns on Winter & New Year 2027 without Firestore, reverts when null, and auto-expires | Pass | 9.5 |
| `scripts/firebase-auth.regression.test.cjs:62` | partial OTA manifests retain the bundled Firebase configuration | Pass | 19.1 |
| `scripts/firebase-auth.regression.test.cjs:78` | an empty cache does not create or overwrite a remote profile | Pass | 19.9 |
| `scripts/firebase-auth.regression.test.cjs:93` | existing profile edits and immutable auth fields survive login synchronization | Pass | 9.1 |
| `scripts/firebase-auth.regression.test.cjs:100` | Apple first-sign-in details fill missing names without replacing stored names | Pass | 7.9 |
| `scripts/firebase-auth.regression.test.cjs:108` | logout/account switch ignores late snapshots and cancels writes waiting on a transaction read | Pass | 7.9 |
| `scripts/firebase-auth.regression.test.cjs:117` | a failed profile synchronization can retry on the next server connection | Pass | 6.8 |
| `scripts/firebase-auth.regression.test.cjs:217` | login completes authentication while Firestore is stalled | Pass | 31.2 |
| `scripts/firebase-auth.regression.test.cjs:217` | register completes authentication while Firestore is stalled | Pass | 21.9 |
| `scripts/firebase-auth.regression.test.cjs:217` | signInWithGoogleCredential completes authentication while Firestore is stalled | Pass | 20.6 |
| `scripts/firebase-auth.regression.test.cjs:217` | signInWithGoogle completes authentication while Firestore is stalled | Pass | 24.4 |
| `scripts/firebase-auth.regression.test.cjs:217` | signInWithAppleCredential completes authentication while Firestore is stalled | Pass | 17.5 |
| `scripts/firebase-auth.regression.test.cjs:217` | signInWithApple completes authentication while Firestore is stalled | Pass | 14.9 |
| `scripts/firebase-auth.regression.test.cjs:231` | failed Firebase credentials still reject login and never subscribe to private profiles | Pass | 16.7 |
| `scripts/firebase-auth.regression.test.cjs:237` | sign-in transition keeps app tree mounted and never deadlocks if download suspension stalls | Pass | 13.7 |
| `scripts/home-announcement.regression.test.cjs:94` | promotion appears after a delay, closes after eight seconds, and does not repeat on tab changes | Pass | 53.5 |
| `scripts/home-announcement.regression.test.cjs:105` | persisted cooldown prevents another presentation after restart and allows a later session | Pass | 19.4 |
| `scripts/home-announcement.regression.test.cjs:115` | delayed presentation waits for Home at the top, foreground activity, and the expanded player to close | Pass | 12.0 |
| `scripts/home-announcement.regression.test.cjs:127` | auto-close counts foreground viewing time and pauses behind the showcase and other tabs | Pass | 6.3 |
| `scripts/home-announcement.regression.test.cjs:137` | manual close and the remote disable switch cannot replay a presentation in the same session | Pass | 11.6 |
| `scripts/home-announcement.regression.test.cjs:146` | async storage completing after blur cannot present on an inactive screen | Pass | 6.4 |
| `scripts/home-announcement.regression.test.cjs:155` | screen-reader users retain the link until they close the message | Pass | 7.5 |
| `scripts/home-announcement.regression.test.cjs:161` | configured duration is honored and unmount cancels pending presentation | Pass | 11.8 |
| `scripts/home-artists.regression.test.cjs:41` | Home artist cards open the selected profile with the matching image and channel identity | Pass | 52.6 |
| `scripts/home-artists.regression.test.cjs:58` | empty artist discovery does not leave a blank shelf on Home | Pass | 15.8 |
| `scripts/home-cache.regression.test.cjs:18` | home cache preserves bounded catalog rows and rejects expired, future or malformed snapshots | Pass | 0.8 |
| `scripts/home-cache.regression.test.cjs:30` | home cache keys do not share one account's recommendations with another | Pass | 0.2 |
| `scripts/home-feed.regression.test.cjs:59` | the Home Worker caches one validated ranking per input and enforces a separate budget | Pass | 88.9 |
| `scripts/home-feed.regression.test.cjs:133` | offline Home hydrates cached rows and finishes loading without a catalog request | Pass | 64.1 |
| `scripts/home-feed.regression.test.cjs:143` | offline empty Home settles and cached artists count as content | Pass | 35.0 |
| `scripts/home-feed.regression.test.cjs:152` | overlapping explicit refreshes wait for the current load then share one forced load | Pass | 11.3 |
| `scripts/home-feed.regression.test.cjs:166` | reconnecting while disk hydration is pending starts an online load after hydration | Pass | 12.1 |
| `scripts/home-feed.regression.test.cjs:175` | unmount during hydration stops subsequent network work | Pass | 9.8 |
| `scripts/home-feed.regression.test.cjs:182` | a failed hydration releases loading and allows a later refresh | Pass | 10.5 |
| `scripts/home-feed.regression.test.cjs:192` | returning Home updates recent metadata even when item IDs are unchanged | Pass | 10.1 |
| `scripts/home-feed.regression.test.cjs:200` | a late cached festival theme cannot replace a newer live update | Pass | 5.2 |
| `scripts/home-feed.regression.test.cjs:213` | festival image errors and dimensions belong to their source URL | Pass | 15.2 |
| `scripts/home-feed.regression.test.cjs:240` | leaving festival mode resumes a cancelled ambient extraction for the current artwork | Pass | 22.7 |
| `scripts/home-feed.regression.test.cjs:287` | showcase keeps remote controls and frequency limits without a dynamic require fallback | Pass | 20.9 |
| `scripts/home-feed.regression.test.cjs:299` | showcase ignores storage failures and malformed history without an unhandled rejection | Pass | 8.6 |
| `scripts/home-feed.regression.test.cjs:306` | showcase cannot present after account changes, backgrounding, or unmount while reading history | Pass | 16.7 |
| `scripts/home-feed.regression.test.cjs:316` | showcase rechecks account generation after persisting frequency history | Pass | 4.2 |
| `scripts/home-header-scroll.regression.test.cjs:105` | hideTopBar pins the category rail directly under SharedTabHeader and collapses only the notice | Pass | 1.7 |
| `scripts/home-header-scroll.regression.test.cjs:121` | notice scrolls away, MAVRIXFY top row collapses, and pill menus dock safely below the status bar | Pass | 0.6 |
| `scripts/home-header-scroll.regression.test.cjs:137` | branding collapses after notice, Ask AI sits first in the menu rail, and the active pill uses green fill | Pass | 16.3 |
| `scripts/home-header-scroll.regression.test.cjs:177` | disabled notices reserve no space; measured notices and varying device insets collapse completely | Pass | 0.3 |
| `scripts/home-header-scroll.regression.test.cjs:186` | timed entrance and dismissal reclaim header space at every intermediate animation height | Pass | 0.2 |
| `scripts/home-header-scroll.regression.test.cjs:197` | bottom navigation uses native vector icons for active and inactive tabs | Pass | 13.2 |
| `scripts/home-header-scroll.regression.test.cjs:341` | Home closes both the banner clip and feed spacer fully without painting a black status-bar block | Pass | 30.5 |
| `scripts/home-header-scroll.regression.test.cjs:359` | measured compact and wrapped messages resize Home without subtracting or duplicating safe-area space | Pass | 65.1 |
| `scripts/home-header-scroll.regression.test.cjs:376` | Home list connects tab scroll-to-top and category changes to the same live list | Pass | 18.4 |
| `scripts/home-header-scroll.regression.test.cjs:394` | pull-to-refresh loads feeds concurrently and coalesces repeated pulls | Pass | 19.4 |
| `scripts/home-header-scroll.regression.test.cjs:421` | a catalog refresh failure does not block artist refresh or leave the spinner running | Pass | 14.8 |
| `scripts/home-header-scroll.regression.test.cjs:429` | web refresh skips disabled native queries and offline pull does no work | Pass | 16.2 |
| `scripts/home-header-scroll.regression.test.cjs:438` | Android keeps the native pull gesture and puts the system spinner outside the feed | Pass | 13.3 |
| `scripts/home-header-scroll.regression.test.cjs:445` | Home renders artist profiles and preserves saved cards when fresh discovery returns empty | Pass | 14.4 |
| `scripts/home-header-scroll.regression.test.cjs:455` | offline Home uses disk-cached profiles instead of hiding them behind the offline screen | Pass | 18.1 |
| `scripts/home-header-scroll.regression.test.cjs:467` | Home category selection updates the single vertical feed | Pass | 19.3 |
| `scripts/home-layout.regression.test.cjs:23` | All home leads with Quick Picks and renders chart playlists with ad slots | Pass | 1.3 |
| `scripts/home-layout.regression.test.cjs:30` | YouTube-only home cannot substitute JioSaavn content for an empty YouTube feed | Pass | 0.1 |
| `scripts/home-layout.regression.test.cjs:35` | official playlist publisher requires trusted channel identity, never a title or display name | Pass | 0.1 |
| `scripts/home-layout.regression.test.cjs:45` | home display copy removes provider names while retaining usable neutral labels | Pass | 0.3 |
| `scripts/home-layout.regression.test.cjs:53` | new releases combine release shelves or fall back to trending song shelves | Pass | 0.2 |
| `scripts/home-layout.regression.test.cjs:61` | menu filters real content types without adding substitute provider rows | Pass | 0.2 |
| `scripts/home-layout.regression.test.cjs:79` | playlist suggestions sit on Home All without repeating playlist IDs | Pass | 0.1 |
| `scripts/home-layout.regression.test.cjs:90` | Trending skips personal for-you shelf and surfaces chart rows | Pass | 0.1 |
| `scripts/home-layout.regression.test.cjs:97` | catalog section cleanup preserves active All, Recent and New Releases content and loading states | Pass | 14.7 |
| `scripts/home-layout.regression.test.cjs:113` | featured artist profiles remain on native Home when legacy catalog shelves are disabled | Pass | 7.2 |
| `scripts/home-layout.regression.test.cjs:131` | partial Spotify shelves never duplicate a row or its FlatList key | Pass | 0.2 |
| `scripts/home-startup.regression.test.cjs:42` | home feed waits for seeds, disk hydration, and online status | Pass | 107.9 |
| `scripts/home-startup.regression.test.cjs:51` | returning focus reads recent history without asking QueryClient to reload shelves | Pass | 8.6 |
| `scripts/home-startup.regression.test.cjs:60` | history changes keep one query identity and explicit refresh uses the latest seeds | Pass | 17.7 |
| `scripts/home-startup.regression.test.cjs:71` | history changes retain visible rows only within the same account, country, and generation | Pass | 10.6 |
| `scripts/launch-splash.regression.test.cjs:28` | native splash waits for registration and coalesces ready/error handoffs | Pass | 41.2 |
| `scripts/launch-splash.regression.test.cjs:48` | failed splash retention still attempts hide and hide failure cannot reject startup | Pass | 7.1 |
| `scripts/launch-splash.regression.test.cjs:63` | unacknowledged native splash retention cannot indefinitely cover the login screen | Pass | 7.5 |
| `scripts/launch-splash.regression.test.cjs:228` | reveal starts before app readiness and ready changes never restart it | Pass | 34.7 |
| `scripts/launch-splash.regression.test.cjs:241` | transient zero-sized layouts cannot hide native splash before the overlay is visible | Pass | 19.8 |
| `scripts/launch-splash.regression.test.cjs:249` | all bars share one UI clock and native launch has no orphan first stroke | Pass | 51.4 |
| `scripts/launch-splash.regression.test.cjs:272` | fast startup fades on the UI thread without an intermediate JS callback or settle timer | Pass | 18.1 |
| `scripts/launch-splash.regression.test.cjs:290` | slow startup holds the completed logo and fades immediately when the screen becomes ready | Pass | 14.3 |
| `scripts/launch-splash.regression.test.cjs:302` | Reduce Motion skips reveal and waits only for screen readiness before its short fade | Pass | 13.4 |
| `scripts/launch-splash.regression.test.cjs:310` | unmount cancels pending handoff and active motion, and ignores a queued RN completion | Pass | 42.1 |
| `scripts/launch-splash.regression.test.cjs:323` | native hide acknowledgement cannot stall the reveal or hold an invisible touch blocker | Pass | 11.4 |
| `scripts/launch-splash.regression.test.cjs:339` | a cancelled fade or lost RN completion recovers once, only after the destination is ready | Pass | 11.7 |
| `scripts/launch-splash.regression.test.cjs:353` | bar geometry is continuous, symmetric center-out, bounded and reaches the same final logo at different frame rates | Pass | 14.0 |
| `scripts/launch-splash.regression.test.cjs:381` | startup survives loaded fonts and auth remounts without launch ads or login sheet overlays | Pass | 48.4 |
| `scripts/launch-splash.regression.test.cjs:381` | startup survives error fonts and auth remounts without launch ads or login sheet overlays | Pass | 34.9 |
| `scripts/launch-splash.regression.test.cjs:381` | startup survives stalled fonts and auth remounts without launch ads or login sheet overlays | Pass | 34.0 |
| `scripts/light-ambient.regression.test.cjs:109` | resolveLightAmbientPalette turns dark and monochrome artwork into chill high-contrast pastels | Pass | 8.5 |
| `scripts/light-ambient.regression.test.cjs:141` | HomeAmbientBackdrop sustains chill pastel glow in light mode even for dark covers | Pass | 89.6 |
| `scripts/light-ambient.regression.test.cjs:230` | PlayerAmbientBackdrop carries chill artwork aura down into lower player controls in light mode | Pass | 22.2 |
| `scripts/light-ambient.regression.test.cjs:290` | PlayerStickyHeader uses chill light artwork tint when forceDarkHeader is false | Pass | 19.3 |
| `scripts/light-ambient.regression.test.cjs:334` | PlaylistHero and BrowseCategoryCard render chill pastel washes without harsh dark-tint muting | Pass | 25.5 |
| `scripts/liked-migration.regression.test.cjs:8` | youtubeUrl hydrates canonical playback while preserving the released JioSaavn audioUrl | Pass | 1.5 |
| `scripts/liked-migration.regression.test.cjs:16` | a newly selected permanent URL overrides a previous YouTube version without changing the old like ID | Pass | 0.1 |
| `scripts/liked-migration.regression.test.cjs:22` | legacy source=mavrixfy YouTube IDs recover, duplicates retain all unlike identities | Pass | 11.1 |
| `scripts/liked-migration.regression.test.cjs:32` | Firestore writer persists canonical provider/IDs, never a signed YouTube URL | Pass | 27.3 |
| `scripts/liked-migration.regression.test.cjs:53` | legacy likes without likedAt remain visible; realtime hydration preserves aliases and cache | Pass | 29.3 |
| `scripts/liked-migration.regression.test.cjs:60` | unlike removes canonical and original documents, while failed writes restore both identities | Pass | 31.0 |
| `scripts/liked-migration.regression.test.cjs:68` | selecting a saved-song match updates its YouTube URL and artwork while keeping every original like identity | Pass | 13.8 |
| `scripts/liked-migration.regression.test.cjs:78` | reselecting the same video refreshes stale saved artwork without changing its identity | Pass | 17.7 |
| `scripts/liked-migration.regression.test.cjs:89` | failed selected-version writes do not change the local liked-song projection | Pass | 16.4 |
| `scripts/liked-migration.regression.test.cjs:96` | ranking puts the best version first and refuses covers, duration mismatch and missing metadata for auto | Pass | 2.1 |
| `scripts/liked-migration.regression.test.cjs:115` | admin backfill adds just youtubeUrl and preserves every legacy field | Pass | 0.6 |
| `scripts/liked-migration.regression.test.cjs:124` | admin backfill never overwrites changed, deleted, unsupported or manually restored records | Pass | 0.3 |
| `scripts/liked-migration.regression.test.cjs:132` | admin rollback removes youtubeUrl and reveals the preserved JioSaavn song | Pass | 0.2 |
| `scripts/liked-migration.regression.test.cjs:138` | LastWave identity deduplicates normalized title/artist while preserving both provider IDs | Pass | 0.1 |
| `scripts/liked-migration.regression.test.cjs:145` | migration tools are absent from user screens and client has no all-user writes | Pass | 0.8 |
| `scripts/liked-migration.regression.test.cjs:153` | LastWave permanent URL identity restores YouTube likes without saved stream URLs | Pass | 0.2 |
| `scripts/liked-migration.regression.test.cjs:160` | JioSaavn mapping eligibility requires a valid legacy playback URL | Pass | 0.1 |
| `scripts/liked-migration.regression.test.cjs:167` | missing legacy duration can match exact title/artist but never a different artist | Pass | 0.1 |
| `scripts/liked-migration.regression.test.cjs:172` | serialized heart mutations settle in tap order | Pass | 17.2 |
| `scripts/liked-migration.regression.test.cjs:179` | complete performer names can be a subset of original composer/lyricist credits | Pass | 0.1 |
| `scripts/liked-migration.regression.test.cjs:185` | backfill normalizes accents and featuring suffixes while retaining version and duration guards | Pass | 2.2 |
| `scripts/low-end-performance.regression.test.cjs:9` | closing a screen cancels the remaining sequential artwork palette preloads | Pass | 93.1 |
| `scripts/low-end-performance.regression.test.cjs:29` | artwork query keeps prior colors through rapid selection and failed extraction | Pass | 75.2 |
| `scripts/low-end-performance.regression.test.cjs:75` | festival animation uses density-sized animated WebP only for unsigned Cloudinary uploads | Pass | 3.0 |
| `scripts/low-end-performance.regression.test.cjs:105` | unchanged playback updates do not wake rows or rebuild queue IDs | Pass | 7.6 |
| `scripts/low-end-performance.regression.test.cjs:128` | transport keeps Pause available during startup and rebuffering | Pass | 6.5 |
| `scripts/low-end-performance.regression.test.cjs:171` | concurrent startup/ad callers initialize the SDK once | Pass | 11.8 |
| `scripts/low-end-performance.regression.test.cjs:178` | ad initialization retries after failure and stays unavailable in Expo Go | Pass | 17.5 |
| `scripts/low-end-performance.regression.test.cjs:188` | artwork warmup waits for idle, uses display-sized disk sources, and can be cancelled | Pass | 4.0 |
| `scripts/low-end-performance.regression.test.cjs:213` | display artwork covers device pixels without oversized list thumbnails | Pass | 0.3 |
| `scripts/low-end-performance.regression.test.cjs:232` | palette analysis preserves the displayed artwork source and signed crop parameters | Pass | 0.2 |
| `scripts/low-end-performance.regression.test.cjs:246` | native palette extraction uses accurate sampling and coalesces requests under a versioned cache key | Pass | 30.3 |
| `scripts/low-end-performance.regression.test.cjs:273` | Expo Go samples real JPEG artwork pixels instead of showing a black placeholder | Pass | 41.7 |
| `scripts/low-end-performance.regression.test.cjs:299` | banner delay prevents a native ad from mounting before initialization and cancels unmounted work | Pass | 12.9 |
| `scripts/low-end-performance.regression.test.cjs:345` | both mini-player bars clamp progress and keep their layout width fixed across playback ticks | Pass | 7.6 |
| `scripts/low-end-performance.regression.test.cjs:370` | Metro excludes native compiler outputs while keeping compiled package JavaScript and app sources | Pass | 5.4 |
| `scripts/low-end-performance.regression.test.cjs:383` | shared image visibility stops native decoding when covered, backgrounded or scrolled away, and resumes on return | Pass | 4.7 |
| `scripts/low-end-performance.regression.test.cjs:424` | shared player visibility snapshots coalesce identical transitions and unsubscribe | Pass | 6.2 |
| `scripts/low-end-performance.regression.test.cjs:435` | song rows animate real selection changes without scheduling no-op animations while mounting | Pass | 12.8 |
| `scripts/low-end-performance.regression.test.cjs:468` | quality selection unlocks when rewarded ad succeeds or is unavailable/failed | Pass | 19.3 |
| `scripts/low-end-performance.regression.test.cjs:491` | iOS palette keeps UIImageColors roles and isolates native release cache | Pass | 30.7 |
| `scripts/lyrics-header.regression.test.cjs:44` | lyrics header swipes move through the existing queue in the correct direction | Pass | 54.8 |
| `scripts/lyrics-header.regression.test.cjs:55` | short drags, vertical dismissals and reversed flicks do not skip a track | Pass | 12.7 |
| `scripts/lyrics-service.regression.test.cjs:43` | TTML prefers a complete romanized layer and keeps its timings | Pass | 96.7 |
| `scripts/lyrics-service.regression.test.cjs:54` | TTML keeps original lyrics when romanized text is absent | Pass | 40.6 |
| `scripts/lyrics-service.regression.test.cjs:62` | preview and fullscreen share one exact-match lookup across different song IDs | Pass | 38.5 |
| `scripts/lyrics-service.regression.test.cjs:87` | wrong-artist search results are rejected and a no-match result is briefly cached | Pass | 31.1 |
| `scripts/lyrics-service.regression.test.cjs:109` | TTML preserves joined syllables, nested timing, voice alignment and skips translations | Pass | 28.2 |
| `scripts/lyrics-service.regression.test.cjs:122` | untimed TTML spans remain line-synced and do not invent word timestamps | Pass | 25.2 |
| `scripts/lyrics-service.regression.test.cjs:128` | enhanced LRC retains word timing and applies the declared offset | Pass | 24.6 |
| `scripts/lyrics-service.regression.test.cjs:137` | lyrics candidates outside the public HTTPS policy never reach fetch | Pass | 143.7 |
| `scripts/lyrics-service.regression.test.cjs:157` | a real word-timed result wins over an available line-synced match | Pass | 28.6 |
| `scripts/lyrics-service.regression.test.cjs:175` | Tere Bin soundtrack collaborators outrank a lead-artist compilation with different timestamps | Pass | 22.5 |
| `scripts/lyrics-service.regression.test.cjs:190` | Romanized phrase timing is not presented as individual word timing | Pass | 20.6 |
| `scripts/lyrics-service.regression.test.cjs:201` | Romanized text remains the default when its source supplies only line timing | Pass | 20.0 |
| `scripts/lyrics-service.regression.test.cjs:207` | Romanized results are selected instead of Urdu, Punjabi, Hindi or mixed-script variants | Pass | 25.0 |
| `scripts/lyrics-service.regression.test.cjs:220` | another-script-only lyrics are not silently displayed or persisted as Romanized | Pass | 19.6 |
| `scripts/lyrics-service.regression.test.cjs:231` | a plain Romanized version is used when synced text has another script | Pass | 18.9 |
| `scripts/lyrics-service.regression.test.cjs:242` | word-timed Romanized TTML retains each supplied word timestamp | Pass | 26.2 |
| `scripts/lyrics-service.regression.test.cjs:257` | a line fallback still allows a core-title word-timing lookup | Pass | 20.3 |
| `scripts/lyrics-service.regression.test.cjs:296` | automatic Romanization restores another-script lyrics while preserving every supplied word timestamp | Pass | 22.7 |
| `scripts/lyrics-service.regression.test.cjs:310` | partial or non-Roman conversion responses never produce incorrectly aligned words | Pass | 63.7 |
| `scripts/lyrics-service.regression.test.cjs:319` | a mismatched additional source is rejected and original line timing survives Romanization | Pass | 47.4 |
| `scripts/lyrics-service.regression.test.cjs:331` | parallel lyric lookups serialize cache writes and persist both songs without read/modify/write races | Pass | 24.2 |
| `scripts/media-playback.regression.test.cjs:6` | android: two complete track timelines advance once and finish without a halfway pause | Pass | 117.1 |
| `scripts/media-playback.regression.test.cjs:6` | ios: two complete track timelines advance once and finish without a halfway pause | Pass | 50.6 |
| `scripts/media-playback.regression.test.cjs:26` | Android transient focus loss resumes only on the matching permitted ended event | Pass | 33.8 |
| `scripts/media-playback.regression.test.cjs:44` | a mid-track buffering timeout reloads the same track at its last position | Pass | 31.1 |
| `scripts/media-playback.regression.test.cjs:56` | Pause cancels stall recovery and a successful buffer refill never reloads the source | Pass | 26.0 |
| `scripts/media-playback.regression.test.cjs:68` | repeated interrupted streams stop after three reconnects rather than loop indefinitely | Pass | 28.3 |
| `scripts/media-playback.regression.test.cjs:81` | a completed next-track preload supplies local audio without altering the original queue URL | Pass | 23.7 |
| `scripts/media-playback.regression.test.cjs:93` | a late failed reconnect cannot stop a newer selected song | Pass | 26.1 |
| `scripts/media-playback.regression.test.cjs:108` | lazy YouTube queue entries use current High quality and ignore stale prefetched metadata | Pass | 22.4 |
| `scripts/media-playback.regression.test.cjs:125` | progress and play-state updates leave the native source renderer untouched | Pass | 24.5 |
| `scripts/media-playback.regression.test.cjs:142` | moving a queue entry keeps the active audio source and playback position intact | Pass | 22.6 |
| `scripts/media-playback.regression.test.cjs:160` | native queue move rejects invalid indices without changing audio or queue | Pass | 26.4 |
| `scripts/media-playback.regression.test.cjs:173` | Play Next insertion keeps queue order and the current track position | Pass | 21.1 |
| `scripts/media-playback.regression.test.cjs:190` | media controls do not mutate the shared Android notification concurrently | Pass | 30.5 |
| `scripts/media-playback.regression.test.cjs:206` | remote handlers own commands and record intent before playback | Pass | 26.5 |
| `scripts/media-playback.regression.test.cjs:223` | outgoing source callbacks cannot alter the next track | Pass | 20.7 |
| `scripts/media-playback.regression.test.cjs:238` | pause during a delayed play wins | Pass | 20.4 |
| `scripts/media-playback.regression.test.cjs:249` | play waits for preload instead of starting a second source load | Pass | 20.2 |
| `scripts/media-playback.regression.test.cjs:271` | a late playing callback stops its own old source and leaves the new song alone | Pass | 18.2 |
| `scripts/media-playback.regression.test.cjs:300` | progress updates reuse metadata instead of reloading artwork | Pass | 23.7 |
| `scripts/media-playback.regression.test.cjs:316` | progress and pause keep the audio renderer snapshot stable | Pass | 18.1 |
| `scripts/media-playback.regression.test.cjs:328` | queue edits preserve the active source and progress | Pass | 17.2 |
| `scripts/media-playback.regression.test.cjs:340` | seek rejects non-finite values and clamps to track duration | Pass | 23.9 |
| `scripts/media-playback.regression.test.cjs:352` | native YouTube timeline rejects inflated decoder duration for progress and seek | Pass | 18.9 |
| `scripts/media-playback.regression.test.cjs:364` | JioSaavn native duration still follows its decoder | Pass | 17.8 |
| `scripts/media-playback.regression.test.cjs:371` | native ios media notification and player share the resolved stream timeline | Pass | 23.3 |
| `scripts/media-playback.regression.test.cjs:371` | native android media notification and player share the resolved stream timeline | Pass | 20.1 |
| `scripts/media-playback.regression.test.cjs:385` | native JioSaavn and YouTube use the same resolved timeline and seek rules | Pass | 18.6 |
| `scripts/media-playback.regression.test.cjs:393` | interruption resumes only if the user has not paused | Pass | 23.1 |
| `scripts/media-playback.regression.test.cjs:406` | disconnecting headphones cancels automatic interruption resume | Pass | 24.3 |
| `scripts/media-playback.regression.test.cjs:419` | ending the queue preserves progress and emits one completion | Pass | 23.9 |
| `scripts/media-playback.regression.test.cjs:434` | native end position confirms real completion even with stale halfway progress | Pass | 21.8 |
| `scripts/media-playback.regression.test.cjs:447` | android: early EOF preserves the song and position instead of advancing the queue | Pass | 18.2 |
| `scripts/media-playback.regression.test.cjs:447` | ios: early EOF preserves the song and position instead of advancing the queue | Pass | 17.0 |
| `scripts/media-playback.regression.test.cjs:463` | native source that never starts emits a bounded recoverable error | Pass | 17.5 |
| `scripts/media-playback.regression.test.cjs:470` | playing or pausing cancels the native start timeout | Pass | 21.9 |
| `scripts/media-playback.regression.test.cjs:480` | setup does not take audio focus before a song is played | Pass | 16.7 |
| `scripts/media-playback.regression.test.cjs:491` | a current source error stops playback intent and exposes error state | Pass | 17.2 |
| `scripts/media-playback.regression.test.cjs:509` | paused song properly resumes when play is called even after handle re-render | Pass | 22.1 |
| `scripts/media-playback.regression.test.cjs:546` | subsequent onLoad calls safely reuse sourceNode without error | Pass | 16.8 |
| `scripts/media-playback.regression.test.cjs:569` | ios: outgoing source stops before resolution and late completion cannot skip the new song | Pass | 17.3 |
| `scripts/media-playback.regression.test.cjs:589` | ios: only real completion advances once; library respawn cannot restart completed audio | Pass | 22.6 |
| `scripts/media-playback.regression.test.cjs:569` | android: outgoing source stops before resolution and late completion cannot skip the new song | Pass | 17.3 |
| `scripts/media-playback.regression.test.cjs:589` | android: only real completion advances once; library respawn cannot restart completed audio | Pass | 18.1 |
| `scripts/media-playback.regression.test.cjs:608` | android: jiosaavn playlist completion loads and starts the next song | Pass | 21.6 |
| `scripts/media-playback.regression.test.cjs:608` | android: youtube playlist completion loads and starts the next song | Pass | 18.3 |
| `scripts/media-playback.regression.test.cjs:608` | ios: jiosaavn playlist completion loads and starts the next song | Pass | 18.8 |
| `scripts/media-playback.regression.test.cjs:608` | ios: youtube playlist completion loads and starts the next song | Pass | 23.0 |
| `scripts/media-playback.regression.test.cjs:625` | android: replacing a hung stream releases the serialized queue and starts the latest track | Pass | 18.8 |
| `scripts/media-playback.regression.test.cjs:625` | ios: replacing a hung stream releases the serialized queue and starts the latest track | Pass | 18.0 |
| `scripts/media-playback.regression.test.cjs:664` | a native stream-resolution timeout releases the queue operation with a retryable error | Pass | 22.3 |
| `scripts/media-playback.regression.test.cjs:673` | reset cancels a pending local-download validation | Pass | 18.2 |
| `scripts/music-assistant.regression.test.cjs:57` | parseGradioSseResponse extracts action, mood, playlistTitle, and queries from Gradio SSE | Pass | 172.9 |
| `scripts/music-assistant.regression.test.cjs:76` | askMavrixfyAi sends Gradio POST + GET and parses response | Pass | 67.9 |
| `scripts/music-assistant.regression.test.cjs:109` | resolveAiSongQueries deduplicates resolved songs across queries | Pass | 64.0 |
| `scripts/music-assistant.regression.test.cjs:121` | parseGradioSseResponse filters placeholder queries and extracts rich curator fields | Pass | 53.6 |
| `scripts/music-assistant.regression.test.cjs:146` | askMavrixfyAi sends structured JSON context when currentSongTitle or history is present | Pass | 46.6 |
| `scripts/music-assistant.regression.test.cjs:177` | parseGradioSseResponse surfaces Gradio event:error title and message | Pass | 59.5 |
| `scripts/music-assistant.regression.test.cjs:186` | askMavrixfyAi calls single-request /api/chat when baseUrl is a Vercel endpoint | Pass | 48.6 |
| `scripts/music-assistant.regression.test.cjs:217` | provider errors reach the screen instead of returning a canned reply | Pass | 46.3 |
| `scripts/music-assistant.regression.test.cjs:223` | release without Expo client environment variables uses the deployed assistant | Pass | 48.1 |
| `scripts/music-assistant.regression.test.cjs:236` | an explicitly empty endpoint stops before searching or sending context | Pass | 43.1 |
| `scripts/music-assistant.regression.test.cjs:245` | a bare song title prefers the exact JioSaavn recording without filtering by listening language | Pass | 45.6 |
| `scripts/music-assistant.regression.test.cjs:269` | bare title can use the exact iTunes recording when direct JioSaavn search fails | Pass | 49.3 |
| `scripts/music-assistant.regression.test.cjs:278` | song facts use exact catalog tracks and never ask the model to fill missing metadata | Pass | 39.8 |
| `scripts/music-assistant.regression.test.cjs:298` | only the supported taste summary and recent redacted chat are sent to the model | Pass | 43.8 |
| `scripts/music-assistant.regression.test.cjs:320` | the assistant sends verified catalog metadata, rejects unknown IDs, and respects the requested count | Pass | 42.0 |
| `scripts/music-assistant.regression.test.cjs:349` | catalog search results cannot substitute an unrelated song for a named track | Pass | 46.6 |
| `scripts/music-assistant.regression.test.cjs:367` | a mix lists one recording when different catalog entries reorder the same artist credits | Pass | 41.0 |
| `scripts/music-assistant.regression.test.cjs:385` | greetings receive the provider reply and Mavrixfy app context without searching for songs | Pass | 39.7 |
| `scripts/music-assistant.regression.test.cjs:399` | Vercel forwards catalog context to the provider and rejects an unstructured reply | Pass | 16.5 |
| `scripts/music-assistant.regression.test.cjs:437` | the Worker blocks limited and oversized requests before invoking Gemini | Pass | 43.9 |
| `scripts/music-assistant.regression.test.cjs:466` | the app displays verified live tracks when the backend selects live search for a freeform prompt | Pass | 47.2 |
| `scripts/music-assistant.regression.test.cjs:488` | Ask AI receives Google Search activity before the Worker finishes the live lookup | Pass | 50.9 |
| `scripts/music-assistant.regression.test.cjs:536` | the client preserves a streamed provider error even when frames span chunks | Pass | 39.6 |
| `scripts/music-assistant.regression.test.cjs:556` | the live backend prefers cited Google Search results and falls back to a fresh chart only when appropriate | Pass | 5.8 |
| `scripts/music-assistant.regression.test.cjs:595` | the Worker lets the model decide whether a follow-up calls for live search | Pass | 1.4 |
| `scripts/music-assistant.regression.test.cjs:636` | a top-ten India request uses the dated official playlist when Google cannot ground its answers | Pass | 43.8 |
| `scripts/music-assistant.regression.test.cjs:685` | debug streams chart extraction and playback matching without exposing credentials or saving traces in plans | Pass | 85.9 |
| `scripts/music-assistant.regression.test.cjs:720` | local browser stream reaches playback without sending the prompt or Gemini credentials | Pass | 43.4 |
| `scripts/music-assistant.regression.test.cjs:748` | only standalone current India rankings bypass the model | Pass | 0.5 |
| `scripts/music-assistant.regression.test.cjs:760` | the Worker verifies identity, enforces both daily allowance limits, and switches to the personal key | Pass | 92.5 |
| `scripts/music-assistant.regression.test.cjs:862` | the app sends credentials in headers and preserves the free limit error | Pass | 58.4 |
| `scripts/music-assistant.regression.test.cjs:892` | bare titles return multiple popular artist versions and follow-ups anchor cleanly without catalog pollution | Pass | 93.7 |
| `scripts/music-assistant.regression.test.cjs:930` | Mav verifies English, Hindi and Hinglish playback commands directly, even if the model hallucinated a different song | Pass | 55.5 |
| `scripts/music-assistant.regression.test.cjs:952` | voice POST sends the verified app guide, uses the saved key, and answers app help from local facts | Pass | 46.7 |
| `scripts/music-assistant.regression.test.cjs:968` | a failed local browser uses a saved key only for a sourced fallback and never trusts unsourced rankings | Pass | 53.8 |
| `scripts/music-assistant.regression.test.cjs:991` | first-use preferences override history, respect opt out and change suggestions by local time | Pass | 5.4 |
| `scripts/music-assistant.regression.test.cjs:1005` | a personal mix uses real catalog rows, avoids excluded artists and remixes, and keeps explicit requests separate | Pass | 66.5 |
| `scripts/music-assistant.regression.test.cjs:1019` | voice and text use the same allowlisted music answers, without arbitrary stored fields | Pass | 55.6 |
| `scripts/native-artwork.regression.test.cjs:22` | Expo Go, unsupported platforms and old clients remain usable without the new native module | Pass | 68.7 |
| `scripts/native-artwork.regression.test.cjs:31` | concurrent native artwork requests share the same work and preserve the requested viewport and blur | Pass | 9.8 |
| `scripts/native-artwork.regression.test.cjs:45` | failed requests clear in-flight state so a later attempt can recover | Pass | 5.9 |
| `scripts/native-artwork.regression.test.cjs:53` | invalid geometry and nonlocal render results cannot become a native artwork surface | Pass | 5.3 |
| `scripts/native-artwork.regression.test.cjs:61` | cached artwork renders from its local file and recovers if the OS evicts that file | Pass | 5.2 |
| `scripts/native-artwork.regression.test.cjs:72` | a missing image-cache API does not stop native artwork rendering | Pass | 5.7 |
| `scripts/native-playback.regression.test.cjs:44` | unresolved Android queue support requires an explicit native capability | Pass | 129.6 |
| `scripts/native-playback.regression.test.cjs:54` | a network quality change replaces the prepared source only after the new one resolves | Pass | 23.4 |
| `scripts/native-playback.regression.test.cjs:74` | native progress exposes real buffering and remains compatible with older binaries | Pass | 16.5 |
| `scripts/native-playback.regression.test.cjs:82` | native queue resolves only the next track, not the remaining queue | Pass | 18.1 |
| `scripts/native-playback.regression.test.cjs:94` | development and production share one native initialization and event subscription | Pass | 14.5 |
| `scripts/native-playback.regression.test.cjs:98` | failed setup releases its subscription before retry | Pass | 17.4 |
| `scripts/native-playback.regression.test.cjs:102` | Expo Go and an outdated native build cannot accidentally instantiate another engine | Pass | 31.6 |
| `scripts/native-playback.regression.test.cjs:107` | native automatic Next only publishes events and never requests a second JS advance | Pass | 13.3 |
| `scripts/native-playback.regression.test.cjs:114` | shared Play, Next and Seek delegate to native ownership and preserve seconds | Pass | 14.4 |
| `scripts/native-playback.regression.test.cjs:120` | end-of-queue boundary suppresses native repeats and restores the latest user choice without Play | Pass | 12.3 |
| `scripts/native-playback.regression.test.cjs:139` | repeat updates serialize arm and cancel around an in-flight native command | Pass | 14.8 |
| `scripts/native-playback.regression.test.cjs:155` | invalid queue selections cannot mutate native state | Pass | 11.7 |
| `scripts/native-playback.regression.test.cjs:162` | native bridge payload omits undefined optional song fields at every depth | Pass | 14.0 |
| `scripts/native-playback.regression.test.cjs:173` | resolved next source updates the native queue without allocating a preload player | Pass | 13.6 |
| `scripts/native-playback.regression.test.cjs:182` | an outdated upcoming quality cannot install a stream after the effective preference changes | Pass | 13.1 |
| `scripts/native-playback.regression.test.cjs:193` | active source reload is conditional and leaves queue ownership with native | Pass | 12.0 |
| `scripts/native-playback.regression.test.cjs:206` | upcoming source warming preserves downloaded audio even during a quality refresh | Pass | 17.5 |
| `scripts/native-playback.regression.test.cjs:216` | a stream resolved before download preparation cannot replace the newly installed local source | Pass | 12.5 |
| `scripts/native-playback.regression.test.cjs:227` | source preference refresh updates only the upcoming song and reaches native preloading | Pass | 13.2 |
| `scripts/native-playback.regression.test.cjs:247` | Android car browsing acknowledges the native request without a second playback command | Pass | 12.3 |
| `scripts/native-runtime.regression.test.cjs:5` | source-request Android builds use the new runtime and match the checked-in native update resource | Pass | 1.1 |
| `scripts/network-state.regression.test.cjs:37` | TanStack gets the latest connectivity only, including recovery, until cleanup | Pass | 49.6 |
| `scripts/network-state.regression.test.cjs:49` | a newer offline notification cannot be overwritten by the startup network check | Pass | 11.8 |
| `scripts/network-state.regression.test.cjs:58` | network rechecks use the newest result even when an older request fails later | Pass | 8.7 |
| `scripts/network-state.regression.test.cjs:69` | unmounting removes the listener and ignores pending network checks | Pass | 12.2 |
| `scripts/next-track-preload.regression.test.cjs:37` | next-track audio is consumed only after its complete download and matching headers | Pass | 61.2 |
| `scripts/next-track-preload.regression.test.cjs:48` | replacing a queue preload cancels and removes the old partial file | Pass | 15.7 |
| `scripts/next-track-preload.regression.test.cjs:58` | preloads keep their declared media container instead of a generic audio extension | Pass | 34.2 |
| `scripts/next-track-preload.regression.test.cjs:67` | unknown container responses and files truncated after prefetch are not consumed | Pass | 9.1 |
| `scripts/next-track-preload.regression.test.cjs:78` | preload is bounded by file size and time; partial HTTP responses are rejected | Pass | 46.8 |
| `scripts/next-track-preload.regression.test.cjs:90` | preloading the next file retains the active file until playback releases its lease | Pass | 6.7 |
| `scripts/next-track-preload.regression.test.cjs:100` | preload skips local files and HLS playlists and deduplicates identical work | Pass | 8.8 |
| `scripts/next-track-preload.regression.test.cjs:108` | OS cache eviction falls back to streaming, and a stale selection cannot consume a preload | Pass | 8.2 |
| `scripts/offline-license.regression.test.cjs:31` | offline license permission-denied rejects the original denial without issuing a local license | Pass | 53.0 |
| `scripts/offline-license.regression.test.cjs:31` | offline license resource-exhausted rejects the original denial without issuing a local license | Pass | 13.3 |
| `scripts/offline-license.regression.test.cjs:31` | offline license unauthenticated rejects the original denial without issuing a local license | Pass | 8.5 |
| `scripts/offline-license.regression.test.cjs:31` | offline license invalid-argument rejects the original denial without issuing a local license | Pass | 12.5 |
| `scripts/offline-license.regression.test.cjs:31` | offline license failed-precondition rejects the original denial without issuing a local license | Pass | 8.5 |
| `scripts/offline-license.regression.test.cjs:31` | offline license unavailable rejects the original denial without issuing a local license | Pass | 7.5 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/permission-denied rejects the original denial without issuing a local license | Pass | 6.6 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/resource-exhausted rejects the original denial without issuing a local license | Pass | 7.8 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/unauthenticated rejects the original denial without issuing a local license | Pass | 6.4 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/invalid-argument rejects the original denial without issuing a local license | Pass | 7.4 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/failed-precondition rejects the original denial without issuing a local license | Pass | 5.8 |
| `scripts/offline-license.regression.test.cjs:31` | offline license functions/unavailable rejects the original denial without issuing a local license | Pass | 5.5 |
| `scripts/offline-license.regression.test.cjs:40` | server grants must match the requested song and device and be active, current and within quality | Pass | 42.9 |
| `scripts/offline-license.regression.test.cjs:50` | unavailable offline-license server retains the existing local grace policy | Pass | 4.7 |
| `scripts/offline-license.regression.test.cjs:61` | bulk refresh bounds concurrency and refuses late writes after a switch | Pass | 15.2 |
| `scripts/offline-license.regression.test.cjs:89` | the license returns only approved HTTPS mirrors for the allowed quality after rights checks | Pass | 2.5 |
| `scripts/performance.regression.test.cjs:24` | decorative consumers share one lifecycle listener and release it on unmount | Pass | 41.5 |
| `scripts/performance.regression.test.cjs:48` | shared player sheet closes once and retains its presentation through background and StandBy | Pass | 65.4 |
| `scripts/performance.regression.test.cjs:251` | opening keeps content geometry stable and header mode resists scroll jitter | Pass | 26.9 |
| `scripts/performance.regression.test.cjs:309` | inline lyrics start in a visible loading state without a mount fade | Pass | 11.4 |
| `scripts/performance.regression.test.cjs:337` | slider starts at the current position and playback updates never override a live drag | Pass | 17.2 |
| `scripts/performance.regression.test.cjs:391` | playing equalizer bars stop their repeat loops when the app backgrounds | Pass | 9.3 |
| `scripts/performance.regression.test.cjs:414` | player header opens StandBy from the button immediately left of song options | Pass | 20.3 |
| `scripts/performance.regression.test.cjs:440` | background progress keeps audio state current without notifying UI subscribers | Pass | 4.3 |
| `scripts/performance.regression.test.cjs:457` | a 10,000-song queue retains all rows with bounded native virtualization settings and exact scroll offsets | Pass | 28.3 |
| `scripts/performance.regression.test.cjs:500` | small-screen controls meet 48 dp and fit 320 dp portrait layouts | Pass | 6.6 |
| `scripts/performance.regression.test.cjs:517` | paused, stopped, ended, and reset playback suspend native audio processing | Pass | 47.0 |
| `scripts/performance.regression.test.cjs:530` | late native suspension cannot silence a newer Play request | Pass | 29.0 |
| `scripts/performance.regression.test.cjs:544` | late native resume after Pause is suspended again | Pass | 25.3 |
| `scripts/player-carousel.regression.test.cjs:41` | programmatic artwork alignment cannot select another song | Pass | 49.1 |
| `scripts/player-carousel.regression.test.cjs:47` | a user swipe selects once and subsequent programmatic momentum is ignored | Pass | 10.3 |
| `scripts/player-carousel.regression.test.cjs:54` | rapid intentional swipes are not dropped while artwork advances | Pass | 8.2 |
| `scripts/player-carousel.regression.test.cjs:61` | a native lock-screen selection cancels an outgoing artwork gesture | Pass | 7.2 |
| `scripts/player-navigation.regression.test.cjs:21` | player opening delegates to navigation without speculative visibility or animation locks | Pass | 46.5 |
| `scripts/player-navigation.regression.test.cjs:42` | player deep link renders the same native route directly without a redirect cycle | Pass | 5.2 |
| `scripts/player-navigation.regression.test.cjs:50` | back navigation follows the native stack even while a player is visible | Pass | 5.4 |
| `scripts/player-navigation.regression.test.cjs:62` | native queue reuses queue content and returns to the player without redirecting into a root overlay | Pass | 9.2 |
| `scripts/player-navigation.regression.test.cjs:82` | covered navigation retains the selected tab through repeated player and queue open/close | Pass | 5.8 |
| `scripts/player-navigation.regression.test.cjs:102` | secondary screens own their dock so a modal naturally covers it | Pass | 20.3 |
| `scripts/player-navigation.regression.test.cjs:137` | main nav screen swipe helpers follow nav tab order and respect inner horizontal boundaries | Pass | 14.3 |
| `scripts/player-opening.regression.test.cjs:23` | opening uses the existing 55px mini row and 44px artwork without changing visibility before route focus | Pass | 15.6 |
| `scripts/player-opening.regression.test.cjs:42` | deep links, invalid measurements, unrelated tracks and stale bounds fall back safely | Pass | 11.8 |
| `scripts/player-opening.regression.test.cjs:172` | zoom uses fixed layout, exact dock coordinates and one image source throughout the flight | Pass | 27.6 |
| `scripts/player-opening.regression.test.cjs:212` | flight waits for measured bounds and hands off in place when the carousel paints | Pass | 16.7 |
| `scripts/player-opening.regression.test.cjs:241` | artwork handoff lets the carousel paint and keeps the overlay if closing starts between frames | Pass | 27.7 |
| `scripts/player-opening.regression.test.cjs:257` | a late-decoded image still zooms after the sheet lands and stays clear of the controls | Pass | 14.1 |
| `scripts/player-opening.regression.test.cjs:277` | an unavailable cover releases the live artwork and never starts a belated zoom | Pass | 16.1 |
| `scripts/player-opening.regression.test.cjs:289` | reverse zoom restores the real dock and only flies visible artwork | Pass | 36.4 |
| `scripts/player-opening.regression.test.cjs:312` | closing during an image handoff keeps the visible cover through the reverse zoom | Pass | 12.6 |
| `scripts/player-opening.regression.test.cjs:326` | a late dock measurement and image decode still enable a measured reverse zoom | Pass | 9.6 |
| `scripts/player-opening.regression.test.cjs:351` | rapid open, reverse, and reopen share a clean dock across repeated cycles | Pass | 39.5 |
| `scripts/player-opening.regression.test.cjs:372` | an interrupted open cannot complete after closing and watchdogs release the dock | Pass | 8.8 |
| `scripts/player-opening.regression.test.cjs:392` | a missed callback after the dock is reached finishes without replaying the transition | Pass | 8.4 |
| `scripts/player-opening.regression.test.cjs:405` | reduced motion and deep links skip artwork preparation and preserve the slide path | Pass | 23.1 |
| `scripts/player-opening.regression.test.cjs:423` | artwork coordinates use the visible scrolled card, independent of queue index and sheet translation | Pass | 6.4 |
| `scripts/player-opening.regression.test.cjs:478` | measurement requests coalesce and reject stale results from the UI runtime | Pass | 5.2 |
| `scripts/player-opening.regression.test.cjs:496` | delayed browser measurements cannot overwrite a more recent layout or survive unmount | Pass | 4.8 |
| `scripts/player-opening.regression.test.cjs:510` | a mounting or off-center card is retried until its real bounds are available | Pass | 4.3 |
| `scripts/player-opening.regression.test.cjs:528` | measurement retry is bounded and stops when superseded or unmounted | Pass | 4.7 |
| `scripts/player-opening.regression.test.cjs:539` | artwork measurement attaches outside the animated scale/parallax layer | Pass | 11.1 |
| `scripts/player-restore.regression.test.cjs:34` | restore removes invalid persisted entries and preserves the selected duplicate occurrence | Pass | 16.0 |
| `scripts/player-restore.regression.test.cjs:45` | restore repairs a mismatched or invalid index without choosing a different current song | Pass | 10.4 |
| `scripts/player-restore.regression.test.cjs:58` | restore resets invalid, nonfinite or already-completed media positions | Pass | 11.2 |
| `scripts/player-restore.regression.test.cjs:69` | a malformed saved queue can recover its valid selected song without autoplay intent | Pass | 6.9 |
| `scripts/player-restore.regression.test.cjs:80` | restored sparse metadata is safe for string consumers while provider identity and legacy durations survive | Pass | 6.6 |
| `scripts/player-restore.regression.test.cjs:104` | an asynchronous persisted read cannot restore the outgoing account even with a shared song ID | Pass | 6.5 |
| `scripts/player-tools.regression.test.cjs:30` | playback status distinguishes buffering, reconnecting and verification failures | Pass | 29.5 |
| `scripts/player-tools.regression.test.cjs:63` | Player hides playback format text from public users while keeping status labels and dev/admin visibility | Pass | 50.9 |
| `scripts/player-tools.regression.test.cjs:85` | Player shows the actual JioSaavn rendition in one clean line even when catalog listing came from YouTube | Pass | 10.3 |
| `scripts/player-tools.regression.test.cjs:97` | Player never carries 320 kbps to a different rendition of the same song | Pass | 8.0 |
| `scripts/player-tools.regression.test.cjs:111` | Player can use source-reported bitrate before decoder stats exist, including offline audio | Pass | 7.8 |
| `scripts/player-tools.regression.test.cjs:121` | iOS Expo output picker remains available without the custom playback module | Pass | 13.3 |
| `scripts/player-tools.regression.test.cjs:138` | Android uses the system output switcher on API 34 and Bluetooth settings on older versions | Pass | 15.1 |
| `scripts/player-tools.regression.test.cjs:155` | embedded StandBy timer uses the shared timer and returns after setting or cancelling it | Pass | 18.3 |
| `scripts/preferred-jiosaavn.regression.test.cjs:33` | alternate versions cannot replace the requested studio recording, even with matching duration and artist | Pass | 84.2 |
| `scripts/preferred-jiosaavn.regression.test.cjs:44` | catalog playback skips a higher-ranked remix and returns unavailable when no recording matches | Pass | 123.0 |
| `scripts/preferred-jiosaavn.regression.test.cjs:72` | recording identity requires title, artist and close duration; versions stay distinct | Pass | 30.4 |
| `scripts/preferred-jiosaavn.regression.test.cjs:81` | matching high-quality stream is checked before publishing; identity and timeline remain selected | Pass | 32.9 |
| `scripts/preferred-jiosaavn.regression.test.cjs:92` | unavailable, low-quality, mismatched or unsafe sources fall through without a stream | Pass | 238.0 |
| `scripts/preferred-jiosaavn.regression.test.cjs:103` | negative-miss cache prevents repeat network searches while transient 503 never poison-caches | Pass | 52.8 |
| `scripts/preferred-jiosaavn.regression.test.cjs:116` | PlayerPlaybackResolver resolves failed Spotify/iTunes tracks only once without duplicate retry lookup | Pass | 13.3 |
| `scripts/provider-toggles.regression.test.cjs:17` | removed provider switches cannot survive settings migration or a subsequent save | Pass | 92.1 |
| `scripts/provider-toggles.regression.test.cjs:36` | YouTube catalog tracks prefer a matched JioSaavn source at every quality and fall back to YouTube when missing | Pass | 37.7 |
| `scripts/provider-toggles.regression.test.cjs:58` | profile removes only the provider/preference switches and keeps unrelated playback controls | Pass | 2.4 |
| `scripts/quality-change.regression.test.cjs:92` | quality reload never selects the first queue song or changes artwork | Pass | 125.5 |
| `scripts/quality-change.regression.test.cjs:104` | late quality result cannot replace a newly selected song | Pass | 46.2 |
| `scripts/quality-change.regression.test.cjs:119` | latest quality wins when older resolution arrives last | Pass | 36.3 |
| `scripts/quality-change.regression.test.cjs:130` | pause while quality resolves wins over the old playing snapshot | Pass | 38.3 |
| `scripts/quality-change.regression.test.cjs:141` | quality uses live progress rather than rewinding to the tap position | Pass | 34.4 |
| `scripts/quality-change.regression.test.cjs:150` | single native track reloads its actual native index, not JS queue index | Pass | 27.1 |
| `scripts/quality-change.regression.test.cjs:160` | same song selected again has a new playback request identity | Pass | 29.5 |
| `scripts/quality-change.regression.test.cjs:169` | fallback receives pause intent before loading the quality stream | Pass | 27.8 |
| `scripts/quality-change.regression.test.cjs:178` | quality reload preserves the active occurrence of a duplicated song ID | Pass | 32.7 |
| `scripts/quality-change.regression.test.cjs:188` | quality reload reads one native snapshot and retains the actual native clock | Pass | 25.9 |
| `scripts/quality-change.regression.test.cjs:198` | native Next between quality snapshot and apply cannot reload or republish the outgoing track | Pass | 28.8 |
| `scripts/quality-change.regression.test.cjs:209` | quality resolution cannot replace metadata after native automatic Next precedes its JS event | Pass | 32.7 |
| `scripts/quality-change.regression.test.cjs:220` | quality resolution cannot update the previous account | Pass | 30.3 |
| `scripts/queue-autoscroll.regression.test.cjs:85` | ios: first drag frame supports Reanimated 4.7 UI refs | Pass | 229.4 |
| `scripts/queue-autoscroll.regression.test.cjs:85` | android: first drag frame supports Reanimated 4.7 UI refs | Pass | 30.2 |
| `scripts/queue-autoscroll.regression.test.cjs:92` | uninitialized native refs safely skip scrolling | Pass | 29.0 |
| `scripts/queue-autoscroll.regression.test.cjs:98` | holding a row at the lower edge scrolls continuously to the last row | Pass | 24.1 |
| `scripts/queue-autoscroll.regression.test.cjs:109` | edge scrolling speeds up with penetration and keeps movement small on dropped frames | Pass | 43.2 |
| `scripts/queue-autoscroll.regression.test.cjs:119` | a held row can reverse from the bottom edge to the top without waiting for a target | Pass | 20.5 |
| `scripts/queue-autoscroll.regression.test.cjs:128` | middle positions, short content and missing touch intent do not scroll | Pass | 64.8 |
| `scripts/queue-autoscroll.regression.test.cjs:142` | release/cancellation and drop spring disable the frame loop | Pass | 59.3 |
| `scripts/queue-autoscroll.regression.test.cjs:156` | small viewports choose the closest edge and horizontal lists use the native x axis | Pass | 34.2 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | ios src/components/DraggableFlatList.tsx: drop and queue replacement reset without removed RN APIs | Pass | 69.9 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | android src/components/DraggableFlatList.tsx: drop and queue replacement reset without removed RN APIs | Pass | 24.1 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | ios lib/module/components/DraggableFlatList.js: drop and queue replacement reset without removed RN APIs | Pass | 22.0 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | android lib/module/components/DraggableFlatList.js: drop and queue replacement reset without removed RN APIs | Pass | 15.5 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | ios lib/commonjs/components/DraggableFlatList.js: drop and queue replacement reset without removed RN APIs | Pass | 29.0 |
| `scripts/queue-drag-runtime.regression.test.cjs:69` | android lib/commonjs/components/DraggableFlatList.js: drop and queue replacement reset without removed RN APIs | Pass | 18.1 |
| `scripts/queue-drag.regression.test.cjs:15` | visible drag slots map to their original live queue entries | Pass | 1.0 |
| `scripts/queue-drag.regression.test.cjs:31` | drag mapping refuses stale orders containing the active row | Pass | 0.1 |
| `scripts/queue-drag.regression.test.cjs:40` | first and last upcoming entries can swap across a long queue | Pass | 0.2 |
| `scripts/queue-drag.regression.test.cjs:55` | duplicate IDs and repeated song objects use their dragged occurrence | Pass | 0.1 |
| `scripts/queue-drag.regression.test.cjs:64` | playback advance, shuffle, append and removal invalidate a captured drag | Pass | 0.1 |
| `scripts/queue-drag.regression.test.cjs:73` | drag rejects invalid indices and maps filtered rows to real queue slots | Pass | 0.1 |
| `scripts/queue-drag.regression.test.cjs:88` | native draggable worklet selects the last slot at the exact content boundary | Pass | 15.6 |
| `scripts/queue-mutation.regression.test.cjs:68` | pause wins while queue URLs are resolving | Pass | 53.4 |
| `scripts/queue-mutation.regression.test.cjs:79` | a resolved queue edit cannot replace a newly selected song | Pass | 14.7 |
| `scripts/queue-mutation.regression.test.cjs:88` | a queue edit cannot load or resume a previous account's audio | Pass | 11.3 |
| `scripts/queue-mutation.regression.test.cjs:95` | queued mutations from the previous account are cancelled before reaching the singleton player | Pass | 11.6 |
| `scripts/queue-reorder.regression.test.cjs:115` | queue drag uses an in-place native move and updates the unshuffled source order | Pass | 53.2 |
| `scripts/queue-reorder.regression.test.cjs:128` | moving first upcoming song to the very last slot preserves the playing occurrence | Pass | 22.6 |
| `scripts/queue-reorder.regression.test.cjs:138` | reorder rejects fractional, non-finite and out-of-bounds positions without mutation | Pass | 21.6 |
| `scripts/queue-reorder.regression.test.cjs:151` | a drop from before a queue edit or playback advance cannot move the new active song | Pass | 19.3 |
| `scripts/queue-reorder.regression.test.cjs:165` | shuffled queue drag leaves the canonical source order intact | Pass | 17.5 |
| `scripts/queue-reorder.regression.test.cjs:176` | native queue mismatch uses state-preserving synchronization | Pass | 14.9 |
| `scripts/queue-reorder.regression.test.cjs:188` | YouTube add-to-queue skips extraction and publishes the queue snapshot | Pass | 13.6 |
| `scripts/queue-reorder.regression.test.cjs:204` | YouTube Play Next skips extraction and inserts at the native next position | Pass | 17.0 |
| `scripts/queue-reorder.regression.test.cjs:219` | manual additions play before autoplay in both the displayed and native queues | Pass | 13.1 |
| `scripts/queue-reorder.regression.test.cjs:231` | shuffle preserves the active track and restores canonical order when disabled | Pass | 13.4 |
| `scripts/queue-reorder.regression.test.cjs:253` | shuffle anchors one queue occurrence and keeps duplicate songs | Pass | 0.1 |
| `scripts/queue-reorder.regression.test.cjs:265` | unavailable non-YouTube addToQueue reports failure without emitting Added to queue or stalling queue edits | Pass | 27.8 |
| `scripts/queue-reorder.regression.test.cjs:327` | removeFromQueue removes only the targeted duplicate occurrence from sourceQueue | Pass | 15.7 |
| `scripts/queue-sheet.regression.test.cjs:159` | queue list owns native scrolling with controls outside the drag viewport | Pass | 98.9 |
| `scripts/queue-sheet.regression.test.cjs:181` | Playing next remains outside the dragged cells and all rows retain the same layout | Pass | 37.7 |
| `scripts/queue-sheet.regression.test.cjs:197` | header controls preserve shuffle and timer actions and their active states | Pass | 29.5 |
| `scripts/queue-sheet.regression.test.cjs:223` | an unchanged row press reads the latest queue after a reorder | Pass | 27.4 |
| `scripts/queue-sheet.regression.test.cjs:235` | the drag handle activates on touch without waiting for a long press | Pass | 27.6 |
| `scripts/queue-sheet.regression.test.cjs:247` | sheet drop moves first upcoming song to last and handles repeated drags | Pass | 25.8 |
| `scripts/queue-sheet.regression.test.cjs:261` | sheet ignores cancelled or stale drop callbacks after playback changes | Pass | 24.5 |
| `scripts/queue-sheet.regression.test.cjs:276` | closed queue retains native layout without subscribing to playback or building rows | Pass | 21.2 |
| `scripts/queue-sheet.regression.test.cjs:289` | content and ads are retained through close and released at native completion | Pass | 23.2 |
| `scripts/queue-sheet.regression.test.cjs:304` | rapid open-close-open ignores delayed native callbacks and keeps the current sheet | Pass | 21.6 |
| `scripts/queue-sheet.regression.test.cjs:332` | closing before an opening commit never flashes queue content | Pass | 21.8 |
| `scripts/queue-sheet.regression.test.cjs:345` | now-playing artwork opens the player independently from its play/pause button | Pass | 20.4 |
| `scripts/queue-sheet.regression.test.cjs:365` | opening waits for native row measurements instead of competing with list mounting | Pass | 24.5 |
| `scripts/queue-sheet.regression.test.cjs:383` | empty queues can open without a viewable row | Pass | 18.1 |
| `scripts/queue-sheet.regression.test.cjs:398` | Android back closes the queue before the underlying player and unregisters when closed | Pass | 36.1 |
| `scripts/queue-sheet.regression.test.cjs:414` | Android back returns from timer to queue before dismissing the sheet | Pass | 21.0 |
| `scripts/rate-limiter.regression.test.cjs:26` | simultaneous authentication attempts consume distinct slots and block the excess | Pass | 53.4 |
| `scripts/rate-limiter.regression.test.cjs:35` | corrupt and invalid stored limiter data cannot crash authentication | Pass | 48.3 |
| `scripts/rate-limiter.regression.test.cjs:42` | rate limiting still works for the session when persistent reads and writes fail | Pass | 7.0 |
| `scripts/rate-limiter.regression.test.cjs:50` | clearing waits for pending writes and a failed cleanup does not resurrect an old block | Pass | 15.4 |
| `scripts/rate-limiter.regression.test.cjs:61` | an expired block starts a fresh attempt window | Pass | 6.6 |
| `scripts/reanimated-dependencies.regression.test.cjs:34` | dependency packages pass no native dependency arrays and retain their web dependencies | Pass | 455.7 |
| `scripts/reanimated-dependencies.regression.test.cjs:65` | bottom-sheet callbacks still compile into UI-thread worklets after the dependency fix | Pass | 282.5 |
| `scripts/recommendation-policy.regression.test.cjs:58` | radio seed selection prefers four recent distinct artists and keeps request budget bounded | Pass | 2.0 |
| `scripts/recommendation-policy.regression.test.cjs:67` | one oversized radio does not starve other seeds and each provider order is preserved | Pass | 55.0 |
| `scripts/recommendation-policy.regression.test.cjs:77` | home and autoplay reject duplicate recording uploads without collapsing live/remix or Unicode songs | Pass | 22.3 |
| `scripts/recommendation-policy.regression.test.cjs:91` | duplicate IDs, display-only labels, and alias video identities are filtered against the queue | Pass | 19.2 |
| `scripts/recommendation-policy.regression.test.cjs:99` | unknown artists do not all share one artist quota | Pass | 0.1 |
| `scripts/recommendation-policy.regression.test.cjs:104` | autoplay recent-candidate fallback is bounded to the current account | Pass | 19.5 |
| `scripts/recommendation-policy.regression.test.cjs:115` | stale autoplay response cannot publish or poison the next account recent memory | Pass | 17.4 |
| `scripts/recommendation-policy.regression.test.cjs:126` | home account switch suppresses late partial shelves and final results | Pass | 23.0 |
| `scripts/recommendation-policy.regression.test.cjs:137` | pre-cancelled home/autoplay and zero-limit autoplay do no provider work | Pass | 19.5 |
| `scripts/recommendation-policy.regression.test.cjs:145` | radio responses containing only excluded seeds do not claim personalized recommendations | Pass | 18.6 |
| `scripts/remote-config.regression.test.cjs:32` | a forced remote refresh shares initial hydration and cannot be overwritten by older disk URLs | Pass | 78.3 |
| `scripts/remote-config.regression.test.cjs:43` | remote configuration stays usable when saving the fetched URLs fails | Pass | 19.1 |
| `scripts/search-catalog.regression.test.cjs:18` | clearing both histories follows pending writes and keeps other accounts intact | Pass | 51.9 |
| `scripts/search-catalog.regression.test.cjs:52` | search reducer starts with songs, clears stale rows while typing and keeps the selected tab on clear | Pass | 5.2 |
| `scripts/search-catalog.regression.test.cjs:63` | search merges available catalogs and aborts before dispatching new work | Pass | 38.9 |
| `scripts/search-catalog.regression.test.cjs:86` | home restores the artists row once while keeping Quick Picks first | Pass | 0.3 |
| `scripts/search-catalog.regression.test.cjs:138` | search waits for submit and discards stale results across typing and tabs | Pass | 31.5 |
| `scripts/search-catalog.regression.test.cjs:161` | search suggestions appear while typing, abort stale lookups, and submit on tap | Pass | 29.7 |
| `scripts/search-catalog.regression.test.cjs:187` | search tab pager utilities map filters cleanly, clamp swipe bounds, and build accessible labels | Pass | 7.0 |
| `scripts/search-catalog.regression.test.cjs:225` | search ranks the most popular direct song match ahead of related names and first-arriving duplicates | Pass | 32.8 |
| `scripts/search-catalog.regression.test.cjs:238` | song and artist queries keep Unicode titles and give full matches priority | Pass | 3.0 |
| `scripts/search-catalog.regression.test.cjs:247` | a soundtrack credit does not demote the popular recording below an exact namesake | Pass | 0.2 |
| `scripts/search-catalog.regression.test.cjs:255` | fast catalog rows publish before a slow provider; completed searches are cached | Pass | 21.9 |
| `scripts/search-catalog.regression.test.cjs:269` | search budget releases loading even when a provider ignores cancellation | Pass | 24.9 |
| `scripts/search-catalog.regression.test.cjs:280` | cancelled API calls never retry or leak attempt timers | Pass | 7.3 |
| `scripts/search-catalog.regression.test.cjs:302` | music language ranking applies India bias and user-selected languages across all categories and suggestions | Pass | 19.9 |
| `scripts/shared-tab-header.regression.test.cjs:82` | SharedTabHeader keeps initial mount crisp, preserves shared downloads slot, and hides from accessibility | Pass | 66.1 |
| `scripts/sleep-timer.regression.test.cjs:112` | timer accepts whole-minute durations only within the native duration range | Pass | 0.7 |
| `scripts/sleep-timer.regression.test.cjs:120` | custom timer expires once, updates its deadline, and clears active state | Pass | 21.9 |
| `scripts/sleep-timer.regression.test.cjs:134` | invalid selection preserves the timer, replacement cancels the old deadline, and unmount clears it | Pass | 15.0 |
| `scripts/sleep-timer.regression.test.cjs:149` | end of queue removes a timed deadline and Turn off clears both modes | Pass | 9.0 |
| `scripts/sleep-timer.regression.test.cjs:160` | end-of-queue policy is armed synchronously and released on replacement, cancellation and unmount | Pass | 9.2 |
| `scripts/sleep-timer.regression.test.cjs:177` | native picker edits arbitrary hours/minutes without starting a timer until confirmed | Pass | 24.6 |
| `scripts/sleep-timer.regression.test.cjs:194` | zero duration disables Start and Back does not alter an existing timer | Pass | 14.5 |
| `scripts/sleep-timer.regression.test.cjs:205` | an active timer initializes from remaining duration and Turn off returns to the queue | Pass | 14.2 |
| `scripts/sleep-timer.regression.test.cjs:215` | StandBy uses one action to start or cancel the active timer even with zero selected duration | Pass | 36.5 |
| `scripts/sleep-timer.regression.test.cjs:239` | StandBy reserves footer space outside the scrolling picker | Pass | 11.4 |
| `scripts/song-import.regression.test.cjs:28` | Spotify CSV handles BOM, quoted commas, multiline fields and explicit millisecond units | Pass | 3.4 |
| `scripts/song-import.regression.test.cjs:37` | generic seconds, formatted durations, semicolon and tab exports use the same parser | Pass | 0.3 |
| `scripts/song-import.regression.test.cjs:45` | TXT preserves version suffixes and title-only rows; broken CSV is reported rather than misparsed | Pass | 0.3 |
| `scripts/song-import.regression.test.cjs:52` | matching rejects unrelated first hits, other artists, variants, wrong durations and other providers | Pass | 21.5 |
| `scripts/song-import.regression.test.cjs:61` | title qualifiers and collaborator credits match while saved metadata retains the actual recording and permanent link | Pass | 16.0 |
| `scripts/song-import.regression.test.cjs:71` | duration selects the closest eligible recording and title-only ambiguity is not silently accepted | Pass | 10.0 |
| `scripts/song-import.regression.test.cjs:77` | matching uses at most two song-only queries, never resolves media, and propagates network errors | Pass | 15.1 |
| `scripts/song-import.regression.test.cjs:86` | batch matching limits concurrency to two, keeps file order and exposes misses separately from search failures | Pass | 11.5 |
| `scripts/song-import.regression.test.cjs:101` | cancelling import stops additional searches and discards late results | Pass | 6.8 |
| `scripts/song-import.regression.test.cjs:107` | duplicate file rows collapse before searching while distinct versions remain separate | Pass | 6.1 |
| `scripts/song-import.regression.test.cjs:111` | Firestore playlist persists durable YouTube identity, strips signed audio and restores playable metadata | Pass | 23.2 |
| `scripts/standby-lifecycle.regression.test.cjs:124` | StandBy entry, style, rotation, exit and unmount leave the shared audio source playing | Pass | 138.9 |
| `scripts/standby-lifecycle.regression.test.cjs:148` | late landscape completion is followed by portrait restoration before cleanup settles | Pass | 7.8 |
| `scripts/standby-lifecycle.regression.test.cjs:160` | rapid close and reopen skips obsolete queued portrait requests | Pass | 4.1 |
| `scripts/standby-lifecycle.regression.test.cjs:172` | iPhone and Android request landscape explicitly and failures do not block portrait restoration | Pass | 6.8 |
| `scripts/standby-lifecycle.regression.test.cjs:184` | obsolete failed opening never unlocks the newer portrait request | Pass | 3.8 |
| `scripts/standby-lifecycle.regression.test.cjs:195` | only explicit activation opens standby and closing/backgrounding releases rotation and dim timers | Pass | 10.5 |
| `scripts/standby-lifecycle.regression.test.cjs:235` | iOS Control Center and route-picker inactive states preserve StandBy orientation and panel visibility | Pass | 8.5 |
| `scripts/standby-lifecycle.regression.test.cjs:257` | stale inactivity callbacks cannot dim renewed controls or update an unmounted player | Pass | 7.8 |
| `scripts/standby-lifecycle.regression.test.cjs:272` | late saved preferences cannot overwrite a newer user toggle | Pass | 9.2 |
| `scripts/standby-lifecycle.regression.test.cjs:289` | rapid style changes persist in order and a remounted player waits for the final save | Pass | 8.7 |
| `scripts/standby-lifecycle.regression.test.cjs:315` | preference and haptic failures stay handled and restoration does not update after unmount | Pass | 18.9 |
| `scripts/standby-lifecycle.regression.test.cjs:331` | web layouts work without issuing native orientation requests | Pass | 14.4 |
| `scripts/standby-lifecycle.regression.test.cjs:344` | Ambient cancels dimming, ignores stale callbacks and never rearms an inactivity timer | Pass | 11.7 |
| `scripts/standby-lifecycle.regression.test.cjs:368` | saved styles migrate historical booleans and unsupported ambient to classic | Pass | 47.3 |
| `scripts/standby-lifecycle.regression.test.cjs:379` | rapid style selection persists once per change and late restoration cannot replace Ambient | Pass | 11.2 |
| `scripts/standby-lifecycle.regression.test.cjs:392` | exit restores portrait before revealing the player and re-entry cancels pending exit | Pass | 13.6 |
| `scripts/standby-lifecycle.regression.test.cjs:408` | portrait window events cannot reveal the player before its route layout is portrait | Pass | 11.6 |
| `scripts/standby-lifecycle.regression.test.cjs:418` | direct entry mounts without deferral and exit signals status-bar restoration during portrait return | Pass | 11.0 |
| `scripts/standby-overlay.regression.test.cjs:113` | native canvas fills the window while controls respect the notch and keep useful width | Pass | 1.6 |
| `scripts/standby-overlay.regression.test.cjs:123` | compatibility geometry stays bounded and preserves natural artwork proportions | Pass | 0.2 |
| `scripts/standby-overlay.regression.test.cjs:132` | artwork uses a floating rounded card with song-matched ambient gradient (not edge-clamped) | Pass | 111.4 |
| `scripts/standby-overlay.regression.test.cjs:158` | standby metrics compute a balanced square artwork card inside the left column | Pass | 0.2 |
| `scripts/standby-overlay.regression.test.cjs:168` | buffering preserves the transport button while the lyrics clock stays paused | Pass | 51.4 |
| `scripts/standby-overlay.regression.test.cjs:184` | minimal controls keep playback, liking, volume and native audio routing functional | Pass | 56.8 |
| `scripts/standby-overlay.regression.test.cjs:197` | lyrics, queue, and timer show an in-pane Back button and return to controls before closing | Pass | 58.6 |
| `scripts/standby-overlay.regression.test.cjs:218` | inline options expose shuffle, repeat, timer, appearance, lyrics, queue and audio output directly without popups | Pass | 41.7 |
| `scripts/standby-overlay.regression.test.cjs:238` | progress preserves fractional duration, clamps seeks and unsubscribes in background | Pass | 44.0 |
| `scripts/standby-overlay.regression.test.cjs:255` | lyrics use the shared word renderer and keep its timing and seeking contract | Pass | 53.6 |
| `scripts/standby-overlay.regression.test.cjs:270` | queue only contains upcoming occurrences and plays the exact selected song | Pass | 51.4 |
| `scripts/startup-native-compat.regression.test.cjs:7` | iOS permits native landscape requests while retaining portrait launch orientation | Pass | 2.5 |
| `scripts/startup-native-compat.regression.test.cjs:45` | ios Expo Go never imports the unsupported notifications module | Pass | 114.5 |
| `scripts/startup-native-compat.regression.test.cjs:51` | ios custom builds still initialize notifications once | Pass | 36.3 |
| `scripts/startup-native-compat.regression.test.cjs:45` | android Expo Go never imports the unsupported notifications module | Pass | 26.5 |
| `scripts/startup-native-compat.regression.test.cjs:51` | android custom builds still initialize notifications once | Pass | 26.2 |
| `scripts/startup-native-compat.regression.test.cjs:59` | notification taps stay in the app and retain valid search and custom-scheme paths | Pass | 23.5 |
| `scripts/startup-native-compat.regression.test.cjs:74` | a stale initial notification read cannot navigate or consume a remounted listener’s tap | Pass | 32.2 |
| `scripts/startup-native-compat.regression.test.cjs:98` | Home worklets use closure tracking instead of ignored native dependency arrays | Pass | 13.7 |
| `scripts/streaming-quality.regression.test.cjs:84` | quality reload never selects queue[0] and publishes matching song/artwork | Pass | 207.6 |
| `scripts/streaming-quality.regression.test.cjs:96` | a late quality response cannot overwrite a newer song selection | Pass | 75.7 |
| `scripts/streaming-quality.regression.test.cjs:109` | the last quality request wins even if an older response finishes last | Pass | 64.9 |
| `scripts/streaming-quality.regression.test.cjs:119` | Pause and current position win while quality resolution is pending | Pass | 51.0 |
| `scripts/streaming-quality.regression.test.cjs:131` | quality reload addresses the native active track when native queue contains only B | Pass | 36.8 |
| `scripts/streaming-quality.regression.test.cjs:139` | quality resolution retains metadata refreshed for the same active track | Pass | 31.4 |
| `scripts/streaming-quality.regression.test.cjs:184` | invalidated stream resolution cannot refill cache or remove a newer pending resolution | Pass | 19.6 |
| `scripts/streaming-quality.regression.test.cjs:197` | Spotify-matched signed media is resolved again before its URL expires | Pass | 14.3 |
| `scripts/streaming-quality.regression.test.cjs:213` | catalog URLs without an expiry are periodically resolved again and near-expiry results are not cached | Pass | 22.3 |
| `scripts/svg-selector.regression.test.cjs:7` | react-native-svg CSS middleware matches grouped shapes with the installed selector adapter | Pass | 187.3 |
| `scripts/youtube-artists.regression.test.cjs:31` | artist requests coalesce, expire, and resolve saved legacy IDs only by exact name | Pass | 100.8 |
| `scripts/youtube-artists.regression.test.cjs:43` | featured artists use bounded discovery, qualified identities, and a coalesced cache | Pass | 31.3 |
| `scripts/youtube-artists.regression.test.cjs:57` | Home reads saved artist profiles offline without making discovery requests | Pass | 88.4 |
| `scripts/youtube-artists.regression.test.cjs:88` | followed-artist migration preserves follow time and failed lookups preserve saved data | Pass | 15.6 |
| `scripts/youtube-artists.regression.test.cjs:96` | an unfollow during artist migration does not restore the removed artist | Pass | 7.0 |
| `scripts/youtube-artwork.regression.test.cjs:8` | thumbnail selection chooses actual largest dimensions in either order | Pass | 0.8 |
| `scripts/youtube-artwork.regression.test.cjs:14` | Google artwork sizing preserves crop flags and query strings | Pass | 0.4 |
| `scripts/youtube-artwork.regression.test.cjs:22` | video thumbnails preserve server cropping and try higher resolution fallbacks first | Pass | 1.0 |
| `scripts/youtube-artwork.regression.test.cjs:32` | song artwork prefers a square cover without changing generic playlist ranking | Pass | 0.1 |
| `scripts/youtube-artwork.regression.test.cjs:42` | dense screens get enough artwork pixels without full masters in each row | Pass | 0.1 |
| `scripts/youtube-artwork.regression.test.cjs:48` | playlist image ranking uses consistent dimensions for labeled and URL sizes | Pass | 38.7 |
| `scripts/youtube-artwork.regression.test.cjs:82` | artwork fallback is bounded, detects placeholder masters and ignores old callbacks | Pass | 17.2 |
| `scripts/youtube-artwork.regression.test.cjs:105` | Saavn upgrades are host-specific and preserve signed, local, and other-provider artwork | Pass | 0.4 |
| `scripts/youtube-artwork.regression.test.cjs:117` | Google sizing preserves aspect ratio, bounds memory, and retains the provider original as fallback | Pass | 0.3 |
| `scripts/youtube-artwork.regression.test.cjs:130` | exhausted artwork renders an explicit placeholder, reports once, and retries when returning to a song | Pass | 11.6 |
| `scripts/youtube-artwork.regression.test.cjs:143` | artwork from a previous track cannot call the current load handler | Pass | 10.1 |
| `scripts/youtube-artwork.regression.test.cjs:154` | late callbacks from the first visit cannot fail artwork after A to B to A playback | Pass | 10.8 |
| `scripts/youtube-artwork.regression.test.cjs:165` | provider image objects retain dimensions and empty highest-quality URLs do not hide valid covers | Pass | 55.0 |
| `scripts/youtube-home.regression.test.cjs:56` | discovery deduplicates, excludes recent seeds/JioSaavn, and spreads artists | Pass | 51.7 |
| `scripts/youtube-home.regression.test.cjs:69` | home retains up to 24 provider sections in order | Pass | 30.0 |
| `scripts/youtube-home.regression.test.cjs:89` | guest home previews top two prioritized chart playlists without using radio or Jio seeds | Pass | 21.4 |
| `scripts/youtube-home.regression.test.cjs:99` | recent radio seeds are bounded and artist-diverse while chart songs remain prioritized | Pass | 22.3 |
| `scripts/youtube-home.regression.test.cjs:115` | empty charts throw a retryable error | Pass | 21.0 |
| `scripts/youtube-home.regression.test.cjs:122` | cancelled feed cannot publish results | Pass | 18.8 |
| `scripts/youtube-home.regression.test.cjs:133` | home recommendations scope chart shelf titles with the selected country | Pass | 18.4 |
| `scripts/youtube-home.regression.test.cjs:142` | home publishes chart catalog before pending radio work finishes | Pass | 28.5 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:67` | unknown-duration Alfaaz home cards cannot substitute the 83-second catalog release | Pass | 107.1 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:76` | fallbackToJioSaavnStream matches exact official studio tracks despite MV noise, unmeasured duration, or Topic labels while rejecting remixes | Pass | 59.3 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:147` | fallbackToJioSaavnStream retries with clean title query, uses production API backup, and falls back to 160kbps when needed | Pass | 45.6 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:186` | resolveYouTubeStream automatically rescues verification, rate-limit, forbidden, and unavailable YouTube errors via JioSaavn fallback | Pass | 165.3 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:257` | native YouTube PlaybackError and startup failure trigger single recovery to JioSaavn at exact position without stopping | Pass | 75.5 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:417` | preferredJioSaavnStream & fallback handle live flat artists arrays, HTML entities, and dead private LAN dev URLs | Pass | 48.9 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:461` | JioSaavn runs as first priority before YouTube when preferJioSaavn=true, falling back to YouTube only on miss | Pass | 35.1 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:545` | fallbackToJioSaavnStream discovers region-filtered official tracks like Sapphire via direct catalog search and /api/songs batch hydration | Pass | 44.8 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:628` | parallel JioSaavn fallback does not wait on a slow/hung wrapped search before direct catalog resolves | Pass | 39.8 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:692` | resolveYouTubeStream uses single unified JioSaavn resolver when present without duplicate lookups | Pass | 22.3 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:759` | fetchAppApi skips unreachable private dev hosts after first failure so later requests go straight to production | Pass | 7.0 |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs:798` | unplayable YouTube/fallback tracks skip up to 4 times then stop instead of looping | Pass | 29.3 |
| `scripts/youtube-music.regression.test.cjs:10` | refresh fetches Home again and displays the provider's current catalog order | Pass | 104.1 |
| `scripts/youtube-music.regression.test.cjs:31` | regional playlist suggestions forward the country and contain no songs or albums | Pass | 40.2 |
| `scripts/youtube-music.regression.test.cjs:44` | an empty or album-only regional Home falls back to its country charts | Pass | 36.4 |
| `scripts/youtube-music.regression.test.cjs:57` | Alfaaz with missing home-card duration falls back to the original full source when catalog rejects the short clip | Pass | 32.9 |
| `scripts/youtube-music.regression.test.cjs:73` | optional JioSaavn source uses the shared timeline/cache and OFF restores YouTube | Pass | 30.1 |
| `scripts/youtube-music.regression.test.cjs:93` | failed optional decoder source is excluded for recovery; YouTube is tried once | Pass | 27.1 |
| `scripts/youtube-music.regression.test.cjs:109` | empty or failed optional lookup retains original YouTube resolution | Pass | 45.5 |
| `scripts/youtube-music.regression.test.cjs:118` | medium compares a 131 kbps preferred match with the original when a better source is available | Pass | 109.8 |
| `scripts/youtube-music.regression.test.cjs:118` | high compares a 131 kbps preferred match with the original when a better source is available | Pass | 111.4 |
| `scripts/youtube-music.regression.test.cjs:136` | extractor aggregate errors retain timeout and network classification | Pass | 25.7 |
| `scripts/youtube-music.regression.test.cjs:146` | verification classification distinguishes provider rejection from transient connection failures | Pass | 20.3 |
| `scripts/youtube-music.regression.test.cjs:157` | playback diagnostics redact signed URLs and credentials | Pass | 19.1 |
| `scripts/youtube-music.regression.test.cjs:165` | network change discards signed streams so the next play resolves for the new connection | Pass | 25.3 |
| `scripts/youtube-music.regression.test.cjs:203` | YouTube search keeps provider-qualified IDs and playlist results without a JioSaavn conversion | Pass | 17.8 |
| `scripts/youtube-music.regression.test.cjs:214` | a search finishing after Home refresh cannot refill the cleared cache | Pass | 18.7 |
| `scripts/youtube-music.regression.test.cjs:227` | artist search and detail share YouTube identities and playable deferred streams on both platforms | Pass | 45.1 |
| `scripts/youtube-music.regression.test.cjs:253` | iOS uses the same separate catalog, playlist IDs and stream descriptors | Pass | 17.2 |
| `scripts/youtube-music.regression.test.cjs:264` | resolved YouTube audio duration replaces mismatched catalog duration | Pass | 20.9 |
| `scripts/youtube-music.regression.test.cjs:272` | iOS without a custom extractor supports shared search; web is unsupported | Pass | 37.0 |
| `scripts/youtube-music.regression.test.cjs:278` | home normalizes and deduplicates YouTube IDs without resolving audio | Pass | 15.5 |
| `scripts/youtube-music.regression.test.cjs:290` | home metadata is reused across seed changes and explicit refresh clears it | Pass | 18.5 |
| `scripts/youtube-music.regression.test.cjs:298` | mix previews are bounded, cached and release their continuation | Pass | 22.8 |
| `scripts/youtube-music.regression.test.cjs:307` | playlist exposes its first page while preserving complete-load semantics | Pass | 25.8 |
| `scripts/youtube-music.regression.test.cjs:319` | stream requests coalesce and near-expiry audio is resolved again | Pass | 16.5 |
| `scripts/youtube-music.regression.test.cjs:327` | a rejected stream is evicted and cannot become a cross-provider fallback | Pass | 16.2 |
| `scripts/youtube-music.regression.test.cjs:335` | playlist continuation accumulates tracks and rejects incomplete pages | Pass | 31.4 |
| `scripts/youtube-music.regression.test.cjs:343` | aborted searches cancel their transport request | Pass | 20.3 |
| `scripts/youtube-music.regression.test.cjs:349` | player refreshes each YouTube selection and passes extraction headers to Audio | Pass | 40.9 |
| `scripts/youtube-music.regression.test.cjs:361` | the iOS player resolves AAC audio and carries its HTTP headers to the renderer | Pass | 30.9 |
| `scripts/youtube-music.regression.test.cjs:371` | a late YouTube resolution cannot replace a newly selected queue | Pass | 39.7 |
| `scripts/youtube-music.regression.test.cjs:382` | failed YouTube queue advances identify the requested song for recovery | Pass | 19.2 |
| `scripts/youtube-music.regression.test.cjs:396` | a local YouTube audio file does not require network extraction | Pass | 19.2 |
| `scripts/youtube-music.regression.test.cjs:402` | iPhone Expo Go can import player state without installing the custom JSI audio module | Pass | 23.5 |
| `scripts/youtube-music.regression.test.cjs:407` | changing YouTube quality resolves a new descriptor rather than reusing medium | Pass | 17.1 |
| `scripts/youtube-music.regression.test.cjs:415` | quality invalidation does not blacklist a healthy YouTube client | Pass | 17.0 |
| `scripts/youtube-music.regression.test.cjs:425` | late older quality cannot overwrite the active YouTube descriptor | Pass | 17.3 |
| `scripts/youtube-music.regression.test.cjs:439` | rejecting a pending YouTube descriptor prevents it from refilling the cache | Pass | 21.2 |
| `scripts/youtube-music.regression.test.cjs:451` | repeated playlist continuation fails instead of looping | Pass | 16.0 |
| `scripts/youtube-po-token.regression.test.cjs:36` | cold engine is lazy; simultaneous audio/video share bootstrap and same-video mint | Pass | 68.6 |
| `scripts/youtube-po-token.regression.test.cjs:52` | different videos reuse the live minter but receive separately bound proofs | Pass | 18.3 |
| `scripts/youtube-po-token.regression.test.cjs:62` | real BgUtils Base64 padding is accepted and normalized | Pass | 17.9 |
| `scripts/youtube-po-token.regression.test.cjs:73` | expired proofs bootstrap again instead of reusing stale tokens | Pass | 13.0 |
| `scripts/youtube-po-token.regression.test.cjs:82` | visitor change closes the old engine; late replies cannot populate the new cache | Pass | 15.6 |
| `scripts/youtube-po-token.regression.test.cjs:93` | network change discards proofs and releases in-flight work | Pass | 10.2 |
| `scripts/youtube-po-token.regression.test.cjs:103` | three failed bootstraps cool down once; network recovery enables a bounded fresh attempt | Pass | 11.5 |
| `scripts/youtube-po-token.regression.test.cjs:121` | a missing host times out, unmounts, and retains no orphaned timers | Pass | 10.5 |
| `scripts/youtube-po-token.regression.test.cjs:144` | a failed warm minter recreates the engine once and shares same-video recovery | Pass | 13.0 |
| `scripts/youtube-po-token.regression.test.cjs:160` | renderer death coalesces recovery across different videos and ignores stale callbacks | Pass | 11.9 |
| `scripts/youtube-po-token.regression.test.cjs:180` | warm mint timeout and replacement share one eight-second budget | Pass | 8.8 |
| `scripts/youtube-po-token.regression.test.cjs:194` | network reset cancels a recovering engine instead of reviving the old context | Pass | 8.5 |
| `scripts/youtube-po-token.regression.test.cjs:207` | an engine attached during notification receives each command exactly once | Pass | 8.9 |
| `scripts/youtube-po-token.regression.test.cjs:213` | a replacement minter failure stops without a third engine or orphaned requests | Pass | 9.1 |
| `scripts/youtube-po-token.regression.test.cjs:234` | repeated cold renderer crashes cool down without silently retrying new engines | Pass | 10.6 |
| `scripts/youtube-po-token.regression.test.cjs:247` | HTTP bridge permits actual interpreter and integrity paths, rejecting arbitrary targets | Pass | 4.1 |
| `scripts/youtube-po-token.regression.test.cjs:259` | committed WebView bundle executes the real BgUtils snapshot/integrity/mint flow | Pass | 6.3 |
| `scripts/youtube-po-token.regression.test.cjs:322` | page-bound challenge keeps the matching EVENT_ID and opaque strings intact | Pass | 2.1 |
| `scripts/youtube-po-token.regression.test.cjs:331` | missing or mixed page context fails instead of falling back to att/get | Pass | 0.5 |
| `scripts/youtube-transport.regression.test.cjs:13` | real music parser retains empty-tab messages alongside a usable queue without type warnings | Pass | 511.6 |
| `scripts/youtube-transport.regression.test.cjs:118` | official video lookup reads title endpoints and localized shelves, then searches credits only on a miss | Pass | 149.3 |
| `scripts/youtube-transport.regression.test.cjs:137` | official video lookup stops after a matching first response and does not request audio | Pass | 91.8 |
| `scripts/youtube-transport.regression.test.cjs:153` | artist browse follows the actual top-songs endpoint and scopes continuation to its channel | Pass | 71.5 |
| `scripts/youtube-transport.regression.test.cjs:180` | catalog skips player parsing; concurrent playback prepares a single player | Pass | 81.8 |
| `scripts/youtube-transport.regression.test.cjs:189` | Explore uses a single Music feed and filters shelves by provider media types | Pass | 76.1 |
| `scripts/youtube-transport.regression.test.cjs:212` | home parser requires playable song endpoints and excludes albums/artists | Pass | 64.4 |
| `scripts/youtube-transport.regression.test.cjs:228` | regional Home uses the requested country without replacing the default session | Pass | 59.7 |
| `scripts/youtube-transport.regression.test.cjs:238` | official genre playlists match Moods & Genres buttons without player parsing | Pass | 56.7 |
| `scripts/youtube-transport.regression.test.cjs:264` | direct audio preserves signed URL and validates streaming GET without player parsing | Pass | 43.7 |
| `scripts/youtube-transport.regression.test.cjs:278` | YouTube low, medium and high select real distinct available AAC bitrates | Pass | 94.4 |
| `scripts/youtube-transport.regression.test.cjs:292` | medium without a standard AAC tier chooses the best available source instead of the lowest | Pass | 61.2 |
| `scripts/youtube-transport.regression.test.cjs:299` | iOS selects AAC-LC instead of the lower-bitrate HE-AAC timing path | Pass | 162.9 |
| `scripts/youtube-transport.regression.test.cjs:316` | Android selects high-fidelity Opus (itag 251) while iOS isolates AAC-LC | Pass | 90.1 |
| `scripts/youtube-transport.regression.test.cjs:338` | medium accepts standard variable-bitrate Opus above 160 kbps while excluding premium Opus | Pass | 99.2 |
| `scripts/youtube-transport.regression.test.cjs:354` | API fetch uses the same anonymous stack and preserves buffered response metadata | Pass | 47.9 |
| `scripts/youtube-transport.regression.test.cjs:363` | catalog buffering preserves UTF-8 with React Native's Latin-1 ArrayBuffer response behavior | Pass | 61.2 |
| `scripts/youtube-transport.regression.test.cjs:375` | media 403 resolves one fresh URL on the same session and client | Pass | 436.7 |
| `scripts/youtube-transport.regression.test.cjs:390` | a persistent 403 on one YouTube profile continues to the next compatible profile | Pass | 436.3 |
| `scripts/youtube-transport.regression.test.cjs:400` | a non-audio response tries the next compatible format before another client | Pass | 55.5 |
| `scripts/youtube-transport.regression.test.cjs:416` | verification during a media refresh stops immediately without replacing the session | Pass | 417.6 |
| `scripts/youtube-transport.regression.test.cjs:428` | persistent access rejection stays bounded and leaves no retry loop | Pass | 1863.7 |
| `scripts/youtube-transport.regression.test.cjs:437` | hung media validation aborts and retries once on the same initialized client | Pass | 84.3 |
| `scripts/youtube-transport.regression.test.cjs:452` | expired format is skipped before a media request and a fresh format can play | Pass | 57.0 |
| `scripts/youtube-transport.regression.test.cjs:463` | WEB prepares its player timestamp before requesting player info | Pass | 55.5 |
| `scripts/youtube-transport.regression.test.cjs:474` | HTML error responses are cancelled and never passed to the audio decoder | Pass | 53.6 |
| `scripts/youtube-transport.regression.test.cjs:480` | decoder-rejected YouTube profile is skipped during bounded recovery | Pass | 85.1 |
| `scripts/youtube-transport.regression.test.cjs:486` | cancelled extraction cannot validate or return a late player response | Pass | 76.8 |
| `scripts/youtube-transport.regression.test.cjs:495` | verification stops retries and pauses audio/video requests until cooldown expires | Pass | 67.9 |
| `scripts/youtube-transport.regression.test.cjs:512` | android/low: verification rejection stops before another client or token mint | Pass | 80.1 |
| `scripts/youtube-transport.regression.test.cjs:512` | android/medium: verification rejection stops before another client or token mint | Pass | 64.5 |
| `scripts/youtube-transport.regression.test.cjs:512` | android/high: verification rejection stops before another client or token mint | Pass | 78.9 |
| `scripts/youtube-transport.regression.test.cjs:512` | ios/low: verification rejection stops before another client or token mint | Pass | 47.7 |
| `scripts/youtube-transport.regression.test.cjs:512` | ios/medium: verification rejection stops before another client or token mint | Pass | 58.5 |
| `scripts/youtube-transport.regression.test.cjs:512` | ios/high: verification rejection stops before another client or token mint | Pass | 52.5 |
| `scripts/youtube-transport.regression.test.cjs:530` | a minted and attached MWEB proof does not override an upstream verification rejection | Pass | 65.4 |
| `scripts/youtube-transport.regression.test.cjs:545` | track-specific sign-in restriction does not block other tracks | Pass | 54.4 |
| `scripts/youtube-transport.regression.test.cjs:556` | attested MWEB attaches its video-bound proof only to GVS and preserves the signed URL | Pass | 48.3 |
| `scripts/youtube-transport.regression.test.cjs:576` | a working direct profile avoids attestation and is prioritized on the next song | Pass | 56.4 |
| `scripts/youtube-transport.regression.test.cjs:592` | invalid IDs never initialize a YouTube session | Pass | 74.7 |
| `scripts/youtube-transport.regression.test.cjs:599` | library-thrown verification metadata is terminal and diagnostics exclude credentials | Pass | 70.6 |
| `scripts/youtube-transport.regression.test.cjs:618` | rate limiting stops without trying another client or recreating the session | Pass | 64.3 |
| `scripts/youtube-transport.regression.test.cjs:626` | missing and incompatible sources produce separate format errors without media requests | Pass | 97.7 |
| `scripts/youtube-transport.regression.test.cjs:637` | missing and wrong video details never reach format selection or the decoder | Pass | 94.5 |
| `scripts/youtube-transport.regression.test.cjs:646` | empty decipher output is rejected before media fetch | Pass | 41.0 |
| `scripts/youtube-transport.regression.test.cjs:655` | successful extraction uses chooseFormat without emitting console diagnostics | Pass | 48.4 |
| `scripts/youtube-transport.regression.test.cjs:666` | a persistent timeout has one retry and cancellation interrupts recovery delay | Pass | 109.0 |
| `scripts/youtube-transport.regression.test.cjs:680` | home keeps upstream shelf titles and preserves linked playlist publisher identity | Pass | 72.3 |
| `scripts/youtube-transport.regression.test.cjs:695` | home expands real playlist shelves by one continuation without loading any audio streams | Pass | 115.1 |
| `scripts/youtube-transport.regression.test.cjs:709` | home continuation failure preserves the usable first page | Pass | 65.4 |
| `scripts/youtube-transport.regression.test.cjs:722` | Explore retains album identity without loading the audio player | Pass | 55.2 |
| `scripts/youtube-transport.regression.test.cjs:740` | first-page home rows are delivered while continuation is still pending | Pass | 56.7 |
| `scripts/youtube-transport.regression.test.cjs:750` | search requests only its selected category, preserving album server order and IDs | Pass | 51.8 |
| `scripts/youtube-transport.regression.test.cjs:763` | search surfaces a selected-category failure while preserving other successful categories | Pass | 50.5 |
| `scripts/youtube-transport.regression.test.cjs:773` | song search retains available YouTube play counts without guessing missing counts | Pass | 113.9 |
| `scripts/youtube-transport.regression.test.cjs:787` | audio selection skips DRC, dubbed tracks, and HE-AAC when clean AAC-LC or Opus is available | Pass | 44.5 |
| `scripts/yuma-lyrics.regression.test.cjs:16` | a delayed frame advances by real media elapsed time instead of accumulating lag | Pass | 1.0 |
| `scripts/yuma-lyrics.regression.test.cjs:22` | missing native samples cannot advance lyrics indefinitely beyond playback | Pass | 0.2 |
| `scripts/yuma-lyrics.regression.test.cjs:28` | a word sweeps continuously between its real start and end, then fades on line exit | Pass | 0.5 |
| `scripts/yuma-lyrics.regression.test.cjs:38` | document mapping retains overlapping vocals and syllable groups without synthetic word sync | Pass | 0.9 |
| `scripts/yuma-lyrics.regression.test.cjs:54` | instrumental dots start at the actual vocal end and never interrupt a held word | Pass | 0.2 |
| `scripts/yuma-lyrics.regression.test.cjs:65` | plain lyrics remain untimed | Pass | 0.1 |
