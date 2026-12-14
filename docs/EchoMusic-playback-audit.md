# EchoMusic and Mavrixfy playback audit

## Scope and verification

EchoMusic 1.4.11, version code 172, package `echo.music.iad1tya`, minimum Android SDK 26 and target SDK 36. APK SHA-256 is `9d61c66bbd4a6caf298d178580fd6d835f5a1e2ab356d8248d2c5efe0265fcff`. Android's `apksigner` verified the APK's v2 signature with one signer. This establishes package integrity against the included signing key. Publisher provenance was outside the signature check.

REA and headless JADX inspected the manifest and inventoried 15,064 classes. This audit traces playback code through the service, format resolver, cache, preloader, error handlers, and audio output. Some obfuscated methods required direct smali inspection. The companion REA bundle retains 117 observations with decompiled Java, smali, method descriptors, linking evidence, and provider limitations. These are shipped-build observations. An original project, obfuscation map, and full native source are unavailable. No Android device was attached. Playback, throughput, battery use, actual delivered bitrate, and USB output were unmeasured.

## How EchoMusic chooses and plays a source

1. The manifest declares a Media3 `MusicService` as a foreground media-playback service. It also declares separate Media3 download and audio-export services. `MusicService.onCreate` builds an ExoPlayer, attaches listeners, creates a media library session, and registers audio focus and output-device callbacks. A task-removal preference governs whether playback is stopped when the app task is dismissed. Queue and player state have a persistence path.
2. ExoPlayer queries a resolving data source when it needs an item. `a5.e.c` inspects the item identity, download cache coverage, existing stream information, and quality preference. The local-file branch checks that the file can be opened. The downloaded-source branch checks cached byte coverage. A remote item reaches `nk.a4.invokeSuspend`, which includes Jellyfin, Subsonic, add-on, and YouTube resolution branches.
3. `MusicService.a0` returns Low with data saver enabled. Otherwise it checks whether Android marks the active network metered and chooses the matching saved preference. Its observed defaults are Lossless on an unmetered network and Medium on a metered network. Downloads have a separate preference. The enum exposes Auto, Low, Medium, High, Lossless, and Opus. The enum's numeric preferences include 64 kbps for Low, 160 for Medium and Opus, and 320 for High.
4. A lossless eligibility check used by the resolver accepts explicit Lossless. For the other modes that use the check, it requires a reported bandwidth estimate of at least 3 Mbps and blocks eligibility for five minutes after a recorded lossless stall. This is source selection around streaming conditions. The observed branch does not establish continuous adaptive bitrate switching within a song.
5. The YouTube resolver uses quality bands around 64 and 160 kbps, with higher requests using a higher band. Its wrapper caps numeric requests at 320 and records provider-returned bitrate, MIME type, and codec. The returned metadata can include defaults such as 48 kHz and two channels when provider metadata is incomplete. The chosen encoding and bitrate depend on the particular stream. The inspected playback branch explicitly rejects a SABR-only result. An APK asset or class name mentioning SABR does not establish a working SABR playback path.
6. The separate add-on and personal-library branches can describe FLAC or other audio formats. The Lossless UI mode includes a YouTube fallback. That setting, an extension, a displayed codec label, and USB DAC support each establish different things. None is a measurement of a particular stream or proof of bit-perfect playback.

## Buffering, caching, and recovery

| Behavior | EchoMusic shipped APK | Current Mavrixfy repo |
| --- | --- | --- |
| Android load control | 150 ms initial playback threshold, 500 ms after rebuffer, and 360 s for both configured forward buffer duration bounds. A target-byte limit also participates in load control. | Media3 1.9.0 with 350 ms initial, 900 ms after rebuffer, 15–50 s forward buffer, and 15 s retained back buffer. |
| Persistent audio bytes | Separate download and streaming caches. The streaming cache reads a configurable maximum with a default setting of 1,024 MiB. Resolver logic checks available byte ranges and prefers a complete download. | A 150 MiB streaming LRU, with offline downloads handled separately. Streaming cache identity includes the exact resolved URL and sorted request headers. |
| Preload and queue | A preference controls the number of future items to preload. The scheduler walks the current playback order, excludes the current item, and cancels older preload work when it replaces the plan. An observed remote prefetch branch reads up to 8 MiB. Playlist continuation can begin with five items remaining. | Android can prefetch 1.5 MiB and 768 KiB for the next two resolved sources. The JS bridge proactively resolves the immediate next unresolved YouTube track. iOS keeps the current item and up to two already-resolved successors in an AVQueuePlayer. |
| Source consistency | Stream entries carry an expiry and source metadata. Resolution uses a track/quality key family and checks generation values. Invalidating a source advances its generation and clears matching cached URL entries. A stale background result cannot populate the current entry. | In-flight resolutions deduplicate by song, quality, and provider preference. Signed URLs have a 120 s expiry margin. Network changes clear the URL cache. The native handoff checks track, queue revision, and request tokens before it applies a replacement. |
| Recovery | Error branches include per-track counters, source/cache invalidation, replacement of pending retry work, and a delayed retry branch with a 3 s step. An optional auto-skip policy is off by default in the inspected handler. Ready state clears recovery state for the active track. | Android can request up to two position-preserving native source refreshes for recognized failures or early EOF. Shared logic has a 30 s stall watchdog. An eligible startup attempt can consume a 28 s initial budget, a 1.2 s delay, then a 15 s retry. These are configured limits. |
| DSP and device output | The service configures DSP including saved parametric EQ, with a separate native USB audio driver and DAC capability types. The APK also contains FFmpeg libraries. The audit did not establish that FFmpeg decodes the ordinary streaming path. | Native Media3 on Android and AVQueuePlayer on iOS. The direct YouTube path accepts AAC or Opus on Android and selects AAC-LC on iOS. iOS reports estimated compressed bitrate and output sample rate separately. |

