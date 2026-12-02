import { createHash } from "node:crypto";

/**
 * Free quota for the hosted demo: each visitor gets a few real model requests
 * per day on the site owner's API keys. The mock model is never counted.
 *
 * Configuration (environment variables):
 * - DEMO_FREE_REQUESTS   requests per visitor per window (default 2)
 * - DEMO_WINDOW_HOURS    window length in hours (default 24)
 * - DEMO_RATE_LIMIT=off  disables the quota (e.g. for local development)
 * - DEMO_CONTACT_EMAIL   shown to visitors who need more requests
 *
 * The quota is shared across all real models: a visitor gets 2 requests in
 * total, whichever models they pick (one Opus + one Sonnet, or two of one).
 * - KV_REST_API_URL + KV_REST_API_TOKEN (Vercel's Upstash integration), or
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN: a shared Redis store.
 *   Without one, counts live in this server instance's memory, which is fine
 *   locally but not reliable on serverless hosting (several instances, cold
 *   starts), so a warning is logged.
 *
 * The demo has no user accounts, so visitors are identified by their IP
 * address (as reported by Vercel's proxy), stored only as a SHA-256 hash.
 * Clearing cookies or opening a private window doesn't reset the count.
 * Limits of this approach: people behind one shared IP (an office, a mobile
 * carrier) share a quota, and a VPN gives a new one. Set a monthly spending
 * limit with your AI provider as the final safety net.
 */

export interface QuotaConfig {
  enabled: boolean;
  limit: number;
  windowSeconds: number;
}

/** Who visitors can contact for more requests. */
export function quotaContact(env: NodeJS.ProcessEnv = process.env): string {
  return env.DEMO_CONTACT_EMAIL?.trim() || "raza80540@gmail.com";
}

export function quotaConfig(env: NodeJS.ProcessEnv = process.env): QuotaConfig {
  const limit = Number.parseInt(env.DEMO_FREE_REQUESTS ?? "", 10);
  const hours = Number.parseFloat(env.DEMO_WINDOW_HOURS ?? "");
  return {
    enabled: env.DEMO_RATE_LIMIT !== "off",
    limit: Number.isFinite(limit) && limit >= 0 ? limit : 2,
    windowSeconds: Math.round((Number.isFinite(hours) && hours > 0 ? hours : 24) * 3600),
  };
}

export type QuotaResult =
  | { allowed: true; remaining: number; limit: number; resetSeconds: number }
  | { allowed: false; remaining: 0; limit: number; resetSeconds: number };

/** The client IP as reported by the hosting proxy (Vercel sets x-forwarded-for). */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

function visitorKey(ip: string): string {
  const hash = createHash("sha256").update(`blockquilt-demo:${ip}`).digest("hex").slice(0, 32);
  return `bq-demo:quota:${hash}`;
}

interface Store {
  /** Increments the counter, starting the window on the first request. */
  increment(key: string, windowSeconds: number): Promise<{ count: number; ttl: number }>;
  decrement(key: string): Promise<void>;
}

/** Upstash Redis over its REST API (no client library needed). */
function redisStore(url: string, token: string): Store {
  const call = async (commands: (string | number)[][]) => {
    const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Quota store responded ${response.status}`);
    return (await response.json()) as Array<{ result?: unknown; error?: string }>;
  };
  return {
    async increment(key, windowSeconds) {
      const [incr, , ttl] = await call([
        ["INCR", key],
        ["EXPIRE", key, windowSeconds, "NX"],
        ["TTL", key],
      ]);
      return { count: Number(incr?.result ?? 0), ttl: Number(ttl?.result ?? windowSeconds) };
    },
    async decrement(key) {
      await call([["DECR", key]]);
    },
  };
}

/** Per-instance fallback. Good for local development only. */
function memoryStore(): Store {
  const counts = new Map<string, { count: number; expires: number }>();
  return {
    async increment(key, windowSeconds) {
      const now = Date.now();
      for (const [k, v] of counts) if (v.expires <= now) counts.delete(k);
      const entry = counts.get(key) ?? { count: 0, expires: now + windowSeconds * 1000 };
      entry.count += 1;
      counts.set(key, entry);
      return { count: entry.count, ttl: Math.ceil((entry.expires - now) / 1000) };
    },
    async decrement(key) {
      const entry = counts.get(key);
      if (entry && entry.count > 0) entry.count -= 1;
    },
  };
}

let store: Store | undefined;
let warned = false;

function getStore(env: NodeJS.ProcessEnv = process.env): Store {
  if (store) return store;
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    store = redisStore(url, token);
  } else {
    if (!warned && env.NODE_ENV === "production") {
      warned = true;
      console.warn(
        "[free-quota] No Redis store configured; using in-memory counts, which are not shared between server instances.",
      );
    }
    store = memoryStore();
  }
  return store;
}

/**
 * Counts one request for this visitor. Call `refundQuota` if the model call
 * then fails, so visitors don't lose a request to a provider outage.
 */
export async function takeQuota(request: Request): Promise<QuotaResult & { key: string }> {
  const { limit, windowSeconds } = quotaConfig();
  const key = visitorKey(clientIp(request));
  const { count, ttl } = await getStore().increment(key, windowSeconds);
  const resetSeconds = ttl > 0 ? ttl : windowSeconds;
  if (count > limit) {
    // Over the limit: don't keep counting rejected attempts.
    await getStore().decrement(key);
    return { allowed: false, remaining: 0, limit, resetSeconds, key };
  }
  return { allowed: true, remaining: limit - count, limit, resetSeconds, key };
}

export async function refundQuota(key: string): Promise<void> {
  await getStore().decrement(key);
}

/** "23h 10m", "45m" or "less than a minute". */
export function formatWait(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return "less than a minute";
}

/** For tests: forget the cached store so environment changes apply. */
export function resetQuotaStoreForTests(): void {
  store = undefined;
  warned = false;
}
