# Mavrixfy native playback

Android uses Media3 ExoPlayer 1.11.2 and a MediaLibraryService. iOS uses
AVQueuePlayer (an AVPlayer subclass), AVAudioSession and MPRemoteCommandCenter.
Expo development builds and production builds use the same local Expo module.
The application uses Expo SDK 58 / React Native 0.88.

## Lock-screen and notification controls

- **Android** uses one Media3 `MediaLibraryService` for the lock screen, Quick Settings, and playback notification. Expo Audio's `enableBackgroundPlayback` option is off in the app config, so prebuild leaves out its playback service. Android Auto receives its own custom buttons through the same session. [Android media controls](https://developer.android.com/media/implement/surfaces/mobile) · [Media3 background playback](https://developer.android.com/media/media3/session/background-playback) · [Expo Audio configuration](https://docs.expo.dev/versions/v58.0.0/sdk/audio/#configuration-in-app-config)
- **iOS** uses the playback audio session, the Audio background mode, and `MPRemoteCommandCenter` for the lock screen and Control Center. Now Playing publishes position and playback rate on state changes so iOS advances the progress automatically. If a selected song still needs a streaming URL, iOS gives the existing resolver a finite background window. [Apple remote controls](https://developer.apple.com/documentation/mediaplayer/handling-external-player-events-notifications) · [Apple Now Playing elapsed time](https://developer.apple.com/documentation/mediaplayer/mpnowplayinginfopropertyelapsedplaybacktime) · [Apple background execution](https://developer.apple.com/documentation/uikit/extending-your-app-s-background-execution-time)
- **Previous** and **Next** select adjacent songs in the current queue. **Repeat All** wraps at the ends. The scrubber controls position within a song. The operating system renders and places the controls.

Rebuild the native app for each platform. On a device, queue three songs and
start the middle one. Lock the device while it plays and wait several seconds.
Press **Previous** and confirm the title, artwork, and audio change to the first
song. Press **Next**, then pause and resume. Repeat from Android Quick Settings
or iOS Control Center and check both ends of the queue with Repeat All off and on.
Also test advancing to a song whose stream has yet to resolve while locked.

Run the Android instrumentation tests from `android/` with
`./gradlew :mavrixfy-playback:connectedDebugAndroidTest` (Windows uses
`.\gradlew.bat`). On macOS run `bash scripts/test-ios-playback-engine.sh` from
the repository root.

## Playback logic follow-up, 2026-11-08

Android now advertises pending-source support. An unresolved queue occurrence
waits without attempting network I/O; native requests the shared resolver with
a unique token, selected index and position. Pause/Stop/new selection invalidate
stale requests. Queue edits refresh occurrence tokens, and a 45-second native
deadline stops an unresolved selection with an explicit retryable error. JS
recovers missed requests from foreground/startup snapshots. Older Android
binaries retain the prepared-source fallback. This still needs JS resolution
and does not promise indefinite playback while JS is suspended.

React bridge teardown detaches only its own emitter, preserving a newer bridge
and a service-owned engine. Saved state validates queue occurrences and position
and rejects old-account reads. Home/radio use up to four diverse recent seeds,
interleaved provider results, recording deduplication and soft artist diversity.
These are app policies; Google's private recommendation model was not recovered.

743 JavaScript regressions, TypeScript, changed-file lint and Android production
and instrumentation Kotlin compilation passed. Native tests cover pending-source automatic
advance, reorder, preserved queue replacement and bridge ownership in addition
to the earlier source-refresh cases. Android device execution remains pending.
See `outputs/youtube-music-9.44.52-rea/audio-review/research-applied.md`.

## Audio robustness review, 2026-11-07

HTTP headers now participate in Android media-source identity. Upcoming
same-URL header changes recreate the source; active-source refresh preserves
the selected index, position, play intent and shuffle order. Refreshing an
active source can rebuffer prepared successors, while retaining the same player.
Remote Stop followed by Play uses the shared idle/ended preparation logic.
Native queue mutations also update the persisted car-library queue.

The shared controller's End of queue timer now prevents new autoplay appends,
including requests already in flight, and suppresses native repeat until its
boundary is released. Existing logical successors continue; native Pause
finishes before repeat is restored at the tail. Minute-based sleep timers
remain JavaScript timers and are not guaranteed during JS suspension.

All 721 JavaScript regressions, TypeScript, changed-file lint, Android production
Kotlin and instrumentation Kotlin compilation passed. Six native regression
tests cover header refresh (including shuffle), remote Stop/Replay and queue
persistence. They were compiled but not run: no device was connected, and the
saved emulator's system image was missing. Rebuild the native Android client
and run the connected tests before treating these changes as device-verified.

`src/services/audio/NativePlaybackPlayer.ts` is the shared application API.
Normal player, StandBy, queue, lyrics and car controls delegate to this API.
Screen mounting, rotation and dismissal must never create or destroy a player.
Native owns decoding, its timeline, buffering and automatic queue advancement.
JavaScript owns song resolution, account preferences and queue business rules.

Media3 preloads five seconds of the next playlist item. AVQueuePlayer prepares
its queued items. JavaScript resolves the next signed streaming URL and
updates only upcoming items; it creates no extra playback decoder. Signed URLs
still require the resolver: indefinite background playback beyond already
resolved items is not guaranteed if iOS suspends JavaScript. Resolve streams
before placing playable items in the queue, and validate expiry/network errors.

## Development

Rebuild the native client after this migration. A Metro reload or OTA update
cannot install the module. The runtime version changed to prevent this bundle
from reaching older binaries.

The Android pending-source protocol uses runtime `3.5.0-35002-sdk58-native-player4`; the iOS
lock-screen repair uses `3.5.0-35001-sdk58-native-player3`. Rebuild both native clients when moving from
SDK 57; clearing Metro alone does not upgrade them.

- Android: `npm run android`, then `npm start` when reusing the installed client.
- iOS on macOS/Xcode: `npm run ios`; alternatively use the existing EAS
  development profile to build an iPhone client.
- `npm run start:expo-go` provides a preview with expo-audio, not production
  playback verification. Its module is initialized only when the preview API
  is used. A native build missing MavrixfyPlayback fails with a rebuild message.

Configuration plugins preserve the single Android media service, release
signing environment variables and native build settings across Expo prebuild.
The previous AudioAPI renderer and independent car media session were removed
from the application. Their old renderer tests use a historical text fixture;
they do not verify the new native engine.

## Feature limits and verification

Android Equalizer uses the device's available AudioFX bands, mapping the saved
15-band curve to supported frequencies. Availability and resulting response
depend on the device. AVPlayer does not supply built-in EQ; iOS preferences
remain saved, but processing is disabled. Adding iOS EQ requires a separately
verified compatible processing implementation.

Native notification/lock-screen queue transport operates on the prepared native
queue. Android Auto can now start its MediaLibraryService without a phone
Activity or React bridge. It restores the last account's published library and
prepared sources from private app storage, and offers native public browse,
search, voice selection and playback resumption for a fresh installation.
The host config plugin supplies the production API URL; browse requests have an
eight-second deadline and selections an 8.5-second deadline. Native public
streams respect the last synced streaming-quality and Data Saver preferences.

With the phone's car listeners registered, personal-library selections continue
through the shared JavaScript resolver. Without them, unexpired prepared audio
is reused, or the native catalog resolves an exact title/artist/duration match.
Tracks without a valid source or matching recording report unavailability;
provider verification is not bypassed. Like actions require the phone's account
client and are not advertised on a cold connection. Native shuffle and repeat
remain available. Account changes discard prepared sources and resume state.

Run `npm test` and `npm run typecheck`. Native bridge regression tests are
mock-based. For actual Android decoder/foreground-service tests, connect an
Android device or emulator, then run from `android`:

```
gradlew.bat :mavrixfy-playback:connectedDebugAndroidTest
```

Instrumentation covers two complete generated audio files with automatic Next
while backgrounded, pause/seek/reorder/resume, named platform media-button
commands, and transient audio-focus loss/gain with explicit-pause protection.
It does not prove remote
stream reliability or audible physical-device output. Before release, compile
and exercise iOS on Xcode/iPhone and verify real streams, airplane mode,
screen lock, rotation/StandBy, headset disconnect, calls, Bluetooth, car
commands and explicit Pause during stream resolution on both platforms.

Official implementation references:

- https://developer.android.com/media/media3/exoplayer
- https://developer.android.com/media/media3/session/background-playback
- https://developer.android.com/media/media3/exoplayer/preloading-playlist
- https://developer.apple.com/documentation/avfoundation/avqueueplayer
- https://developer.apple.com/documentation/avfaudio/avaudiosession
- https://docs.expo.dev/develop/development-builds/introduction/

## Verification on 2026-10-12

- 514 JavaScript regression tests passed; TypeScript and changed playback-code
  lint passed. Historical renderer fixtures are included in that test count.
- Android arm64 release APK built and its signature verified. Autolinking
  includes MavrixfyPlaybackModule; the merged manifest disables the old
  expo-audio media service. The build still reports upstream R8 Kotlin metadata
  warnings; these were not hidden by disabling optimization.
- Both native Android emulator instrumentation tests passed, including two
  generated eight-second WAV files completed in order while backgrounded.
  These verify local native decoding/queue transport, not real-song streaming.
- The iOS production JavaScript bundle exported. Native Swift compilation,
  iPhone audio/session behavior and iOS EQ support remain unverified/unsupported
  as described above. This is a migration test candidate, not a certification
  that every production-device scenario has passed.

## Physical Android verification on 2026-10-12

USB device: vivo 1901, Android 11, arm64. Installed the rebuilt APK without
clearing application data. JavaScript regression coverage now totals 515
passing tests; TypeScript and changed-code lint pass.

Device testing uncovered and fixed three migration defects:

- Optional `undefined` fields in nested song metadata were rejected by Expo's
  Kotlin Object converter. Commands now send JSON-compatible payloads.
- The portrait bottom sheet could mount into the outgoing landscape viewport
  during StandBy exit. Its mounting now waits for the measured portrait layout,
  leaving native sheet sizing intact.
- Direct JavaScript player commands did not bind a MediaController, so the
  session was never implicitly added to its service. `addSession` now registers
  it explicitly for Media3 foreground-service and notification handling.

Both native phone tests passed again with an added assertion that the service
is foreground before backgrounding the player. Real streaming tests completed
Jeena Jeena (3:48) and Iktara (4:14), including automatic Next in StandBy and
while backgrounded/screen locked. Also exercised all three StandBy styles,
Queue/Lyrics/Back, Pause/Resume/Next/Previous, seek and portrait restoration.
The final APK reports `isForeground=true` and displays the native media
notification; its actual Pause, Play and Next controls passed.

One failure remains outside these passing paths: ADB anonymous media-key
dispatch on this Android 11 device crashed Media3's legacy controller with
`packageName should be nonempty`. The matching upstream issue remains open:
https://github.com/androidx/media/issues/3214 . No reflection shim, catch-all
crash handler or unverified dependency fork was added. Bluetooth/headset/call
behavior needs further physical testing; successful notification controls do
not establish that every external controller is safe.

A 60-second locked/background capture is in `outputs/performance/`.
`dumpsys cpuinfo` reported an older foreground sampling window on this device,
so its repeated CPU figures cannot establish current background CPU usage.
USB charging also prevents a meaningful battery-drain conclusion.

## External-controller verification on 2026-10-12

All four native instrumentation tests passed on the vivo Android 11 phone.
Named platform media-button Pause/Play/Next/headset-hook commands passed via
the application's own MediaBrowser session token. Simulated transient audio
focus paused and resumed playback; explicit user Pause during the interruption
prevented automatic resume. This is not a real incoming-call test.

boAt Rockerz 400 Bluetooth audio output was confirmed by the user and the
device's A2DP route. Physical headset transport results remain inconclusive:
another audio application was active during those checks.

Google's Android Auto Desktop Head Unit connected over the phone's head-unit
server and ADB port 5277. DHU checks passed for Pause/Resume, Next/Previous,
automatic track advance, Queue/Recently Played browsing and song selection,
and Liked Songs browsing. Selecting "Tu Meri Main Tera Main Tera Tu Meri"
outside the previous queue reached playing state. However, selecting "Apna
Bana Le" failed on retry: DHU displayed "Could not load your selection" and
the native session became stopped with empty metadata. A later retry of the
previously successful "Tu Meri" selection also ended stopped. This exposed a
race in the old `onAddMediaItems` callback: it emitted an asynchronous JavaScript
selection and immediately returned an empty list, allowing Media3 to clear the
shared controller's queue.
The selected tracks reached native playing state with advancing position;
title/artwork updates were observed after settling. The native service stayed
foreground and the application process remained alive. These checks do not
establish physical car audio, cold-start catalog availability, voice search,
or safety of anonymous ADB media-key dispatch (the upstream crash above).
Local screenshots and native-state/log captures are under `outputs/dhu-*`
and `outputs/android-auto-*`.

The fix uses `onSetMediaItems` with a pending `ListenableFuture`. The shared
controller completes its normal selection before acknowledging the request;
Media3 then receives the populated native playlist and current start position.
Unavailable selections fail the future instead of returning an empty playlist.
Request IDs reject stale acknowledgements, new selections supersede old ones,
and explicit Pause/Stop/reset, service destruction and a 30-second deadline
settle pending requests. No second audio engine or resolver was introduced.

All five physical-phone native instrumentation tests passed, including a new
legacy MediaBrowser/MediaController test with delayed selection, repeated
switching, unavailable media and Pause cancellation. TypeScript, changed-code
lint and all 515 JavaScript regression tests passed; the updated car-bridge test
also passed. The rebuilt APK was installed preserving app data. DHU selected
"Apna Bana Le", switched to "Tu Meri", and selected "Apna Bana Le" again; all
reached playing state with advancing position. The repeated "Apna" playback
reached 3:33 before an intentional DHU Pause. Foreground service and app process
remained alive, with no application crash/playback failure in the captured logs.
DHU Resume and Next subsequently passed. "Saiyaara" played to completion and
automatically advanced to "Naal Nachna" without touch; the next track reached
native playing state with an advancing position.
Native runtime version is now `3.3.0-33002-native-player2` to prevent an older
OTA JavaScript bundle from running with the new acknowledgement contract.
Expo regenerated the Android runtime resource from app config. The final
runtime-2 release APK built successfully, its signature/runtime resource were
verified, and it was installed without clearing app data. A fresh DHU selection
of "Apna Bana Le" reached playing state at 21 seconds with `error=null` and
`isForeground=true`; final app logs had no matching crash/playback failure.

## USB iPhone investigation on 2026-10-12

Connected an iPhone running iOS 27.0.1 using the existing trusted USB pairing.
Read-only checks verified the installed 3.3.0/33002 sideloaded app, audio
background mode and a successful `native-player2` embedded-update launch.
The user reproduced the "Salaam India" playback failure. Live Mavrixfy
AVFoundation logs included `NSURLErrorDomain -1001` (timeout) and `-1002`
(unsupported URL). The crash-report service returned no Mavrixfy crash reports.
Other media processes were also active; their audio/logs are not app test passes.

Source inspection found that iOS eagerly inserted the entire remaining logical
playlist into AVQueuePlayer, including synthetic unresolved URLs. Saved queues
contained 43–214 songs. The source fix limits inserted assets to the current
song and two resolved successors, replenishes that window on native transitions
and maps item identities to logical indices. Unresolved placeholders are no
longer sent to AVFoundation. Explicit Retry recreates a failed item. Item errors
now retain native/underlying error codes and log error-domain/code diagnostics
without logging stream URLs or headers. Duplicate notifications for the same
failed item are suppressed. This addresses confirmed unsafe loading behavior;
it does not prove that every reported timeout was caused by queue pressure.

USB logs also reported UIKit rejecting the legacy UIDevice orientation setter.
`patches/expo-screen-orientation+58.0.3.patch` removes that unsupported setter
and updates supported orientations before requesting scene geometry. SDK 58
requires iOS 16.4 or later, so the legacy fallback is no longer needed.

TypeScript and all 515 JavaScript regressions passed. Swift compilation and the
new native behavior have NOT been verified on the phone: Windows lacks Xcode,
and the device's screenshot/developer service returned `InvalidService`.
Rebuild the unsigned IPA on the macOS CI runner, re-sign/install it, then retest
the reproduced failures, long queues, consecutive complete songs, native Next,
Pause/Resume, seek, repeat, background/lock, interruptions and StandBy rotation.
The installed iPhone app remains the previous native binary until that rebuild.

## Follow-up code verification on 2026-10-12

Reviewed the shared playback/event controller, native queue/transport handling,
StandBy activation/orientation/layout and the iOS workflow/config/patch inputs.
StandBy uses the shared playback actions and does not own a separate decoder or
pause/resume lifecycle on entry/exit.

Additional fixes from this review:

- iOS upcoming-window updates preserve the active interruption's resume token
  when retaining the current item. Actual source changes still invalidate it.
- Repeat completion checks the item, selection revision, interruption and play
  intent before resuming. Seek ignores cancelled/outgoing-item completions.
- An unresolved iOS successor requests resolution from the shared controller
  rather than failing an unsupported placeholder. It does not clear the
  end-of-stack timer or override explicit Pause/a pending selection.
- Android cancelled browse futures clear their stored request before notifying
  listeners; remote `setPlayWhenReady(false)` also cancels pending selection.
- Removed two unused player imports and corrected one array-type lint warning.

Final checks: all 517 JavaScript regressions passed (including two new unresolved
successor flow tests), TypeScript passed, full-app lint returned zero errors and
10 remaining require-import warnings, and Android module/test Kotlin compilation
passed. Workflow YAML, dependency lock consistency and installed orientation
patch checks passed. A Swift grammar parser reported no syntax errors in the
playback module or patched orientation source; this is NOT Swift type checking
or an Xcode build. Updated iOS compilation and real-device
playback/rotation/interruptions remain required after rebuilding the IPA.

## iOS repeated-first-song correction

The reported symptom was selecting a second song while the first song's audio
played again. Inspecting the installed Expo SDK's conversion source found a
platform-specific command bug: `DynamicDictionaryType` hydrates `[String: Any]`
through `DynamicRawType<Any>`, and `JavaScriptValue.getAny()` returns `Double`
for JS numbers. The player read `args["index"] as? Int ?? 0` and `args["to"] as?
Int. A supplied nonzero JS index could therefore fail its cast and select zero;
upcoming-track updates and queue moves were affected by the same conversion.
Android already converts through `Number.toInt()` and does not have this cast.

`PlaybackCommandValues.index` now accepts bridged numeric values, converts exact
finite integers, and rejects booleans/fractions/invalid values instead of
silently choosing the first song. Both `index` and `to` use that conversion.
Removed the duplicate stored AVPlayerItem array; AVQueuePlayer's own `items()`
is the native queue source, with the logical item-index map retained. This is
still one Apple AVQueuePlayer/AVAudioSession/MPRemoteCommandCenter implementation.
No Android engine changes were made for this reported iOS symptom.

The macOS workflow now compiles and runs the actual Foundation conversion helper
with `scripts/ios-playback-command-values.test.swift` before iOS prebuild. That
test reproduces Expo's Double dictionary values, checks indices 0–213, queue-move
indices, NSNumber/native integer inputs and invalid inputs. Windows syntax/YAML
checks, TypeScript and 517 JS regressions pass. The new Swift test and AVFoundation
behavior still require macOS CI execution and an updated signed IPA on the phone.
Pushing only older changes or applying a JS OTA cannot replace the installed
native implementation; include the new Swift helper and CI test in the rebuild.

## Latest local verification on 2026-10-12

The Medium_Phone Android emulator (x86_64, Android 17) ran all five native
instrumentation tests successfully. Added assertions verify native progress
advances on both complete eight-second audio fixtures, stays stable while
paused, and advances after resuming. The same suite covers automatic Next with
the activity backgrounded, foreground service ownership, named media-key
Play/Pause/manual Next, seek/reorder, simulated transient audio focus, and
asynchronous browse selection/cancellation. Results are in
`android/build/reports/androidTests/connected/debug/index.html` relative to this
module, with the invocation log at the repository's
`outputs/final-playback-native-tests.log`.

Full-app TypeScript and 517 JavaScript regressions passed; lint has zero errors
and ten existing require-import warnings. These checks exercise native decoder
state and shared controller logic, not audible remote-song playback or visual
progress-bar/StandBy rotation on a physical device. The emulator used no audio
output. No physical Android target was connected for this run.

The USB iPhone still has the earlier native binary. Windows has no Xcode/Swift
compiler, so the new Foundation helper test and full iOS build await macOS CI,
followed by installation and physical playback tests. Production readiness
remains unverified until that completes, along with actual headset/call and
network interruption coverage. The previously observed anonymous ADB media-key
crash remains an upstream Media3 issue; named controller tests do not cover it.

The native player uses Apple's AVQueuePlayer and Android's Media3 service APIs,
but iOS header-dependent streams still use the undocumented
`AVURLAssetHTTPHeaderFieldsKey` option. That path cannot be described as entirely
documented Apple API and requires explicit stream/device compatibility testing.

## Seek/progress follow-up on 2026-10-12

The shared seek command previously multiplied the slider ratio by the raw native
duration, while the displayed timeline preferred the resolved stream duration.
The native flow now uses the decoder's valid duration for both seek and display;
stream metadata is a missing-duration fallback. Expo preview retains its
existing stream-timeline normalization.
Native/Expo progress and foreground reconciliation install the incoming duration
before its position, avoiding an irreversible clamp to the previous duration.
Now Playing metadata is published by the native player. The iOS seek requests
zero tolerance through AVPlayer's documented precise-seek overload; this can
increase decoding delay and still needs an updated native build/device test.

All 520 JavaScript regressions pass, including native/Expo seek at 50% and 100%
with conflicting duration estimates and position updates beyond an older
duration. TypeScript passes; lint has zero errors and ten require-import
warnings. USB iPhone connection and installed app metadata were verified, but
syslog did not expose the actual seek position. Audible seek correctness and the
new Swift overload are not device-verified; Swift syntax parsing is not an
Xcode compilation. The reported remaining visual issues need a specific
reproduction before being considered fixed.

## Playback connection review

Compared the reference LastWave-Native `MusicPlayer.effectiveDuration` and
duration ownership logic with the shared controller, native adapters,
startup/foreground reconciliation, queue mutation lane, stream preparation,
quality changes, normal player and StandBy actions. LastWave is an Android
reference, not evidence of iOS behavior. Its valid player duration takes priority
over metadata; metadata is an item-scoped startup fallback.

Removed the JS lock-screen duration publishing path and duplicate native remote
Play/Pause/Stop echoes. Native transport events reconcile intent; an absent or
mismatched restored native source still uses the shared resolver. iOS Now
Playing reads the native duration, falling back to current track metadata only
while AVPlayer duration is unavailable. Native progress and seek no longer
force a resolver duration over an established decoder clock.

Startup and foreground reconciliation now read one existing bridge snapshot for
queue, active index, state and progress, instead of combining separate native
reads that could straddle automatic Next. No additional decoder, playback
timer, transport bridge or native dependency was added. The UI sends shared
actions and observes playback; StandBy does not own an audio engine.

This follows Android's documented Player/MediaSession service ownership and
Apple's AVPlayer time observation model:
- https://developer.android.com/media/media3/session/player
- https://developer.apple.com/documentation/avfoundation/monitoring-playback-progress-in-your-app

Updated regressions cover native clock priority, unknown-duration fallback,
non-echoing remote transport and atomic foreground reconciliation. Physical
iOS build/playback/seek/rotation validation remains required; this code review
does not certify all UI flows or production readiness. Stream resolution still
runs in the shared JS controller; unresolved background successors therefore
remain dependent on that controller being able to execute. A fully native
resolver or server-resolved queue would be a separate architectural migration,
not something provided by AVPlayer or Media3 alone.

## USB duration investigation

The connected iPhone's newest saved playback state identified the user-confirmed
song as `youtube_Jf6_O8NmZ08` (Dhurandhar The Mega Mix Mashup), with catalog and
selected-stream duration both 338.848 seconds. The reported approximately
eleven-minute display does not match that metadata. USB syslog showed playback
activity but did not expose this item's AVPlayer duration, so the source of the
long value is not yet device-proven. Screenshot service returned InvalidService;
screen inspection/operation was unavailable through that service.

AVURLAsset now requests `AVURLAssetPreferPreciseDurationAndTimingKey: true`,
instead of accepting the default approximate timing preference. Precision can
increase preparation time and does not prove this particular stream is fixed.
An item readiness log records item/stream/catalog durations and media ID, with
no signed URL or headers, so the updated IPA can show which value disagrees.
Swift grammar and diff whitespace checks pass; Xcode compilation, duration
comparison and physical seek/playback verification remain outstanding.

## Recording: stale song UI during playback

Decoded the supplied 18.75-second recording. Sampled frames retain Bandhu 2.0
artwork/title and a 6:11 total while seeking from approximately 3:04 to 1:31,
then 5:22. The user reports that different audio plays under this unchanged UI;
the audio identity was not independently verified from the frames.

Found a reproducible shared-controller gap: pending selection could discard its
only matching active-track event; progress for the advanced native index was
then rejected against the old UI index. Matching selection events now reconcile
the requested song. Native progress/seek events include media ID. A mismatched
progress owner is confirmed against one native snapshot before reconciling the
UI and timeline, so stale outgoing ticks cannot revert a newer selection.
Removed mutation of catalog song duration from native progress. iOS periodic
progress obtains its owner from the actual AVPlayerItem mapping, reconciling a
changed current item before publishing its timeline.

529 JavaScript regressions, TypeScript and Android native/test Kotlin compilation
passed; lint has zero errors and ten existing warnings. Swift grammar parsing
passed, not Xcode compilation. The USB iPhone was no longer connected during
this follow-up. Updated native builds and repetition of the recording's
seek/automatic transition sequence remain required for device verification.

## 52 Bars silent-tail investigation

The supplied lock-screen screenshot shows 5:41 elapsed plus 1:27 remaining:
7:08 total, exactly twice the official audio's 3:34. The app's real resolver
returned 214.024 seconds for official audio ID `6y9_c5Qavhs`, selecting VISIONOS
itag 139, HE-AAC (`mp4a.40.5`), approximately 50 kb/s. A complete local download
and decode measured 214.024399 seconds of container/track time and 214.060045
seconds of decoded audio, with 44.1 kHz output. The file itself does not contain
428 seconds of audio. These observations make the native HE-AAC timing path a
strong suspect; they do not establish the exact AVFoundation defect without a
device-side comparison.

The iOS direct-file resolver now accepts AAC-LC (`mp4a.40.2`) audio formats.
This changes source compatibility, not displayed duration or an artificial
end-of-song timer. The same live resolver probe now selects itag 140 at about
131 kb/s with 214.024 seconds; container inspection reports AAC-LC, 44.1 kHz,
214.024399 seconds. Android's quality selection and muted video formats are
unaffected. iOS low quality now selects the lowest available AAC-LC tier, so
this test used more bandwidth than the former approximately 50 kb/s HE-AAC.
If a client offers no AAC-LC format, normal client failover continues.

530 regressions, TypeScript and zero-error lint passed (ten existing warnings).
The iPhone was unavailable to USB tools (`NoDeviceConnectedError`), so the new
format has not been played through AVPlayer to completion on that phone.
Re-test full playback, seek, automatic Next and lock-screen timing on the
updated app before considering the silent-tail symptom resolved.

## Native iOS timeline boundary

The official `Subha Hone Na De` video (`Y7G-tYRzwYY`) resolves through the
actual iOS transport to 271.557 seconds, AAC-LC (`mp4a.40.2`), about 131 kb/s.
The supplied IPA screenshot shows 9:03, approximately twice that timeline.
Expo preview already uses resolved-stream timing and has a decoder-overrun
recovery; the native IPA previously used raw `AVPlayerItem.duration` alone.

Native items now set Apple's `forwardPlaybackEndTime` from the selected
stream's finite positive `playbackDurationSeconds` before enqueueing. Asset
tracks and duration are loaded before readiness. The same effective native
boundary supplies snapshots, progress, seek limits and Now Playing metadata.
Apple's raw item duration excludes this boundary, so the effective duration
is calculated once in `PlaybackTimeline`. Catalog duration never sets an end
boundary or native seek limit. Local/unknown-duration sources retain the
default native EOF. Updating metadata or preserving the current item updates
its boundary without restarting playback. Android and Expo are unchanged.

The macOS workflow now compiles a real AVFoundation regression using local
PCM assets: native boundary EOF/automatic Next, pause/resume, seek on the
successor, and invalid/unknown durations. This test has not run on Windows;
Swift grammar parsing is not native compilation. 530 JavaScript regressions
and TypeScript passed locally. USB diagnostics currently report no connected
iPhone. A new signed IPA and device testing remain required to confirm the
timing fix and check that complete audio plays before automatic Next.

Release packaging runs `verifyReleaseSigning` and requires all four `MAVRIXFY_UPLOAD_*` values. Missing credentials or the Android debug keystore stop release packaging. Debug development builds keep their normal signing configuration.

## Android Auto cold-start verification on 2026-10-27

Android 17 x86_64 emulator with 16 KB pages: all 14 native instrumentation
tests passed. New coverage connects through the platform MediaBrowser without
an Activity or React bridge, browses a fresh installation and a persisted
library, plays a real remote stream, resolves voice selections, cancels a
pending selection on Pause, and resumes after the service is recreated.
The live browse/play/search/cancel flow also passed three isolated repeat runs.
Repository tests cover account isolation, expired URLs, preview rejection,
exact recording matching, headers, saved quality and Data Saver.

All 680 JavaScript regressions, TypeScript and changed TypeScript lint passed.
Release Kotlin compilation and the merged release manifest passed verification:
version code 35002, one native media service with modern and legacy browser
discovery, Android Auto metadata and all eight optional hardware declarations.

Physical follow-up used a USB-connected vivo 1901 on Android 11 with Google's
Desktop Head Unit and the phone's Android Auto head unit server. All 15 native
instrumentation tests passed, including live online browsing and playback.
The standalone, optimized QA APK was installed in place without clearing app
data; phone playback does not require Metro.

DHU verification passed fresh native browsing, Hindi and English song lists,
selection, audible playback (confirmed by the user), Pause/Resume, Next,
Previous, queue selection and automatic advancement. Opening the phone app
keeps the selected song, artwork and playback state synchronized with the car.
Testing exposed a single-item queue restoration bug and a warm phone/car
selection mismatch; both were repaired and retested on the final QA build.

After stopping DHU and reinstalling the identical signed QA APK in place to
terminate the app process, the phone stayed on its launcher. Reconnecting DHU
and pressing Play restored Ride It from its saved position (about 28 seconds)
and retained all 30 queued songs. Next and Previous selected the expected
tracks with the full queue intact. Playback was paused after verification.
Artifacts are under `outputs/physical-auto-35002/`; the QA APK is
`Mavrixfy-3.5.0-35002-car-qa.apk`. This APK uses local QA signing and is not the
Play upload bundle. Actual vehicle hardware and Google Assistant speech
recognition were not tested; native search selection was tested. These results
do not establish Google Play approval.

This repair requires a new native AAB; an OTA update cannot repair version
35001's service. Build with `npm run build:playstore:aab`, replace the rejected
bundle on every affected Play track and submit the changes for review.

## iOS lock-screen selection repair on 2026-10-27

The iOS engine now lives in `ios/NativePlayback.swift`; the Expo module is only
its bridge. Snapshot reads and mutations reconcile AVQueuePlayer's actual
current item before interpreting a queue index. This prevents an upcoming URL
update, arriving before KVO delivery, from relabeling the new audio with the
previous song's metadata. Repeated KVO/snapshot reads no longer publish duplicate
active selections. Now Playing includes content identity and logical queue
position/count, and refreshes Next immediately when repeat or the queue changes.

iOS retains unresolved playlist entries in its logical queue, keeping Next
available. Prepared lock-screen selections stay native; unresolved or expired
sources use the shared resolver. Rapid commands during resolution use the latest
requested song, and Play cannot resume the outgoing source while resolution is
pending. EOF continuation waits until AVQueuePlayer removes the ended item.
Already prepared repeat-all playback still wraps without JavaScript.

Quality changes now conditionally update the native active occurrence, retaining
its live clock and queue instead of replacing the full queue. Native track-ID
and active-index checks reject stale updates after Next or reorder on both
platforms. Source warming preserves downloaded files, including when a download
is prepared while a remote resolution is pending. Old progress snapshots cannot
revert a newer selection. Removed the
unimplemented CarPlay bridge facade, its unreachable effect and unused liked-song
ref; Android Auto remains implemented by the existing native media service.
Artwork carousel selection now requires an actual user drag. Programmatic
alignment after lock-screen Next cannot select another song, and rapid user
swipes no longer lose playback commands to an arbitrary cooldown.

Regression coverage includes rapid lock-screen Next, unknown IDs, duplicate
occurrences, delayed progress, stale quality/preloads, account changes and
repeat-all resolution and artwork gesture ownership. All 700 JavaScript tests,
TypeScript and repository-wide
lint passed. Android 17 emulator instrumentation passed 15 tests; the optional
online car test was skipped (16 declared tests, zero failures). The macOS
workflow now runs the production engine against
local PCM assets on an iOS simulator via `scripts/test-ios-playback-engine.sh`.
Windows Swift grammar checks passed; they do not replace Xcode compilation.
The new simulator harness and a physical iPhone lock-screen session still need
to run on macOS/the rebuilt iOS client. Background continuation still depends
on JavaScript when an upcoming source has not been resolved.

The repair follows Apple's AVPlayer current-item observation and remote-command
model: https://developer.apple.com/documentation/avfoundation/avplayer/currentitem
and https://developer.apple.com/documentation/mediaplayer/mpremotecommandcenter.
iOS build 35001 requires a new native IPA; do not deliver it to player2 binaries
as an OTA-only repair.

### Audio details, Original sound and history

Tap the player's status/quality text to open Audio details. It separates catalog
identity from the selected audio URL's origin, source-reported quality from
native player measurements, and source sample rate from iOS output sample rate.
It never displays signed URLs or credentials. Unknown values stay unknown;
backend responses without a reported bitrate no longer default to 320 kbps.
Older native clients can still open the panel, but cannot report native fields.

Profile → Playback → Original sound bypasses Mavrixfy EQ and compression without
deleting saved presets or changing volume. Turning it off restores those effects
on supported Android devices. iOS currently has no EQ/compressor implementation;
its EQ controls are disabled and explain that limitation. Device/Bluetooth
processing and source encoding are not changed by Original sound.

Downloaded Songs rows show stored source bitrate/codec; legacy records show
Quality unknown. This does not re-download or upgrade existing files.
Home → Recently Played → See all and Profile → Listening History open a searchable
list of saved recent songs. Search accepts title, artist and local YYYY-MM-DD
dates, with 7/30-day filters. This is the existing latest-play-per-song history
(up to 30 entries), not a full historical event log. Account generation checks
prevent a delayed read from showing another signed-in account's history.

Native runtime IDs now end in `audio-details1` on Android and iOS. Rebuild the
APK/IPA; these native additions must not be shipped to older runtimes as an OTA.
Android compilation and the emulator Original sound/format test passed. iOS
Xcode compilation and device listening still require macOS and a rebuilt client.
