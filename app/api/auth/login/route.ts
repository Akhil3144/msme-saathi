import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db/client";
import { COOKIE, signToken, type Role } from "@/lib/auth";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const limited = rateLimit(req, "login", 10);
  if (limited) return limited;
  const expected = process.env.DEMO_PASSWORD || "";
  if (!expected) return NextResponse.json({ error: "Set DEMO_PASSWORD in .env to enable staff sign-in" }, { status: 503 });
  const b = await readJson<{ userId: string; password: string }>(req);
  const user = b ? await db.user.findUnique({ where: { id: String(b.userId) } }) : null;
  const a = Buffer.from(String(b?.password || ""));
  const e = Buffer.from(expected);
  const ok = !!user && a.length === e.length && crypto.timingSafeEqual(a, e);
  if (!ok) {
    await audit({ type: "login_failed", actor: String(b?.userId || "").slice(0, 20) });
    return NextResponse.json({ error: "Wrong user or password" }, { status: 401 });
  }
  const token = await signToken({ u: user!.id, n: user!.name, r: user!.role as Role });
  await audit({ type: "login", actor: user!.id, detail: { role: user!.role } });
  const res = NextResponse.json({ ok: true, user: { id: user!.id, name: user!.name, role: user!.role } });
  res.cookies.set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 12 * 3600, secure: process.env.NODE_ENV === "production" });
  return res;
}
