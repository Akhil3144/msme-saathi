"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLive } from "@/lib/client/live";
import CounsellorConsole from "./CounsellorConsole";

type Num = number | null;
interface Dash {
  illustrative: boolean;
  label?: string;
  since: number;
  kpis: Record<string, Num | undefined>;
  byIntent: [string, number][];
  byDecision: [string, number][];
  partners: Record<string, number>;
  audit: { id: string; ts: string; type: string; session: string; intent: string | null; decision: string | null; lang: string | null; channel: string | null; kbIds: string | null; rulesVersion: string | null; provider: string | null; model: string | null; latencyMs: number | null }[];
  targets: { consentingMsmes: number; profiles: number; readinessPacks: number; complianceChecklists: number; referrals: number; timeToNextActionReductionPct: number; advisedStepPct: number; satisfactionPct: number; partners: { id: string; name: string; target: number }[] };
}

const GOOD = new Set(["rules_card", "grounded_answer", "greeting", "upload_guidance"]);
const v = (x: Num | undefined, suffix = "") => (x == null ? "–" : x + suffix);

function Bars({ rows, max, status, unit }: { rows: [string, number][]; max: number; status?: boolean; unit?: string }) {
  return (
    <div>
      {rows.map(([k, n]) => {
        const good = GOOD.has(k);
        return (
          <div className="hb" key={k} title={`${k.replace(/_/g, " ")}: ${n}${unit || ""}`}>
            <span>
              {status && <span style={{ color: good ? "var(--green)" : "var(--amber)", fontWeight: 800 }}>{good ? "✓ " : "! "}</span>}
              {k.replace(/_/g, " ")}
            </span>
            <div className="bar">
              <span style={{ width: `${max ? (n / max) * 100 : 0}%`, background: status ? (good ? "var(--green)" : "var(--amber)") : "var(--blue)", borderRadius: 4 }} />
            </div>
            <b style={{ textAlign: "right" }}>{n}</b>
          </div>
        );
      })}
    </div>
  );
}

function Target({ label, value, target, unit = "" }: { label: string; value: Num | undefined; target: number; unit?: string }) {
  const pct = value == null ? 0 : Math.min(100, (value / target) * 100);
  return (
    <div style={{ margin: "8px 0" }} title={`${label}: ${v(value, unit)} of target ${target}${unit}`}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span>{label}</span>
        <span className="sub">
          <b style={{ color: "var(--ink)" }}>{v(value, unit)}</b> / {target}
          {unit}
        </span>
      </div>
      <div className="bar" style={{ height: 8 }}>
        <span style={{ width: `${pct}%`, background: "var(--blue)", borderRadius: 4 }} />
      </div>
    </div>
  );
}

