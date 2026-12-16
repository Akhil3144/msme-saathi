import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, verifyToken, type AuthUser, type Role } from "@/lib/auth";

export async function currentUser(): Promise<AuthUser | null> {
  return verifyToken(cookies().get(COOKIE)?.value);
}

/** For API routes: returns the user, or a 401/403 response. */
export async function requireRole(roles: Role[]): Promise<AuthUser | NextResponse> {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!roles.includes(u.r)) return NextResponse.json({ error: "Your role cannot do this" }, { status: 403 });
  return u;
}
