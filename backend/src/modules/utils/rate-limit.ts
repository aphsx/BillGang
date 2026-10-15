import { Elysia } from "elysia";

type Rule = {
  name: string;
  match: (method: string, path: string) => boolean;
  limit: number;
  windowMs: number;
};

/**
 * First matching rule wins. Costly / abusable endpoints get the tightest limits.
 * Override defaults with RATE_LIMIT_MULTIPLIER (e.g. 2 doubles every limit).
 */
const MULTIPLIER = Number(process.env.RATE_LIMIT_MULTIPLIER) || 1;

const RULES: Rule[] = [
  {
    name: "ocr", // paid AI / heavy CPU
    match: (m, p) => m === "POST" && /^\/bills\/[^/]+\/ocr$/.test(p),
    limit: 6,
    windowMs: 60_000,
  },
  {
    name: "auth",
    match: (m, p) => m === "POST" && /^\/auth\/(login|register|google)$/.test(p),
    limit: 10,
    windowMs: 60_000,
  },
  {
    name: "public",
    match: (m, p) => m === "GET" && /^\/bills\/[^/]+\/public$/.test(p),
    limit: 60,
    windowMs: 60_000,
  },
  {
    name: "write",
    match: (m) => m !== "GET" && m !== "HEAD" && m !== "OPTIONS",
    limit: 90,
    windowMs: 60_000,
  },
  {
    name: "read",
    match: (m) => m === "GET" || m === "HEAD",
    limit: 240,
    windowMs: 60_000,
  },
];

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60_000).unref?.();

export function clientIp(request: Request, server?: { requestIP?: (r: Request) => { address: string } | null } | null) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const real = request.headers.get("x-real-ip");
  if (real) return real;
  return server?.requestIP?.(request)?.address ?? "unknown";
}

export const rateLimit = new Elysia({ name: "rate-limit" }).onRequest(
  ({ request, server, set }) => {
    if (request.method === "OPTIONS") return;
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/health" || path.startsWith("/ws")) return;

    const rule = RULES.find((r) => r.match(request.method, path));
    if (!rule) return;

    const limit = Math.max(1, Math.round(rule.limit * MULTIPLIER));
    const key = `${rule.name}:${clientIp(request, server as any)}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + rule.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, limit - bucket.count);
    const headers: Record<string, string> = {
      "X-RateLimit-Limit": String(limit),
      "X-RateLimit-Remaining": String(remaining),
      "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
    };
    Object.assign(set.headers, headers);

    if (bucket.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      return new Response(
        JSON.stringify({ message: "Too many requests. Please slow down and try again shortly." }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(retryAfter),
            ...headers,
          },
        },
      );
    }
  },
);
