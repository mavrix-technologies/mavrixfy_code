import { createRemoteJWKSet, jwtVerify } from "jose";

const firebaseKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function getChatUser(request, projectId) {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token || !projectId) return null;
  const { payload } = await jwtVerify(token, firebaseKeys, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "auth_time"],
  });
  const now = Date.now() / 1000 + 30;
  if (typeof payload.iat !== "number" || payload.iat > now ||
      typeof payload.auth_time !== "number" || payload.auth_time > now) return null;
  return payload.sub && payload.sub.length <= 128 ? payload.sub : null;
}

function readLimit(value, fallback) {
  const limit = Number(value ?? fallback);
  return Number.isSafeInteger(limit) && limit >= 0 ? limit : fallback;
}

export class AiChatAllowance {
  constructor(ctx, env) {
    this.storage = ctx.storage;
    this.storage.sql.exec("CREATE TABLE IF NOT EXISTS counters (key TEXT PRIMARY KEY, count INTEGER NOT NULL)");
    this.perUser = readLimit(env.AI_FREE_DAILY_PER_USER, 5);
    this.global = readLimit(env.AI_FREE_DAILY_TOTAL, 200);
  }

  async fetch(request) {
    const { userId } = await request.json();
    const day = Math.floor(Date.now() / 86_400_000);
    const allowed = this.storage.transactionSync(() => {
      const sql = this.storage.sql;
      const read = key => sql.exec("SELECT count FROM counters WHERE key = ?", key).toArray()[0]?.count ?? 0;
      if (read("day") !== day) {
        sql.exec("DELETE FROM counters");
        sql.exec("INSERT INTO counters VALUES ('day', ?)", day);
      }
      const userKey = `user:${userId}`;
      if ((this.perUser > 0 && read(userKey) >= this.perUser) ||
          (this.global > 0 && read("total") >= this.global)) {
        return false;
      }
      sql.exec("INSERT INTO counters VALUES (?, 1), ('total', 1) ON CONFLICT(key) DO UPDATE SET count = count + 1", userKey);
      return true;
    });
    return Response.json({ allowed });
  }
}
