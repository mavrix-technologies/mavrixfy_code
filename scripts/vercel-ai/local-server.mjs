import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import handler from "./api/chat.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, ".env"));
loadEnvFile(path.resolve(__dirname, "../../.env"));

const PORT = Number(process.env.PORT || 3030);

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath !== "/api/chat") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found. POST to /api/chat" }));
    return;
  }

  let rawBody = "";
  req.on("data", (chunk) => {
    rawBody += chunk;
  });
  req.on("end", async () => {
    const mockReq = {
      method: req.method,
      headers: req.headers,
      body: rawBody || "{}",
    };

    const mockRes = {
      _status: 200,
      setHeader(k, v) {
        res.setHeader(k, v);
      },
      status(code) {
        this._status = code;
        return this;
      },
      json(payload) {
        res.writeHead(this._status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(payload));
        return this;
      },
      end(data) {
        res.writeHead(this._status);
        res.end(data);
        return this;
      },
    };

    try {
      await handler(mockReq, mockRes);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err?.message || "Server error" }));
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasHf = Boolean(process.env.HF_TOKEN?.trim());
  console.log(`Mavrixfy AI local server listening on http://localhost:${PORT}/api/chat`);
  console.log(`Providers configured -> GROQ_API_KEY: ${hasGroq}, HF_TOKEN: ${hasHf}`);
});
