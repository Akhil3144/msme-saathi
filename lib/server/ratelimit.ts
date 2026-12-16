/** Token-bucket rate limiting per client IP and route (in memory; demo scale). */
import { NextResponse } from "next/server";

const buckets = new Map<string, { tokens: number; at: number }>();

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function rateLimit(req: Request, route: string, perMinute = 60): NextResponse | null {
  const key = route + "|" + clientIp(req);
  const now = Date.now();
  const b = buckets.get(key) || { tokens: perMinute, at: now };
  b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60_000) * perMinute);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429, headers: { "retry-after": "10" } });
  }
  b.tokens -= 1;
  buckets.set(key, b);
  return null;
}
