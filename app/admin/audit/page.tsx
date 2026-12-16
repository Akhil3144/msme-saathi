"use client";
import { useCallback, useEffect, useState } from "react";
import { Footer, StaffHeader } from "@/components/TopBar";
import { useLive } from "@/lib/client/live";

type Row = Record<string, string | number | null>;

export default function Page() {
  const [f, setF] = useState({ session: "", intent: "", decision: "", type: "" });
  const [data, setData] = useState<{ rows: Row[]; facets: { intents: string[]; decisions: string[]; types: string[] } } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const load = useCallback(async () => {
    const r = await fetch(`/api/audit?${qs}`);
    if (!r.ok) return setErr("Sign in as SIDBI viewer or admin.");
    setData(await r.json());
  }, [qs]);
  useEffect(() => {
    load();
  }, [load]);
  useLive(["events"], load, !err);
  const sel = (k: keyof typeof f, opts: string[]) => (
    <select className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-label={k}>
      <option value="">all {k}s</option>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  return (
    <>
      <StaffHeader title="Audit log" />
      <main style={{ maxWidth: 1320, margin: "0 auto", padding: "6px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <div className="eyebrow">Audit log</div>
          <h1 className="h1" style={{ fontSize: 34 }}>Every answer, traceable</h1>
          <p className="sub">Time, session, intent, decision, confidence, sources with content version, rules version, provider and model, latency, language and channel.</p>
        </div>
        {err && <div className="note">{err}</div>}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input className="input" placeholder="session id starts with…" value={f.session} onChange={(e) => setF({ ...f, session: e.target.value })} />
          {data && sel("type", data.facets.types)}
          {data && sel("intent", data.facets.intents as string[])}
          {data && sel("decision", data.facets.decisions as string[])}
          <a className="btn" style={{ textDecoration: "none" }} href={`/api/audit?${qs}&format=csv`}>⬇ CSV</a>
          <a className="btn" style={{ textDecoration: "none" }} href={`/api/audit?${qs}&format=json`}>⬇ JSON</a>
        </div>
        <div className="sect" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>{["Time", "Session", "Type", "Intent", "Decision", "Conf.", "Sources @ version", "Rules", "Provider / model", "ms", "Lang", "Channel", "Partner", "Actor"].map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {data?.rows.map((r) => (
                <tr key={String(r.id)}>
                  <td>{new Date(String(r.ts)).toLocaleString("en-IN")}</td>
                  <td>{r.sessionId ? String(r.sessionId).slice(0, 8) : ""}</td>
                  <td>{r.type}</td>
                  <td>{r.intent}</td>
                  <td>{r.decision}</td>
                  <td>{r.confidence}</td>
                  <td>{r.kbIds}</td>
                  <td>{r.rulesVersion}</td>
                  <td>{[r.provider, r.model].filter(Boolean).join(" · ")}</td>
                  <td>{r.latencyMs}</td>
                  <td>{r.lang}</td>
                  <td>{r.channel}</td>
                  <td>{r.partner}</td>
                  <td>{r.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.rows.length === 0 && <div className="empty">No events match.</div>}
        </div>
      </main>
      <Footer />
    </>
  );
}
