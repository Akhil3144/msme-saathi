/**
 * Demo RBAC. Staff sign in on /login with a seeded user and the shared DEMO_PASSWORD from .env
 * (no passwords in code). The session is an HMAC-signed cookie, verifiable in middleware (Web Crypto).
 */
export const ROLES = ["msme", "counsellor", "sidbi_viewer", "content_editor", "content_approver", "admin"] as const;
export type Role = (typeof ROLES)[number];
export const COOKIE = "saathi_auth";

export interface AuthUser {
  u: string; // user id
  n: string; // display name
  r: Role;
  exp: number;
}

/** Which roles may open which area. */
export const ACCESS: Record<string, Role[]> = {
  "/dashboard": ["sidbi_viewer", "admin"],
  "/counsellor": ["counsellor", "admin"],
  "/admin/content": ["content_editor", "content_approver", "admin"],
  "/admin/audit": ["sidbi_viewer", "admin"],
  "/admin/system": ["sidbi_viewer", "admin"],
};

export function allowed(path: string, role: Role | undefined): boolean {
  const key = Object.keys(ACCESS).find((p) => path === p || path.startsWith(p + "/"));
  if (!key) return true;
  return !!role && ACCESS[key].includes(role);
}

const enc = new TextEncoder();
function secret(): string {
  return process.env.SESSION_SECRET || "dev-only-secret-change-me";
}
function b64url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): string {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
async function hmac(data: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

export async function signToken(user: Omit<AuthUser, "exp">, hours = 12): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ ...user, exp: Date.now() + hours * 3600_000 })));
  return payload + "." + (await hmac(payload));
}

export async function verifyToken(token: string | undefined | null): Promise<AuthUser | null> {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if ((await hmac(payload)) !== sig) return null;
  try {
    const u = JSON.parse(fromB64url(payload)) as AuthUser;
    if (!ROLES.includes(u.r) || u.exp < Date.now()) return null;
    return u;
  } catch {
    return null;
  }
}
