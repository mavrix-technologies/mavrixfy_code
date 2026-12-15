# Yuma lyrics integration

`engine/BetterLyricsPanel.tsx`, `engine/yumaLyricsMath.ts`, and `engine/lyricsTypes.ts` originate from [MuwMx/yuma-web](https://github.com/MuwMx/yuma-web/tree/e29d5dfe7f444293bb09f9d60691fc0b7b26dd08), by MuwMix, under GPL-3.0. The included LICENSE preserves those terms. The Android implementation was also consulted at [MuwMx/YumaPlayer](https://github.com/MuwMx/YumaPlayer/tree/2f27a8ca190f46ad5bf6f7373bedc38498f439c0). Distribution incorporating this code must comply with its GPL-3.0 terms.

The original word gradients, edge glow, line blur/opacity ladder, overlapping vocals, instrumental dots, scroll timing, 37% anchor, exit fades and anticipation offsets run locally in a transparent WebView (an isolated iframe on web). No remote page or JavaScript is loaded. Manrope is bundled from Google Fonts under its included OFL license.

Adaptations: app-provided lyric documents replace the demo fetch hook; native seek and playback messages replace the demo audio deck; portable CSS provides the original utility styles; line-only/plain lyrics retain their actual timing mode. Track changes reset to the current playback position. Progress event cadence alone is not treated as a seek. Scroll re-anchors after font/orientation changes and the user-scroll timeout. The native wrapper suspends interpolation during buffering and backgrounding. Icons and labels are local.

After editing engine sources or CSS, run `node scripts/build-yuma-lyrics.cjs`. Commit `renderer.generated.ts` so Expo never needs a second runtime build step. Run `node --test scripts/lyrics-service.regression.test.cjs scripts/yuma-lyrics.regression.test.cjs` and `npm run typecheck`.

To review with the upstream demo audio, run `node scripts/preview-yuma-lyrics.cjs E:/path/to/yuma-web` and open `http://127.0.0.1:4179`. This reads media from that separate checkout; demo audio is not bundled into the app.

Preview and production share `lyricsService.parseTtml`; there is no second parser, remote lyrics loader, or legacy native lyrics renderer. The removed status header and its font/icon stubs are not bundled.

Word accuracy depends on provider timestamps and the recording version. Line-only lyrics use Yuma's staggered line reveal; plain lyrics remain freely scrollable without invented timing.

Playback fixes: the frame clock advances independently of reduced-motion preferences and consumes elapsed wall time after slow frames. It holds after 750ms without an authoritative media position. Inactive lyric rows are memoized instead of rebuilding every word tree on every frame. Matching preserves album and collaborator metadata.

The user's default is English letters / Romanized lyrics. A complete Romanized TTML layer takes precedence and keeps its own timing mode. When matched sources only have another script, an additional Lyrics+ lookup can supply actual word timing. Text is Romanized using Google's `dt=rm` endpoint; existing word and line timestamps remain unchanged. Only complete, Latin-script conversion responses are accepted. English translations are never substituted. This network fallback sends lyric text for conversion, is cached, and can fail or return imperfect phonetic spellings. Plain text stays untimed. When both provider Romanization and conversion are unavailable, show the explicit unavailable state. Cache v7 refreshes older script selections.
