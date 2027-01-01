# Architecture, app flows and connections

## Ownership

- `index.js` loads compatibility shims and Expo Router. `app/_layout.tsx` composes appearance, QueryClient, navigation, Paper, network, auth, downloads and player. Its splash waits on appearance, fonts and ad decisions, with a fallback. `app/(tabs)/_layout.tsx` and `src/features/navigation` supply the navigation shell and player dock.
- `src/contexts/PlayerContext.tsx` scopes the session to the account. Core refs retain current intent across asynchronous work. Playback commands and queue operations write through `audioNativeQueueLane.ts`. Native events return through `NativePlaybackPlayer.ts` and `audioSyncListeners.ts`. The external playback snapshot feeds selectors and the progress store supplies the clock. Keep native position authoritative after a seek. A controller should not infer the clock from rendered progress.
- `src/features/library/store/libraryStore.ts` and `src/services/liked-songs/likedSongsStore.ts` are Zustand slices. Consumers select playlists, artists, IDs, status and per-song membership separately. Preserve stable return values as recommended by [Zustand](https://zustand.docs.pmnd.rs/reference/hooks/use-shallow). `src/lib/accountScope.ts` generations separate data across sign-ins.
- Firebase Auth, Firestore and local storage supply profiles and collections. Playback persistence filters malformed songs, restores the selected duplicate by occurrence, normalizes invalid elapsed time and rejects late account reads. Downloads use a separate queue, file checks, entitlements and license refresh. CarMediaRepository retains its own native cold-start view, so account switching must clear both sides.
- The AST scan found no unresolved literal relative or alias module paths or static runtime import cycles after excluding explicitly type-only edges. Six preliminary cycles involved type imports including the search providers and a web type re-export. Conditional requires, the embedded lyrics renderer, autolinking and late imports can create relationships outside that model. Strict TypeScript checks the project include set, excluding scripts. See [TypeScript 6.0](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html) and [strict](https://www.typescriptlang.org/tsconfig/strict.html).

## Navigation and UX

[Router 58](https://docs.expo.dev/versions/v58.0.0/sdk/router/) discovers entries by path. `+native-intent.tsx` maps track, artist, playlist and search links into internal destinations, with unknown input returning home. Both /downloads and /downloaded-songs lead to the downloaded list. Albums share playlist detail handling. Profile subsections use [section]. Do not delete aliases or index/layout files based on importer count.

| Journey | Observed path and protections | Remaining verification |
|---|---|---|
| Cold launch → onboarding/login → Home | Root gated by auth/readiness, font deadline, launch ad and error fallback. Network provider uses a revision to discard late checks. | Check first run, offline start, ad dismissal and sign-out during a pending load. |
| Home → search → result → player | Festival config includes targetQuery, but the baseline banner ignores it and the bundled image. Search accepts q/name, aborts replaced requests and provides country/provider fallbacks. | Verify keyboard, back and remote image failure in both themes. |
| Library → playlist or album → player → queue | Detail params carry identity, collection metadata and kind. Player receives the song and queue. The queue screen and sheet delegate mutations. | Check repeated IDs, long names, unavailable items and animation interruption during drag. |
| Artists → detail → mix → playback | Dynamic ID, artist references and collection context feed detail hooks. | Check unresolved IDs, scrolling and back after a cold link. |
| Player → lyrics/StandBy → lock → return | Player views share the clock. WebView uses a local document. Foreground listener reconciles the native occurrence with queue and account. | Physical lock, route changes, device rotation, safe area, accessibility focus and timing. |
| Create/import → saved library → liked/history/downloads | Separate file parser, matching and account-scoped stores. History reflects saved recent items. | Verify unsupported files, empty playlists and sign-out mid-import on device. |
| Profile → settings/EQ → delete/login | Platform-specific EQ availability, profile section routes, authenticated deletion and backend cleanup. | Check permission denial, keyboard, reauthentication and failure messaging in a test tenant. No real accounts changed. |
| Assistant → voice → return to player | Recorder and speech reply set audio modes separately from music. | Test cancellation and interruptions during music, iOS session restoration and reduced motion. |
| Forced update / missing route | Dedicated update and fallback screens, external store links. | Offline blocked-update and malformed-link device runs. |

Screen inventory below records markers for all routes. Marker counts cannot prove loading, empty or error states, hit sizes, contrast, large text or layout behavior. No broad visual redesign was attempted.

## Network and storage

- `src/lib/apiUrlPolicy.ts` requires HTTPS for production API bases and excludes local/private forms. `musicData.ts`, search, artwork, lyrics, downloads and assistant clients have separate retry and cancellation policies. No app-level Axios interceptor was identified. Production endpoints and third-party redirects are deployment data.
- `src/lib/query-client.ts` sets five-minute freshness, ten-minute collection, no focus refetch and up to two retries for non-4xx ApiError failures. `useYouTubeHomeFeed.ts` requires hydration, connectivity and seed readiness, consumes the abort signal, uses 30-minute retention, overrides reconnect and mount behavior and has its own refresh interval. `BackgroundYoutubeVideo.tsx` uses identity and quality keys, one-minute visual-stream freshness and five-minute collection. Artist discovery uses 10/30 minutes and no retries, artwork 5/5. The network context was disconnected from TanStack's onlineManager. [Query v5 React Native guidance](https://tanstack.com/query/v5/docs/framework/react/react-native) and [defaults](https://tanstack.com/query/v5/docs/framework/react/guides/important-defaults) support wiring the existing listener. Preserve explicit per-query overrides. Do not add another polling loop.
- Search cancels replaced queries and suggestion timers. The playback resolver, JS warmers, Media3 cache and download queue are distinct. Stale results require account, occurrence, quality and request checks. Backend concurrency, actual cache hit rate, retries across provider boundaries and rate limits were not measured against live services.
- Worker endpoints cover chat, speech, transcription, curation and search. `chatAllowance.js` verifies bearer claims and meters use, with separate endpoint checks and bindings in `wrangler.toml`. Firebase Functions authorize licenses and cleanup. Worker secrets, deployed rules, App Check enforcement and actual quotas were not queried.

The largest controller functions span approximately 893 lines (playback commands), 725 (artist view), 711 (sync listeners), 691 (assistant) and 664 (queue). Prioritize extraction of pure transition checks with behavioral tests before moving hooks. The baseline source scan counted 195 lexical occurrences of “any” in src, including comments and generated text. It is not an unsafe-cast count. Native maps and provider responses merit runtime validation before broad style cleanup.

## Route and screen inventory

Static route files including special entries and aliases. Counts are lexical signals in the target file only. Zero does not exclude a child component handling an interaction. Navigation review included 51 router/navigation calls, plus special entries, dynamic segments and the import graph.

| Route file | Direct screen or entry | Lines | List / scroll / accessibility / safe area / keyboard / error markers |
|---|---|---|---|
| `app/(tabs)/_layout.tsx` | inline | 84 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/(tabs)/create.tsx` | `src/features/playlists/screens/CreatePlaylistScreen.tsx` | 184 | 2 / 0 / 0 / 7 / 0 / 0 |
| `app/(tabs)/import-songs.tsx` | `src/features/library/screens/ImportSongsScreen.tsx` | 321 | 0 / 3 / 4 / 7 / 1 / 7 |
| `app/(tabs)/index.tsx` | `src/features/home/screens/HomeScreen.tsx` | 649 | 4 / 0 / 5 / 11 / 0 / 7 |
| `app/(tabs)/library.tsx` | `src/features/library/screens/LibraryScreen.tsx` | 398 | 2 / 0 / 2 / 6 / 0 / 0 |
| `app/(tabs)/liked-songs.tsx` | `src/features/library/screens/LikedSongsScreen.tsx` | 592 | 4 / 0 / 10 / 6 / 1 / 0 |
| `app/(tabs)/search.tsx` | `src/features/search/screens/SearchScreen.tsx` | 306 | 0 / 0 / 4 / 0 / 3 / 3 |
| `app/+native-intent.tsx` | inline | 145 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/+not-found.tsx` | inline | 40 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/_layout.tsx` | inline | 653 | 0 / 0 / 4 / 6 / 0 / 29 |
| `app/artist-mix.tsx` | `src/features/artists/screens/ArtistMixScreen.tsx` | 346 | 2 / 0 / 1 / 7 / 0 / 0 |
| `app/artist/[id].tsx` | `src/features/artists/screens/ArtistDetailScreen.tsx` | 783 | 4 / 0 / 2 / 8 / 0 / 9 |
| `app/artist/_layout.tsx` | inline | 18 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/artist/index.tsx` | inline | 23 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/artists.tsx` | `src/features/artists/screens/AllArtistsScreen.tsx` | 166 | 2 / 0 / 0 / 8 / 1 / 0 |
| `app/assistant.tsx` | `src/features/assistant/screens/AiAssistantScreen.tsx` | 390 | 0 / 3 / 7 / 8 / 9 / 3 |
| `app/delete-account.tsx` | `src/features/settings/screens/DeleteAccountScreen.tsx` | 401 | 0 / 3 / 0 / 7 / 3 / 8 |
| `app/downloaded-songs.tsx` | `app/downloads.tsx` | 7 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/downloads.tsx` | `src/features/downloads/screens/DownloadedSongsScreen.tsx` | 434 | 3 / 0 / 4 / 7 / 1 / 0 |
| `app/equalizer.tsx` | `src/features/settings/screens/EqualizerScreen.tsx` | 555 | 0 / 3 / 0 / 7 / 0 / 8 |
| `app/force-update.tsx` | inline | 205 | 2 / 0 / 5 / 8 / 1 / 0 |
| `app/import-songs-file.tsx` | `src/features/library/screens/ImportSongsFileScreen.tsx` | 555 | 2 / 0 / 2 / 6 / 0 / 33 |
| `app/listening-history.tsx` | `src/features/history/ListeningHistoryScreen.tsx` | 95 | 2 / 0 / 1 / 6 / 1 / 5 |
| `app/login.tsx` | `src/features/authentication/screens/LoginScreen.tsx` | 726 | 0 / 3 / 0 / 7 / 10 / 19 |
| `app/onboarding.tsx` | inline | 105 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/player.tsx` | `src/features/player/screens/PlayerScreen.tsx` | 517 | 0 / 3 / 0 / 0 / 1 / 0 |
| `app/playlist/[id].tsx` | `src/features/playlists/screens/PlaylistDetailScreen.tsx` | 510 | 1 / 0 / 6 / 7 / 0 / 5 |
| `app/playlist/_layout.tsx` | inline | 18 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/playlist/index.tsx` | inline | 21 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/profile.tsx` | `src/features/settings/screens/ProfileScreen.tsx` | 555 | 0 / 3 / 0 / 6 / 0 / 1 |
| `app/profile/[section].tsx` | `src/features/settings/screens/ProfileScreen.tsx` | 555 | 0 / 3 / 0 / 6 / 0 / 1 |
| `app/queue.tsx` | `src/features/player/screens/QueueScreen.tsx` | 23 | 0 / 0 / 0 / 0 / 0 / 0 |
| `app/song-options.tsx` | `src/features/player/screens/SongOptionsScreen.tsx` | 354 | 0 / 0 / 0 / 6 / 0 / 1 |

## Service and transport index

Host literals in code and native configuration, excluding test, development and documentation references where identifiable. Includes links and artwork sources. These are potential contacts, not a packet capture. Dynamic Firebase hosts, configured base URLs, redirected media and ad SDK endpoints cannot all be enumerated from literals.

| Host | Files |
|---|---|
| `mavrixfy-song-api.vercel.app` | `src/lib/apiUrlPolicy.ts` |
| `apps.apple.com` | `app/force-update.tsx` |
| `play.google.com` | `app/force-update.tsx`, `src/services/notificationService.ts`, `src/services/rating/ratingPromptService.ts` |
| `flagcdn.com` | `src/components/CountryBadge.tsx` |
| `mavrixtechnologies.online` | `src/components/ShareModal.tsx`, `src/components/share/shareModalStyles.ts`, `src/lib/legal.ts`, `src/services/lyricsService.ts`, `src/utils/shareUtils.ts` |
| `api.whatsapp.com` | `src/components/ShareModal.tsx` |
| `instagram.com` | `src/components/ShareModal.tsx` |
| `t.me` | `src/components/ShareModal.tsx` |
| `www.jiosaavn.com` | `src/data/providers/MusicCatalogFeedService.ts`, `src/data/providers/MusicCatalogNormalizers.ts`, `src/services/audio/preferredJioSaavnStream.ts` |
| `i.scdn.co` | `src/data/providers/spotifyCategoryPresets.ts`, `src/services/spotify/SpotifyCatalogService.ts`, `src/services/spotify/itunesCatalog.ts`, `src/services/spotify/spotifyPresets.ts`, `src/services/youtube/YouTubeArtwork.ts` |
| `charts-images.scdn.co` | `src/data/providers/spotifyCategoryPresets.ts`, `src/services/spotify/spotifyPresets.ts` |
| `dailymix-images.scdn.co` | `src/data/providers/spotifyCategoryPresets.ts`, `src/services/spotify/spotifyPresets.ts` |
| `is1-ssl.mzstatic.com` | `src/data/providers/spotifyCategoryPresets.ts`, `src/features/assistant/artistPortraits.ts`, `src/services/spotify/spotifyPresets.ts` |
| `pickasso.spotifycdn.com` | `src/data/providers/spotifyCategoryPresets.ts`, `src/services/spotify/spotifyPresets.ts` |
| `image-cdn-fa.spotifycdn.com` | `src/data/providers/spotifyCategoryPresets.ts`, `src/services/spotify/spotifyPresets.ts` |
| `exportify.net` | `src/features/library/screens/ImportSongsScreen.tsx` |
| `api.cloudinary.com` | `src/lib/cloudinary.ts` |
| `aac.saavncdn.com` | `src/lib/downloads/audioQuality.ts` |
| `preview.saavncdn.com` | `src/lib/downloads/audioQuality.ts` |
| `music.youtube.com` | `src/lib/firestore.ts`, `src/services/liked-songs/likedSongFormat.ts`, `src/services/liked-songs/likedSongsRepository.ts`, `src/services/youtube/SharedYouTubeSession.ts`, `src/services/youtube/SharedYouTubeTransport.ts`, `src/services/youtube/YouTubeMusic.ts` |
| `res.cloudinary.com` | `src/lib/homeHeroConfig.ts` |
| `firebaseremoteconfig.googleapis.com` | `src/lib/remoteConfig.ts` |
| `mavrixfy-ai.satvikpatel8373.workers.dev` | `src/services/ai/assistantTransport.ts` |
| `lyrics-api.binimum.org` | `src/services/lyricsService.ts` |
| `lrclib.net` | `src/services/lyricsService.ts` |
| `lyricsplus.binimum.org` | `src/services/lyricsService.ts` |
| `translate.googleapis.com` | `src/services/lyricsService.ts` |
| `open.spotify.com` | `src/services/spotify/SpotifyCatalogService.ts` |
| `itunes.apple.com` | `src/services/spotify/itunesCatalog.ts` |
| `mosaic.scdn.co` | `src/services/spotify/spotifyPresets.ts` |
| `i.ytimg.com` | `src/services/youtube/YouTubeArtwork.ts`, `src/services/youtube/YouTubeMusic.ts` |
| `www.youtube.com` | `src/services/youtube/YouTubePoTokenHost.tsx`, `src/services/youtube/YouTubePoTokenHtml.ts` |
| `jnn-pa.googleapis.com` | `src/services/youtube/YouTubePoTokenHtml.ts` |
| `www.googleapis.com` | `workers/mavrixfy-ai/src/chatAllowance.js` |
| `securetoken.google.com` | `workers/mavrixfy-ai/src/chatAllowance.js` |
| `generativelanguage.googleapis.com` | `workers/mavrixfy-ai/src/homeCuration.js`, `workers/mavrixfy-ai/src/index.js` |
| `home.internal` | `workers/mavrixfy-ai/src/index.js` |
| `allowance.internal` | `workers/mavrixfy-ai/src/index.js` |
| `youtube.googleapis.com` | `workers/mavrixfy-ai/src/youtubeSearch.js` |

### Request sites

| File | Direct request patterns | Timers | Log calls |
|---|---|---|---|
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/CarMediaRepository.kt` | 1 | 0 | 0 |
| `src/components/AddSongsModal.tsx` | 2 | 2 | 0 |
| `src/data/providers/MusicCatalogCategoryService.ts` | 2 | 0 | 0 |
| `src/data/providers/MusicCatalogDetailsProvider.ts` | 2 | 1 | 0 |
| `src/data/providers/MusicCatalogFeedService.ts` | 2 | 0 | 0 |
| `src/data/providers/MusicCatalogProvider.ts` | 2 | 0 | 2 |
| `src/lib/api-config.ts` | 1 | 1 | 1 |
| `src/lib/cloudinary.ts` | 1 | 0 | 1 |
| `src/lib/colorExtractor.ts` | 1 | 2 | 0 |
| `src/lib/downloads/downloadMirrors.ts` | 1 | 1 | 0 |
| `src/lib/downloads/downloadQueue.ts` | 1 | 2 | 5 |
| `src/lib/query-client.ts` | 1 | 0 | 0 |
| `src/lib/remoteConfig.ts` | 1 | 1 | 4 |
| `src/services/ai/assistantTransport.ts` | 2 | 1 | 0 |
| `src/services/audio/flacStream.ts` | 1 | 1 | 0 |
| `src/services/audio/preferredJioSaavnStream.ts` | 5 | 5 | 0 |
| `src/services/lyricsService.ts` | 5 | 4 | 0 |
| `src/services/spotify/SpotifyCatalogService.ts` | 3 | 4 | 0 |
| `src/services/spotify/itunesCatalog.ts` | 3 | 0 | 0 |
| `src/services/youtube/YouTubePoTokenHost.tsx` | 1 | 1 | 0 |
| `src/utils/asyncUtils.ts` | 3 | 2 | 0 |
| `workers/mavrixfy-ai/src/chatAllowance.js` | 1 | 0 | 0 |
| `workers/mavrixfy-ai/src/homeCuration.js` | 2 | 0 | 0 |
| `workers/mavrixfy-ai/src/index.js` | 7 | 0 | 2 |
| `workers/mavrixfy-ai/src/youtubeSearch.js` | 1 | 1 | 0 |

## Post-change data flow

NetworkProvider now sends its latest accepted state to TanStack onlineManager. Older asynchronous checks remain subject to the existing revision guard. The default query function forwards the AbortSignal to fetch. Queries with their own queryFn must consume signals independently. Offline pausing and cancellation are different behaviors. Test reconnect on captive networks and rapid connectivity toggles.

The additional banner route sends a configured query to the existing search tab. Remote optimized artwork falls back to original artwork then a shipped asset. The ratio cache is bounded. No new screen, player, polling loop or library was introduced. The native bridge exposes optional Android service diagnostics and the existing refresh marker. Older binaries can omit these fields.

## Additional navigation and type checks

A second syntax pass included routerPush, routerReplace, href properties, object pathnames, group aliases, index routes and bracket parameters in app/ and src/. All 77 literal references matched routes across 25 distinct destination strings. The count differs from the direct-call inventory because it includes wrapper calls and declarations, and omits Back. Six computed sites were reviewed separately.

| Computed destination | Input and boundary |
|---|---|
| app/_layout.tsx:243 | Notification callback. See S07 and N04. Guard external destinations and stop late callbacks before consuming an ID. |
| app/_layout.tsx:326 | Auth, onboarding and guest decisions select a target. The last redirect key suppresses repeated redirects with unchanged state. |
| src/components/AppShowcaseModal.tsx:93 | Configuration supplies the CTA. External HTTPS, mail and phone actions use Linking. Internal routes need a leading slash and exclude a double slash. Actual remote targets remain deployment data. |
| src/features/navigation/SharedTabHeader.tsx:145 | Local tab metadata selects /downloads or /downloaded-songs, which both exist. |
| src/features/playlists/screens/CreatePlaylistScreen.tsx:43 | A typed local action array supplies /import-songs, /library or /search. All resolve as group aliases. |
| src/features/settings/screens/ProfileScreen.tsx:371 | A ProfileSection value supplies the dynamic /profile/[section] segment. |

The application-focused pass over 453 TypeScript files, excluding generated names, found 180 explicit any type nodes including 44 as-any casts and 95 non-null assertions. The highest counts of any were in src/lib/firestore.ts and src/services/festivalThemeService.ts (nine each), usePlaylistDetailData.ts (eight), audioSyncListeners.ts (seven) and HomeScreen.tsx (six). Prioritize runtime checks on remote documents and native event maps. Prefer typed router wrappers over repeated casts when the generated route definitions support them. The 131 syntactically empty catch blocks include best-effort cleanup. Audit catches at user-visible boundaries first, especially grant failures and transport changes.

The same scan found 246 named effect/focus/layout hook calls, 103 direct timer calls, 38 FlatList/SectionList-style JSX openings and 251 Pressable openings. Of these, 112 omit an explicit accessibilityLabel property. Descendant text, wrapper props and spreads can supply names. Verify actual names and focus order with TalkBack and VoiceOver, prioritizing icon-only controls, the mini-player and queue editing. Counts do not establish leaks or accessibility failures.
