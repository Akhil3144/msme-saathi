"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Footer, StaffHeader } from "@/components/TopBar";

const ROLE_HELP: Record<string, string> = {
  counsellor: "Counsellor console: accept, reply, close cases",
  sidbi_viewer: "Programme dashboard, audit log, system page (read-only)",
  content_editor: "Draft and submit content changes",
  content_approver: "Approve and publish content (four-eyes)",
  admin: "Everything: use this as the demo presenter",
};

function LoginInner() {
  const params = useSearchParams();
  const [users, setUsers] = useState<{ id: string; name: string; role: string }[]>([]);
  const [userId, setUserId] = useState("admin");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(params.get("denied") ? "Your current role cannot open that page. Sign in with another role." : null);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setUsers(j.users));
  }, []);
  const next = params.get("next") || "/";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId, password: pw }) });
    const j = await r.json();
    if (!r.ok) return setErr(j.error);
    location.href = next.startsWith("/") ? next : "/";
  };
  return (
    <main style={{ maxWidth: 520, margin: "30px auto", padding: "0 20px" }}>
      <form className="sect" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 22 }}>
        <div>
          <div className="eyebrow">Staff sign-in · role-based access</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 26, fontWeight: 800, letterSpacing: "-.02em" }}>Choose a demo role</h1>
          <p className="sub" style={{ margin: "4px 0 0" }}>MSMEs never sign in here; they use the app with consent. Seeded demo users share the password set in <code>.env</code> (DEMO_PASSWORD).</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {users.map((u) => (
            <label key={u.id} className="card" style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer", padding: 10, borderColor: userId === u.id ? "var(--blue)" : undefined }}>
              <input type="radio" name="user" value={u.id} checked={userId === u.id} onChange={() => setUserId(u.id)} />
              <span>
                <b>{u.name}</b> <span className="pill info">{u.role.replace("_", " ")}</span>
                <div className="muted">{ROLE_HELP[u.role]}</div>
              </span>
            </label>
          ))}
        </div>
        <div className="field">
          <label>Password</label>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" data-testid="password" />
        </div>
        {err && <div className="note" role="alert">{err}</div>}
        <button className="cta" type="submit" data-testid="login">Sign in</button>
      </form>
    </main>
  );
}

export default function Login() {
  return (
    <>
      <StaffHeader title="Sign in" />
      <Suspense>
        <LoginInner />
      </Suspense>
      <Footer />
    </>
  );
}