EchoMusic's low start threshold and long sustained buffer policy are concrete differences. A threshold is a readiness rule after a stream is available. It does not time the catalog lookup, CDN request, media decode, or device startup. Six minutes is a load-control duration target and does not guarantee that six minutes are already buffered or downloadable for every song.

## Findings that matter for Mavrixfy

- **Auto is a product decision today.** It chooses High or Medium based on entitlement. EchoMusic's useful comparison is the separate treatment of metered networks, a throughput-based eligibility check, and recovery from a recent stall. Those mechanisms can inform an original connection-aware policy.
- **Recording identity and transport quality need separate reporting.** The current Mavrixfy resolver prefers a matching JioSaavn source for eligible non-Low YouTube requests. Strict title, artist, version, and duration matching improves confidence. It still cannot prove identical media or masters. Preserve the user-visible provider and measured encoding when a fallback is used.
- **Signed-URL refresh can miss preloaded bytes.** Mavrixfy's exact URL/header key isolates different source data. Two signed URLs for an identical encoding may have different keys. A stable cache identity is worth evaluating only with provider, recording, encoding, and entitlement boundaries intact.
- **Evaluate preload and buffer settings together.** EchoMusic preloads more aggressively on the observed branch. Mavrixfy already has native byte warming and a separate next-item resolver. Measure tap-to-audio, next-track gap, rebuffer time, and bytes used before increasing buffer or preload limits.
- **Watch the full startup budget.** Mavrixfy has source, native recovery, and stall budgets at different layers. Measuring the time from tap to first audio will identify which layer dominates. The focused repo run passed 106 playback tests. Those tests exercise simulated scenarios and do not identify which app sounds better or starts faster on a phone.

No production playback code was changed for this audit.

## Mavrixfy source entry points

- Android player, Media3 load control and cache, preload, and error handling. [PlaybackEngine.kt](../modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackEngine.kt)
- iOS queue, audio session, and playback metrics. [NativePlayback.swift](../modules/mavrixfy-playback/ios/NativePlayback.swift)
- Quality and provider policy, bridge URL warmup, and strict recording match. [PlayerPlaybackResolver.ts](../src/services/audio/PlayerPlaybackResolver.ts) · [NativePlaybackPlayer.ts](../src/services/audio/NativePlaybackPlayer.ts) · [preferredJioSaavnStream.ts](../src/services/audio/preferredJioSaavnStream.ts)
- Format selection and URL lifetime handling. [SharedYouTubeTransport.ts](../src/services/youtube/SharedYouTubeTransport.ts) · [YouTubeMusic.ts](../src/services/youtube/YouTubeMusic.ts)
- Startup retries, stall detection, and position-preserving handoff. [audioPlaybackCommands.ts](../src/services/audio/audioPlaybackCommands.ts) · [audioSyncListeners.ts](../src/services/audio/audioSyncListeners.ts)

## Selected REA evidence

| Observation | Retained evidence |
| --- | --- |
| APK identity and manifest | `ev_8416aa9eb52c833b9c65eb3fa9e2d851614ae709ac02d117ccbaf8db8547b5d9` |
| `MusicService.onCreate`, `Q` and `P` | `ev_df59f90a90c656c3c90076ff0509ba5fd06652e6a762bb76c4d0425eabb5eb0f`, `ev_6411f451fc2fda44b46176fad9a8d3bed1b769fe20fbd41d753d442d4226126f`, `ev_afdc0cdf0896789fd45dc8e6ff514a79a098917406f88e4731c0b33d0d933051` |
| `a5.e.c` data-source resolution and `nk.a4.invokeSuspend` source selection | `ev_ad3cadc66358c04de1bb2812dc2feb80c1eda5038dbf8b76ef1966143f6d030c`, `ev_e21bacc095bbc7611149760cc377b4d74e562a3ac545ceda2dab492f0cb7a0d5` |
| `qj.h` modes, `MusicService.a0` defaults, and `s0` eligibility | `ev_b0e737b60dbce2a25746af3cd37c72169706b14fb47024d4989c07a63529638c`, `ev_9109556671d363cc245565d352ddb2985db2886003e077ad08a9ae75a3d28656`, `ev_efbf52af54b0b0b0bf20f2d71bb901ba2a359ec2cdcd9aeffa36e329887c2f94` |
| `zl.j2.b` format wrapper and `zl.x.a` band selection | `ev_4cef16b568ad5c13b028d8fcd56e824336e3012a9b8c0dbf025f04417294757d`, `ev_d75aae279ed2ca46fb2cc0a2051dbde160e7169501635940b5ae77f71151616a` |
| Cache construction and queue-aware preloading | `ev_427e29108121985db003543fc3f60eb190ba6f8cad60f9c5586daa3f76404d27`, `ev_b674d6357bfaa6026e8fc001d01a72b980ee7de4360cbbd191bf90d8c3cd19cf`, `ev_876fc9ce539e6f3c0178f9d495d5cb653ddb9b383dff247d434278892f621d53` |
| Generation guard, invalidation, and error recovery | `ev_2a490e0656ce8e3cec783715cad59aa3f7824a7106ae328bcaa66ea66db4ae2e`, `ev_b7cd951b8b4e63e32a3713079417058372d78ff39be5383460a02fc27d7a06a0`, `ev_7c54939dbc4d6b11b03a3a2f32d9ed8ec5da2520b06019ca1f574520ec3a147f` |
