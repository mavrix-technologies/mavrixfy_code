# Mavrixfy AI — Cloudflare Worker (Gemini Flash)

Lightweight serverless proxy between the Mavrixfy React Native app and Google Gemini Flash so your `GEMINI_API_KEY` stays off the mobile bundle.

## Deploy

1. Get a free API key from [Google AI Studio](https://aistudio.google.com/).
2. Deploy with Wrangler from this directory:

```bash
cd workers/mavrixfy-ai
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

3. Point the mobile app to your deployed worker URL in `.env`:

```env
EXPO_PUBLIC_AI_API_URL=https://mavrixfy-ai.<your-subdomain>.workers.dev
```

Set `EXPO_PUBLIC_AI_API_URL` before building the mobile app. The client uses `POST /api/chat` for this Worker and the Vercel proxy. A configured `.hf.space` URL uses the Gradio chat API.

Production builds require an HTTPS URL. The Worker requires Wrangler 4.36 or newer for its rate-limit binding. It allows 20 chat requests per minute per IP at each Cloudflare location and rejects chat requests over 16 KiB. The Gemini API key stays in Worker secrets and Gemini usage is billed separately from Cloudflare Workers AI.

## Free messages and personal keys

The Worker verifies a Firebase ID token against `FIREBASE_PROJECT_ID` before using the shared key. The SQLite Durable Object reserves an allowance for each accepted shared-key request. Set `AI_FREE_DAILY_PER_USER` and `AI_FREE_DAILY_TOTAL` in `wrangler.toml` to configure the limits (5 per account and 200 across the app by default). Both reset at 00:00 UTC. Exact catalog lookups answered directly by the app use no allowance.

When the allowance is exhausted, the app prompts the user to add a Gemini key. Users can add, replace, or remove it in **Ask AI settings → Gemini API key**. The app stores it in the platform’s secure storage and sends it in an HTTPS header. The Worker forwards it to Gemini for the request, including any Google Search grounding. Personal usage follows the key owner’s Google quota and billing. The Vercel and Gradio endpoints do not provide this flow.

Release the Worker together with the updated native app. Older builds cannot authenticate shared-key requests, and personal key storage requires a build with Expo SecureStore.

## Verify live music search

Try **Best Treding top 10 song in india** in Ask AI. Check the source label below the answer. **Google Search** means Gemini returned grounding citations for the numbered songs. **Apple Music chart** means the backend read the official chart directly. For a general India ranking, it checks the chart date and uses Apple’s published order. The app looks up each song by title and artist in JioSaavn and the app catalog. It keeps the full sourced list visible even if some songs cannot be matched for playback.

For a backend check in PowerShell, set `MAVRIXFY_CHAT_URL` to the Worker origin and use a Firebase ID token from your test account in `MAVRIXFY_FIREBASE_ID_TOKEN`:

```powershell
$body = @{
  prompt = 'Best Treding top 10 song in india'
  context = @{ requestedCount = 10 }
} | ConvertTo-Json -Compress

$answer = Invoke-RestMethod "$($env:MAVRIXFY_CHAT_URL)/api/chat" -Method POST `
  -Headers @{ Authorization = "Bearer $env:MAVRIXFY_FIREBASE_ID_TOKEN" } `
  -ContentType 'application/json' -Body $body
$answer | Select-Object liveProvider, searchedAt, chartUpdatedAt
$answer.liveTracks | Select-Object title, artist
$answer.sources | Select-Object title, url
```

`liveProvider=google` with sources and numbered citations confirms a Google-grounded response. `liveProvider=apple-chart` identifies the direct chart fallback. A normal answer without these fields provides no live search evidence. Compare the title and artist pairs with the cited chart and tap a result in the app to verify playback.

For live activity, send `Accept: application/x-ndjson`. The Worker emits newline-delimited `stage` objects as it starts provider work, then a `result` or `error` object. Requests without that header continue to get a single JSON response. A `searching-google` event means the Worker started a grounding call. The final response and citations show whether the call succeeded.

`GEMINI_SEARCH_MODEL` can override the grounding model. The Gemini 3.5 Flash-Lite free tier does not provide Google Search grounding through the API. Shared requests can use a billing-enabled project through the optional `GEMINI_SEARCH_API_KEY` Worker secret. Personal-key requests always use the user's key, including for grounding. Google-grounded answers and search suggestions stay in the current chat session.

## Home curation

`POST /api/home/curate` ranks the available catalog groups and cards for the selected Home tab. The mobile app sends only catalog display metadata. User identifiers, listening history, playback links, and personal Gemini keys stay out of this request. Chart and release candidates come from the live Home providers. The app validates rank indexes against the submitted candidates and keeps using the provider feed when curation is unavailable.

Successful rankings are reused for identical inputs for six hours. `AI_HOME_DAILY_TOTAL` limits new Gemini requests across devices (48 per UTC day by default). Configure the optional Worker secret `GEMINI_HOME_API_KEY` to put Home on a separate Gemini project quota. Home requests use their own budget and never deduct Ask AI messages.
## YouTube catalog search for older builds

Older app builds use `GET /api/youtube/search`. To support those builds, set `YOUTUBE_DATA_API_KEY` as a Worker secret from this directory with `npx wrangler secret put YOUTUBE_DATA_API_KEY`. The key must belong to a project with YouTube Data API v3 enabled. Current builds use YouTube Music for search and require no Worker secret for that feature.
