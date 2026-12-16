"use client";
import { useCallback, useEffect, useState } from "react";
import { useLive } from "@/lib/client/live";
import { DOCS, OPT } from "@/lib/i18n/ui";

interface CaseRow {
  id: string;
  status: string;
  lang: string;
  question: string;
  owner: string;
  sla: string;
  counsellor: string | null;
  partner: string;
  createdAt: string;
  context: { name: string; sector: string; district: string; stage: string; udyam: string; goal: string; docsReady: string[]; docsMissing: string[] };
  messages: { id: string; sender: string; text: string }[];
}

function CaseCard({ c, canAct, reload }: { c: CaseRow; canAct: boolean; reload: () => void }) {
  const [reply, setReply] = useState("");
  const act = async (action: string, text?: string) => {
    await fetch(`/api/counsellor/cases/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, text }) });
    reload();
  };
  const ctx = c.context;
  return (
    <div className="case" data-testid="case-card">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <b>{c.id}</b>
        <span className={"pill " + (c.status === "open" ? "warn" : c.status === "resolved" ? "ok" : "info")} data-testid="case-status">
          {c.status.replace("_", " ")}
        </span>
      </div>
      <div className="sub" style={{ marginTop: 2 }}>“{c.question}”</div>
      <div className="muted" style={{ marginTop: 4 }}>
        {[ctx.name, OPT.sector[ctx.sector]?.en, ctx.district, `Udyam ${ctx.udyam}`, `goal ${OPT.goal[ctx.goal]?.en || ctx.goal}`, `channel ${c.partner}`, `${c.lang === "hi" ? "Hindi" : "English"}`].filter(Boolean).join(" · ")}
      </div>
      <div className="muted">
        Ready: {ctx.docsReady.map((d) => DOCS[d]?.en || d).join(", ") || "–"} · Missing: {ctx.docsMissing.map((d) => DOCS[d]?.en || d).join(", ") || "–"}
      </div>
      <div className="muted">Owner: {c.owner} · SLA {c.sla}{c.counsellor ? ` · picked up by ${c.counsellor}` : ""}</div>
      {c.messages.length > 0 && (
        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
          {c.messages.slice(-6).map((m) => (
            <div key={m.id} className="sub">
              <b>{m.sender === "counsellor" ? "You" : ctx.name || "MSME"}:</b> {m.text}
            </div>
          ))}
        </div>
      )}
      {canAct && c.status === "open" && (
        <button className="btn primary" style={{ marginTop: 8 }} onClick={() => act("accept")} data-testid="accept-case">
          Accept case
        </button>
      )}
      {canAct && c.status === "in_progress" && (
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          <input
            className="input"
            style={{ flex: 1 }}
            value={reply}
            placeholder={`Reply to ${ctx.name || "MSME"}…`}
            aria-label="Reply"
            data-testid="reply-input"
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && reply.trim()) {
                act("reply", reply.trim());
                setReply("");
              }
            }}
          />
          <button
            className="btn primary"
            data-testid="reply-send"
            onClick={() => {
              if (reply.trim()) {
                act("reply", reply.trim());
                setReply("");
              }
            }}
          >
            Send
          </button>
          <button className="btn" onClick={() => act("close")}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}

export default function CounsellorConsole({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<{ canAct: boolean; cases: CaseRow[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await fetch("/api/counsellor/cases");
    if (!r.ok) {
      setErr(r.status === 401 ? "Sign in as a counsellor to see cases." : "Your role cannot see cases.");
      return;
    }
    setErr(null);
    setData(await r.json());
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useLive(["cases"], load, !err);
  return (
    <div className="sect" data-testid="counsellor-console">
      <h2>Counsellor console · human handoff</h2>
      <p>Escalated cases arrive with consented context only. Accept one and reply: the MSME sees it live in the app.</p>
      {err && <div className="empty">{err}</div>}
      {data && data.cases.length === 0 && <div className="empty">No escalations yet.</div>}
      {data?.cases.slice(0, compact ? 4 : 50).map((c) => <CaseCard key={c.id} c={c} canAct={data.canAct} reload={load} />)}
    </div>
  );
}
