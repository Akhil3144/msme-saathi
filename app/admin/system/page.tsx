import { llmStatus } from "@/lib/providers/llm";
import { speechStatus } from "@/lib/providers/speech";
import { ocrStatus } from "@/lib/providers/ocr";
import { getKb, contentSetVersion } from "@/lib/kb/store";
import { RULES_VERSION } from "@/lib/rules/engine";
import { db } from "@/lib/db/client";
import { Footer, StaffHeader } from "@/components/TopBar";

export const dynamic = "force-dynamic";

export default async function Page() {
  const l = llmStatus();
  const s = speechStatus();
  const o = ocrStatus();
  const kb = await getKb();
  const counts = { sessions: await db.session.count(), events: await db.event.count(), cases: await db.case.count(), documents: await db.document.count() };
  const rows: [string, string, string, string][] = [
    ["Language model (router)", l.active === "rules_engine" ? "Rules engine (no model)" : l.active, l.routerModel, l.region],
    ["Language model (answers)", l.active === "rules_engine" ? "Approved text verbatim" : l.active, l.answerModel, l.region],
    ["Speech-to-text", s.stt === "browser" ? "Browser (Web Speech, hi-IN / en-IN)" : s.stt, s.stt === "browser" ? "Chrome on-device / Google" : s.stt, s.region],
    ["Text-to-speech", s.tts === "browser" ? "Browser (speechSynthesis)" : s.tts, s.tts === "browser" ? "OS voice hi-IN" : s.tts, s.region],
    ["Document reading", o.chain.join(" → ") + " → manual picker", o.chain.includes("tesseract") ? "tesseract.js hin+eng" : "—", o.chain.includes("tesseract") ? "Runs inside this application" : l.region],
  ];
  return (
    <>
      <StaffHeader title="System" />
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "6px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="eyebrow">Portability · hosting · data ownership</div>
          <h1 className="h1" style={{ fontSize: 34 }}>Active providers</h1>
          <p className="sub">Every provider is chosen by an environment variable (LLM_PROVIDER, STT_PROVIDER, TTS_PROVIDER, OCR_PROVIDER). Swapping one needs no code change. Keys stay on the server.</p>
        </div>
        {l.misconfigured && <div className="note">LLM_PROVIDER is “{l.requested}” but its credentials are missing, so the rules engine is answering.</div>}
        <div className="sect" style={{ overflowX: "auto" }}>
          <table data-testid="providers">
            <thead>
              <tr><th>Capability</th><th>Provider</th><th>Model / engine</th><th>Hosting / data residency</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i === 0 ? <b>{c}</b> : c}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 10 }}>
            Supported: LLM anthropic | azure_openai (e.g. Central India) | openai_compatible (self-hosted open models on vLLM in an Indian data centre) · STT/TTS browser | bhashini (Government of India) | azure (centralindia) · OCR llm_vision | tesseract.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>
          <div className="sect">
            <h2>Data</h2>
            <dl className="kv" style={{ fontSize: 13 }}>
              <dt>Stored in</dt><dd><code>./data/app.db</code> (SQLite; India region Postgres in production)</dd>
              <dt>Uploads</dt><dd><code>./data/uploads</code>, AES-256-GCM, auto-delete after 24 h (demo mode)</dd>
              <dt>Records</dt><dd>{counts.sessions} sessions · {counts.events} audit events · {counts.cases} cases · {counts.documents} documents</dd>
              <dt>Content</dt><dd>KB {contentSetVersion(kb)} · rules {RULES_VERSION}</dd>
            </dl>
          </div>
          <div className="sect">
            <h2>SIDBI owns the data</h2>
            <p>Exit: full export of profiles, cases, events and content in open JSON. Uploaded files are never exported; ID numbers are stored masked.</p>
            <a className="btn primary" href="/api/admin/export" style={{ textDecoration: "none", display: "inline-block" }}>⬇ Export everything (JSON, admin)</a>{" "}
            <a className="btn" href="/api/audit?format=csv" style={{ textDecoration: "none", display: "inline-block" }}>⬇ Audit log (CSV)</a>
          </div>
          <div className="sect">
            <h2>Security basics</h2>
            <p>Rate limiting on every API route · input length limits · Content-Security-Policy and hardening headers · signed, HTTP-only staff sessions · role-based access · no secrets in the browser · <code>.env.example</code> only in the repo.</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
