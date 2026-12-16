"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { onToast } from "@/lib/client/toast";

export function Toast() {
  const [m, setM] = useState<string | null>(null);
  useEffect(() => onToast(setM), []);
  return m ? (
    <div className="toast" role="status" data-testid="toast">
      {m}
    </div>
  ) : null;
}

export function ThemeToggle() {
  const [t, setT] = useState<string>("light");
  useEffect(() => setT(document.documentElement.dataset.theme || "light"), []);
  return (
    <button
      className="badge"
      aria-label="Toggle dark mode"
      onClick={() => {
        const n = t === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = n;
        localStorage.setItem("saathi-theme", n);
        setT(n);
      }}
    >
      {t === "dark" ? "☀" : "☾"}
    </button>
  );
}

export interface Me {
  id: string;
  name: string;
  role: string;
}

export function useMe() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => setMe(j.user))
      .catch(() => setMe(null));
  }, []);
  return me;
}

export function UserChip({ me }: { me: Me | null | undefined }) {
  if (me === undefined) return null;
  if (!me)
    return (
      <Link className="badge" href="/login" style={{ textDecoration: "none" }}>
        Staff sign-in
      </Link>
    );
  return (
    <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <span className="badge" title={me.role}>
        {me.name} · {me.role.replace("_", " ")}
      </span>
      <button
        className="badge"
        onClick={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          location.reload();
        }}
      >
        Sign out
      </button>
    </span>
  );
}

/** Header for the staff pages (dashboard, counsellor, admin). */
export function StaffHeader({ title }: { title: string }) {
  const me = useMe();
  const links: [string, string][] = [
    ["/", "Walkthrough"],
    ["/dashboard", "Dashboard"],
    ["/counsellor", "Counsellor"],
    ["/admin/content", "Content"],
    ["/admin/audit", "Audit"],
    ["/admin/system", "System"],
  ];
  return (
    <header style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 22px", flexWrap: "wrap" }}>
      <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "inherit" }}>
        <div className="orb" />
        <span className="wordmark">aionos</span>
      </Link>
      <span className="sub" style={{ fontSize: 13 }}>MSME Saathi · {title}</span>
      <nav style={{ display: "flex", gap: 4, flexWrap: "wrap", marginLeft: 12 }}>
        {links.map(([h, l]) => (
          <Link key={h} href={h} className="badge" style={{ textDecoration: "none" }}>
            {l}
          </Link>
        ))}
      </nav>
      <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
        <ThemeToggle />
        <UserChip me={me} />
      </span>
      <Toast />
    </header>
  );
}

export function Footer() {
  return (
    <footer className="muted" style={{ textAlign: "center", padding: "18px 0 26px", fontSize: 11.5 }}>
      Illustrative demo data · prototype walkthrough · AIONOS for SIDBI
    </footer>
  );
}
