"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useApp } from "@/lib/client/store";
import { ensureReady, loadStatus, send, setScene } from "@/lib/client/actions";
import { SCENE_STEP, STEPS, type StepKey } from "@/lib/i18n/narrative";
import Phone from "./phone/Phone";
import PresenterPanel from "./PresenterPanel";
import Dashboard from "./dashboard/Dashboard";
import Assurance from "./Assurance";
import { Footer, ThemeToggle, Toast, UserChip, useMe } from "./TopBar";

const PROMPTS: Record<string, { hi: string; en: string }> = {
  comp: { hi: "मेरा टर्नओवर बढ़ रहा है। अब मुझे कौन-कौन से अनुपालन करने होंगे?", en: "My turnover is growing. What compliance do I need now?" },
  credit: { hi: "मुझे ₹5 लाख की कार्यशील पूंजी चाहिए। क्या तैयारी करूँ?", en: "I need ₹5 lakh working capital. What should I prepare?" },
  esc: { hi: "क्या मेरा लोन पक्का मंज़ूर होगा?", en: "Will my loan definitely be approved?" },
};

async function jump(k: StepKey) {
  const s = useApp.getState();
  const set = s.set;
  if (k === "dash" || k === "assure") return setScene(k);
  if (k === "lang") return set({ screen: s.consent ? "consent" : "welcome", scene: "welcome" });
  if (k === "profile") {
    await ensureReady();
    return set({ screen: "profile", scene: "profile" });
  }
  if (k === "track") {
    await ensureReady();
    return set({ screen: "plan", scene: "track" });
  }
  const done = k === "comp" ? s.flags.compliance || s.flags.setup : k === "credit" ? s.flags.credit : s.caseId || s.traces.some((t) => ["decision_blocked", "low_confidence", "no_approved_content", "out_of_scope"].includes(String(t.decision)));
  if (!done) return send(PROMPTS[k][s.lang]);
  await ensureReady();
  set({ screen: "chat", scene: k });
}

function StepTracker() {
  const scene = useApp((s) => s.scene);
  const cur = STEPS.findIndex((x) => x.k === SCENE_STEP[scene]);
  return (
    <nav className="steps" aria-label="Walkthrough steps" data-testid="steps">
      {STEPS.map((st, i) => (
        <button key={st.k} className={i === cur ? "on" : i < cur ? "done" : ""} onClick={() => jump(st.k)} aria-current={i === cur ? "step" : undefined} data-testid={`step-${st.k}`}>
          <i>{i < cur ? "✓" : i + 1}</i>
          {st.l}
        </button>
      ))}
    </nav>
  );
}

function ModeBadge() {
  const status = useApp((s) => s.status);
  if (!status) return <span className="badge">Starting…</span>;
  return (
    <Link href="/admin/system" className="badge" style={{ textDecoration: "none" }} data-testid="mode-badge" title={status.llm.model ? `${status.llm.provider} · ${status.llm.model}` : "Deterministic rules engine; no model call"}>
      <b style={{ color: status.mode === "ai" ? "var(--green)" : "var(--blue)" }}>{status.mode === "ai" ? "● Live AI routing" : "● Rules engine"}</b> · content {status.contentVersion} · voice {status.stt}
    </Link>
  );
}

export default function Walkthrough() {
  const scene = useApp((s) => s.scene);
  const me = useMe();
  useEffect(() => {
    loadStatus();
    const p = new URLSearchParams(location.search);
    const partner = p.get("partner");
    if (partner && /^[ABCD]$/.test(partner)) useApp.getState().set({ partner });
    const step = p.get("step");
    if (step === "dash" || step === "assure") setScene(step);
  }, []);
  const full = scene === "dash" || scene === "assure";
  return (
    <>
      <header style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 24px 8px", flexWrap: "wrap", position: "sticky", top: 0, zIndex: 20, background: "color-mix(in srgb,var(--bg) 85%,transparent)", backdropFilter: "blur(10px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="orb" />
          <span className="wordmark">aionos</span>
        </div>
        <span className="sub" style={{ fontSize: 13, fontWeight: 500 }}>MSME Saathi · Prototype walkthrough</span>
        <ModeBadge />
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <StepTracker />
          <ThemeToggle />
          <UserChip me={me} />
        </div>
      </header>
      <main style={{ maxWidth: 1320, margin: "0 auto", padding: "14px 24px 0" }}>
        {scene === "dash" ? (
          <div className="browser" style={{ animation: "fadeUp .4s both" }}>
            <div className="chrome">
              <span className="dots"><i /><i /><i /></span>
              <span className="url">saathi-pilot · programme dashboard</span>
            </div>
            <div style={{ padding: 18 }}>
              <Dashboard framed />
            </div>
          </div>
        ) : scene === "assure" ? (
          <Assurance />
        ) : null}
        <div className="walk" style={{ display: full ? "none" : undefined }}>
          <div className="walk-phone">
            <Phone />
          </div>
          <PresenterPanel />
        </div>
      </main>
      <Footer />
      <Toast />
    </>
  );
}
