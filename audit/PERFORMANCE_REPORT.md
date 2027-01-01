# Performance and low-memory review

## Findings

| Path | Evidence | Action and possible tradeoff |
|---|---|---|
| Startup | `app/_layout.tsx` initializes ads, fonts including multiple icon sets, auth and launch gates, with an 8 s font fallback. | Record startup milestones for fonts, data and overlay separately. Do not shorten gates without data. |
| Native playback | PlaybackEngine schedules progress every 500 ms playing and 1 s otherwise, even with no items. It serializes queue-bearing snapshots for commands. | Avoid adding JS polling. Profile idle wakeups and bridge bytes before changing the event contract. |
| Network preloading | A new byte-warm request previously marked the old generation stale without cancelling an already running CacheWriter. Repeated play, updates and transitions can queue work behind an obsolete transfer. | Cancel obsolete I/O at replacement and check generation immediately before starting. Preserve current audio, local files and partial cache. A cancelled transfer can briefly wait on network I/O. |
| Queue | Preserving a queue scans remaining MediaItems for each target and serializes tracks to car storage. Worst-case quadratic comparisons. | Measure 100, 500 and 1,000 entries, duplicates and reversed order. An index map must preserve occurrences and active decoder identity. |
| UI and images | Home sections, SongRow, player and sticky header, mini-player and lyrics use separate clock and selector paths. Animation visibility is gated by focus, viewport and player expansion. Seasonal ratio cache is process-wide. | Bound ratio entries and avoid decoding invisible assets. Profile list windows, re-render counts, artwork decoding and native memory with a long playlist. Verify motion and small screens. |
| Streaming | JS resolves upcoming URLs, Media3 separately buffers bytes. Android caps disk cache at 150 MiB. Preview next-track buffer is capped at 20 MiB. | Measure overlapping requests by anonymized occurrence before changing preload sizes. Check metered traffic, Data Saver and repeat-one behavior. |
| Downloads | `refreshLicenses` currently fans out all renewals with Promise.all. Each server transaction enumerates active licensed items and devices. | Limit client concurrency and guard against account changes. Replace collection-wide reads with transactionally maintained counters only after a backend migration and tests. |
| Query lifecycle | Online-mode QueryClient had no native onlineManager integration. Home gates requests separately. | Feed existing Expo network updates into the manager to pause online-only work. Keep focus refetch disabled as configured. |

No FPS, thermal, battery, storage growth or real low-end device claims are inferred from source. Node test durations measure the test runner. Emulator/Gradle elapsed times are not phone startup times. See [React Native 0.88 performance guidance](https://reactnative.dev/docs/0.88/performance).

## Release profiling protocol

Use a release build on a low-memory Android phone and a control device. Record cold and warm time to first usable home, redacted request counts, process PSS, JS/UI frames and GC before and after 20 navigation cycles, repeated seeks and 100 queue edits. Play an authorized long source with screen on and locked, compare CPU and bytes by interval, then compare memory after a queue reset. Repeat offline and on a throttled network with the same queue. Measure power unplugged with stable brightness and route. Report distributions and failure counts. Verify album art, lyrics, carousel, bottom sheet and safe-area behavior with large text and accessibility services.

## Measured emulator observations

On the API 36 Android TV x86 image, instrumentation played a synthetic 44.1 kHz mono WAV from a loopback range server. The test activity moved to CREATED. Android dumpsys reported a foreground transport service throughout the following samples.

| Observation | Position / buffered seconds | Playback speed | Test process PSS, KiB |
|---|---|---|---|
| Playing | 12.055 / 59.400 | 1 | 105058 |
| TV sleep | 20.552 / 59.400 | 0 | 105337 |
| Still paused | 20.552 / 59.400 | 0 | 105077 |
| After media Play | 20.717 / 59.400 | 1 | 105498 |
| Playing | 47.851 / 85.000 | 1 | 106215 |
| Playing | 68.851 / 85.000 | 1 | 106023 |
| Separate unattended run | 12.253 / 59.400 | 1 | 91512 |

The unattended run crossed 75 seconds and finished once. The first run required an explicit media Play after TV sleep. Both the synthesizer and local test server ran in this process. Memory includes test data, Android services in the process and decoder allocations. These sparse samples cannot establish a leak, a memory improvement or phone-lock behavior. The auto-quality test logged 154 ms to first playback and 90 ms to switch in one run. Network latency, audible output, Hermes and screen transitions are outside those timings.

Implemented limits include two license renewals at once, bounded seasonal image dimensions cache, native writer cancellation and propagation of offline state. Their impact on real data usage and frame time remains unmeasured.

## Queue and progress stress checks

A temporary Node 26 harness loaded the actual TypeScript through scripts/helpers/load-ts-module.cjs. Each queue contained distinct objects with IDs repeating every 19 positions. Track objects contained id, title, artist, duration and an empty URL. The active index was floor(length / 3). For each size, 25 shuffle trials retained the exact current occurrence first and every other object exactly once. queueDrag.resolveQueueDragMove mapped the last visible item to the first upcoming position and rejected a reversed stale view. The command payload used the JSON stringify/parse step from NativePlaybackPlayer. Numbers are median / 95th percentile milliseconds over 100 samples after 15 warm-ups, with a concurrent release build on the Windows host.

| Songs | Drag mapping | Anchored shuffle | JSON round-trip | JSON bytes |
|---:|---:|---:|---:|---:|
| 100 | 0.010 / 0.013 | 0.029 / 0.039 | 0.028 / 0.034 | 7901 |
| 500 | 0.050 / 0.070 | 0.120 / 0.125 | 0.120 / 0.127 | 39691 |
| 1000 | 0.093 / 0.102 | 0.265 / 0.424 | 0.248 / 0.425 | 79427 |
| 10000 | 1.306 / 3.325 | 2.435 / 5.263 | 4.456 / 6.364 | 803692 |

These are desktop V8 samples for isolated operations. They exclude Hermes, artwork, real headers, bridge conversion, Media3 mutation, car persistence and UI work. Payload size alone supports profiling full-queue transfers before adding any new polling. The Kotlin queue-preservation cost in R03 remains unmeasured.

A separate stress loop subscribed to playbackProgressStore, sent one changed value and its duplicate, unsubscribed, then reset. After 10000 cycles it had exactly 10000 callbacks and the final snapshot was zeroed. The assertion checked the running count after every reset. This exercises store removal and duplicate suppression only. It cannot prove cleanup of mounted React views or OS listeners.

## Phone emulator follow-up

On API 30 x86_64, background playback remained at media session speed 1.0 under forced deep idle with the display off and keyguard showing. The buffered endpoint advanced from 65 s to 95 s across one replacement. At 77.010 s playback remained in the foreground service. The 95 s scenario took 96.364 s including setup and teardown. These are session and buffer observations. They do not quantify audio gaps, battery consumption, low-memory survival or external network behavior. [Android Doze documentation](https://developer.android.com/training/monitoring-device-state/doze-standby) describes network constraints that loopback cannot establish. See [sampled positions](VALIDATION_REPORT.md#follow-up-verification).