export default function Dashboard({ framed = false }: { framed?: boolean }) {
  const [illus, setIllus] = useState(false);
  const [d, setD] = useState<Dash | null>(null);
  const [denied, setDenied] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await fetch(`/api/dashboard${illus ? "?illustrative=1" : ""}`);
    if (!r.ok) {
      setDenied(r.status);
      return;
    }
    setDenied(null);
    setD(await r.json());
  }, [illus]);
  useEffect(() => {
    load();
  }, [load]);
  useLive(["events", "cases", "kb"], load, !illus && denied == null);

  if (denied)
    return (
      <div className="sect" style={{ textAlign: "center", padding: 40 }} data-testid="dash-locked">
        <div style={{ fontSize: 30 }}>🔒</div>
        <h2 style={{ fontSize: 18 }}>SIDBI dashboard · role-protected</h2>
        <p>{denied === 401 ? "Sign in as a SIDBI viewer or admin to see live programme data." : "Your role cannot open the programme dashboard."}</p>
        <Link className="btn primary" href={`/login?next=${encodeURIComponent(framed ? "/?step=dash" : "/dashboard")}`} style={{ textDecoration: "none" }}>
          Staff sign-in
        </Link>
      </div>
    );
  if (!d) return <div className="empty">Loading…</div>;

  const k = d.kpis;
  const T = d.targets;
  const tiles: [string, string, string][] = d.illustrative
    ? [
        ["Consenting MSMEs", v(k.consents), `target ${T.consentingMsmes}`],
        ["Profiles completed", v(k.profiles), `target ≥${T.profiles}`],
        ["Readiness packs", v(k.readinessPacks), `target ≥${T.readinessPacks}`],
        ["Compliance checklists", v(k.complianceChecklists), `target ≥${T.complianceChecklists}`],
        ["Referrals", v(k.referrals), `target ≥${T.referrals}`],
        ["Escalations handled", `${v(k.escalationsPickedUp)} / ${v(k.escalations)}`, "picked up within SLA"],
        ["Time to next action", v(k.timeToNextActionChangePct, "%"), `target −${T.timeToNextActionReductionPct}%`],
        ["Took an advised step", v(k.advisedStepPct, "%"), `target ≥${T.advisedStepPct}%`],
      ]
    : [
        ["Sessions", v(k.sessions), "unique sessions"],
        ["Consents", v(k.consents), `${v(k.withdrawn)} withdrawn`],
        ["Profiles", v(k.profiles), "captured once"],
        ["Questions", v(k.questions), `${v(k.aiRoutedPct, "%")} AI-routed`],
        ["Hindi share", v(k.hindiPct, "%"), "of questions"],
        ["Voice share", v(k.voicePct, "%"), "of questions"],
        ["Documents read", v(k.documentsRead), "uploads + templates"],
        ["Readiness packs", v(k.readinessPacks), "downloaded"],
        ["Guardrail holds", v(k.guardrailHolds), "declined, gated or blocked"],
        ["Escalations", v(k.escalations), `${v(k.escalationsPickedUp)} picked up`],
      ];
  const pmax = Math.max(1, ...Object.values(d.partners), ...(d.illustrative ? [] : [0]));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }} data-testid="dashboard">
      <div style={{ display: "flex", alignItems: "end", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">SIDBI & partners · programme view</div>
          <h2 style={{ fontSize: framed ? 26 : 32, margin: "2px 0 0", fontWeight: 800, letterSpacing: "-.03em" }}>
            {d.illustrative ? "MSME Saathi pilot · Week 20" : "MSME Saathi pilot · live"}
          </h2>
        </div>
        {d.illustrative ? (
          <span className="pill warn" data-testid="illustrative-badge" style={{ fontSize: 12 }}>
            Illustrative data
          </span>
        ) : (
          <span className="pill ok" style={{ fontSize: 12 }}>
            ● Live counts from this demo{d.since ? ` · since ${new Date(d.since).toLocaleTimeString("en-IN")}` : ""}
          </span>
        )}
        <span style={{ marginLeft: "auto", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <label className="badge" style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={illus} onChange={(e) => setIllus(e.target.checked)} data-testid="illustrative-toggle" />
            Show illustrative pilot data
          </label>
          {!d.illustrative && (
            <>
              <button className="btn" onClick={async () => { await fetch("/api/dashboard/reset", { method: "POST" }); load(); }}>
                Start fresh count
              </button>
              <a className="btn" href="/api/audit?format=csv" style={{ textDecoration: "none" }}>
                ⬇ Export events (CSV)
              </a>
            </>
          )}
        </span>
      </div>

      <div className="kpis">
        {tiles.map(([l, val, s]) => (
          <div className="kpi" key={l} data-testid="kpi">
            <small>{l}</small>
            <b>{val}</b>
            <span>{s}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 14 }}>
        {!d.illustrative && (
          <div className="sect">
            <h2>Questions by intent</h2>
            {d.byIntent.length ? <Bars rows={d.byIntent} max={Math.max(...d.byIntent.map((r) => r[1]))} /> : <div className="empty">No questions yet. Use the MSME app to start.</div>}
            <h2 style={{ marginTop: 14 }}>Guardrail outcomes</h2>
            {d.byDecision.length ? <Bars rows={d.byDecision} max={Math.max(...d.byDecision.map((r) => r[1]))} status /> : <div className="empty">–</div>}
          </div>
        )}
        <div className="sect">
          <h2>Consenting MSMEs by partner channel</h2>
          <Bars rows={T.partners.map((p) => [p.name, d.partners[p.id] || 0])} max={d.illustrative ? 125 : pmax} />
          <p style={{ marginTop: 6 }}>Target ~125 per channel.</p>
          <h2 style={{ marginTop: 10 }}>KPI vs pilot target</h2>
          <Target label="Consenting MSMEs" value={k.consents} target={T.consentingMsmes} />
          <Target label="Profiles" value={k.profiles} target={T.profiles} />
          <Target label="Readiness packs" value={k.readinessPacks} target={T.readinessPacks} />
          <Target label="Compliance checklists" value={k.complianceChecklists} target={T.complianceChecklists} />
          <Target label="Referrals" value={d.illustrative ? k.referrals : k.escalations} target={T.referrals} />
          <Target label="Took an advised step" value={k.advisedStepPct} target={T.advisedStepPct} unit="%" />
          {!d.illustrative && <Target label="Satisfaction (👍 share)" value={k.satisfactionPct} target={T.satisfactionPct} unit="%" />}
          {!d.illustrative && (
            <div className="sub" style={{ marginTop: 6 }}>
              Time to next action (median, profile → first advised step): <b>{k.timeToNextActionMin == null ? "–" : `${k.timeToNextActionMin} min`}</b> · target −{T.timeToNextActionReductionPct}% against the pre-pilot baseline
            </div>
          )}
        </div>
      </div>

      {!d.illustrative && (
        <div className="sect">
          <h2>Audit trail · every answer traceable to its content version</h2>
          {d.audit.length === 0 ? (
            <div className="empty">Events appear here as they happen.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table data-testid="audit-table">
                <thead>
                  <tr>
                    {["Time", "Session", "Event", "Intent / item", "Decision", "Lang · channel", "Content / rules", "Router", "ms"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.audit.map((e) => (
                    <tr key={e.id}>
                      <td>{new Date(e.ts).toLocaleTimeString("en-IN")}</td>
                      <td>{e.session}</td>
                      <td>{e.type}</td>
                      <td>{e.intent || ""}</td>
                      <td>{e.decision || ""}</td>
                      <td>{[e.lang, e.channel].filter(Boolean).join(" · ")}</td>
                      <td>{[e.kbIds, e.rulesVersion && `rules ${e.rulesVersion}`].filter(Boolean).join(" · ")}</td>
                      <td>{e.model || e.provider || ""}</td>
                      <td>{e.latencyMs ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <CounsellorConsole compact={framed} />
      <p className="muted" style={{ margin: 0 }}>
        {d.illustrative ? "Illustrative pilot data, not results. Toggle off to return to live counts from this demo." : "Figures are live counts from this demo, not pilot results."}
      </p>
    </div>
  );
}
