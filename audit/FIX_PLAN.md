# Repair sequence

## Connected handset follow-up

The Vivo 1901 running Android 11 passed the 65 s recovery test in the full QA app and finished the 95 s local fixture while locked. A track started by the user in a separate live session passed the reported cutoff window and continued to 122.419 s with the screen off. Broader provider, network-switch and physical deep-idle cases remain open. The installed 3.7.0 APK and the local 4.0.0 production APK use different signing certificates. The QA package installs alongside the original. [Full-app evidence](VALIDATION_REPORT.md#full-app-vivo-verification)

Both production JS exports passed. The iOS simulator and iPhone gates remain open. The local Firebase Auth and Firestore emulators covered basic account isolation and client restrictions on offline-license writes. The scoped Babel dependency update reduced the remaining root findings to nine moderate. See [the updated dependency evidence](DEPENDENCY_REPORT.md#babel-dependency-update).

## Follow-up on 30 December 2026

The Android player now detects a clean 65 s response for a selected 95 s stream, preserves the item and requests a fresh source at the interruption. The original failure was reproduced before the change. The locked API 30 phone emulator passed a real-time 95 s test under forced idle. A separate JavaScript test covers a delayed replacement, duplicate delivery and Pause in the background. These results cover a specific mechanism. An authorized provider incident, real handset power management and a suspended React runtime are still open.

The two high npm findings were cleared. A separate unprivileged Android MediaBrowser was refused while same-app browsing worked. See [validation](VALIDATION_REPORT.md#follow-up-verification) and the [dependency report](DEPENDENCY_REPORT.md#selector-update).

1. Lock down seek, EOF, source and preload transitions with generated media tests. Preserve the public bridge contract and older-client guards. Confirm media session and controller ownership before shipping. Native changes need a rebuild.
2. Restrict controller access, transport downgrade and signing inputs. Retest real automotive, headset and approved CDN compatibility. Keep the current preview and native split.
3. Reject invalid grants, scope license writes, bound renewals and connect network events. Retain the tested offline grace path. No rule or cloud deployment.
4. Repair the seasonal banner flow and its test harness. Keep configured remote precedence and use local artwork if unavailable.
5. Review dependency advisories in isolated lock copies. Only apply compatible, reviewable changes. Avoid forced framework upgrades or removing unknown native peers.
6. Run the complete Node suite, tsc, lint, Expo compatibility/Doctor, Android package checks, instrumentation, production export and applicable signing checks. Record failed attempts and direct results. Use [validation](VALIDATION_REPORT.md).
7. Before distribution, validate on older Android and iPhone with licensed audio, authenticated test accounts, Bluetooth, calls, network switching, locked sessions, car clients and long queues. Check platform permissions, entitlement policy, remaining advisories, production signing and runtime identity.

Rollback boundaries are native service/engine, bridge, licensing, UI, and lockfiles. Never roll back the user's baseline changes when reverting a repair.

## Gates still open after local verification

| Priority | Release owner and action | Evidence required to close |
|---|---|---|
| P0 | Product and backend owners confirm provider rights, uncatalogued content and missing-function license policy. | Written eligibility behavior and tests in a non-production tenant for denied, absent, expired and revoked grants. |
| P0 | Mobile QA runs long permitted streams, including a provider-authorized reproduction when available. | Full playback and a single EOF in foreground, locked, Doze and network switches, with redacted range, buffer, focus and service events. Explain any repeatable cutoff. |
| P0 | Apple build owner runs the simulator harness and an iPhone release build. | A delayed bridge detach cannot disconnect the replacement. Exercise interruption, route loss, queue transitions, recovery and background suspension. |
| P1 | Android QA covers API 26–29, low-memory hardware, API 37, approved automotive clients, Bluetooth and calls. | Retain supported controls and verify foreground continuity. Classify the observed TV sleep pause using the new play-when-ready reason. Screen lock on the Vivo 1901 and controller rejection on the API 30 emulator have been verified. |
| P1 | Security and release owners review residual dependency findings, private cache retention, transport exceptions, Firebase rules and permissions. | Compatible fixes or recorded risk decisions with reachability, revocation and retention tests. Confirm rollout runtime, version codes, signing and supported ABI set. |
| P1 | Product QA checks every journey in the route matrix on small devices in both themes, including cold notification launch. | No duplicate navigation, inaccessible controls, clipping, stalled loaders or mismatch between UI and native position after resume. |
| P2 | Profile large queues and real startup, list scrolling, lyrics, battery and background traffic before architectural changes. | Compare repeatable release baselines on the same hardware. Track the native API deprecations during the next supported upgrade. |
