import { lookupIndiaChart } from "../vercel-ai/lib/liveMusic.mjs";
import { browserSearch } from "./search.mjs";

// This dev service accepts a count only. It cannot navigate to caller-supplied URLs.
export async function searchIndia(req, res) {
  const path = /^\/__music_browser\/india\/([1-9]|1\d|20)$/.exec(req.url);
  if (!path || req.method !== "POST" || req.headers.origin || req.headers["content-length"] > 0 || req.headers["transfer-encoding"]) {
    res.writeHead(400).end();
    return;
  }
  const start = Date.now();
  res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" });
  const emit = event => { if (!res.destroyed) res.write(JSON.stringify(event) + "\n"); };
  const trace = (label, detail) => emit({ trace: { label, detail, ms: Date.now() - start, local: true } });
  const abort = new AbortController();
  res.once("close", () => abort.abort());
  try {
    trace("India search", "Local Chrome + daily charts · 0 Gemini calls");
    const result = await lookupIndiaChart(Number(path[1]), stage => emit({ stage }), abort.signal, trace, browserSearch);
    emit({ result });
  } catch {
    emit({ error: "Local search failed" });
  } finally { res.end(); }
}
