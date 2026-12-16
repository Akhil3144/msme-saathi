"use client";
import { useState } from "react";
import { useApp } from "@/lib/client/store";
import { connectCounsellor, declineCounsellor, downloadPack, startCashflow, submitCashflow, tagDoc } from "@/lib/client/actions";
import { DOCS, lakh, tx } from "@/lib/i18n/ui";
import type { Card, Lang, SourceRef } from "@/lib/types";

export function SourceChip({ src }: { src: SourceRef }) {
  const set = useApp((s) => s.set);
  return (
    <button className="chip" onClick={() => set({ sheet: src })} aria-label={`Source: ${src.source} ${src.version}`} data-testid="source-chip">
      ▤ {src.source} · {src.version}
    </button>
  );
}

export function cardText(c: Card, lang: Lang): string {
  switch (c.type) {
    case "text":
      return tx(c.text, lang);
    case "grounded":
      return c.text;
    case "gate":
      return tx(c.text, lang);
    case "doc_result":
      return tx(c.text, lang);
    case "referral":
      return (lang === "hi" ? "रेफ़रल बन गया। केस आईडी " : "Referral created. Case ID ") + c.caseId;
    default:
      return "";
  }
}

export function CardView({ card, lang }: { card: Card; lang: Lang }) {
  const hi = lang === "hi";
  switch (card.type) {
    case "text":
      return (
        <div>
          <div>{tx(card.text, lang)}</div>
          {card.sources?.map((s) => <SourceChip key={s.id} src={s} />)}
        </div>
      );
    case "compliance":
      return (
        <div data-testid="card-compliance">
          <div className="sub" style={{ marginBottom: 4 }}>{tx(card.intro, lang)}</div>
          <div>
            {card.items.map((it, i) => (
              <div className="item" key={i}>
                <span className="num">{i + 1}</span>
                <div>
                  <b style={{ fontSize: 13 }}>{tx(it.title, lang)}</b>
                  <div className="sub">{tx(it.why, lang)}</div>
                  <SourceChip src={it.src} />
                </div>
              </div>
            ))}
          </div>
          <div className="note">{tx(card.note, lang)}</div>
        </div>
      );
    case "credit":
      return <CreditCard card={card} lang={lang} />;
    case "market":
      return (
        <div data-testid="card-market">
          <b>{hi ? "आपके लिए बाज़ार विकल्प" : "Market options matched to your profile"}</b>
          {card.channels.map((c) => (
            <div className="card" style={{ marginTop: 6, padding: 9 }} key={c.src.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                <b style={{ fontSize: 13 }}>{tx(c.title, lang)}</b>
                <span className={"pill " + (c.match ? "ok" : "warn")}>{c.match ? (hi ? "✓ मेल" : "✓ match") : hi ? "जाँचें" : "check"}</span>
              </div>
              <div className="sub">{(hi ? "पात्रता: " : "Eligibility: ") + tx(c.eligibility, lang)}</div>
              <SourceChip src={c.src} />
            </div>
          ))}
          <div className="note">{hi ? "चुने हुए, सत्यापित लिंक। लेन-देन संबंधित प्लेटफ़ॉर्म पर होता है।" : "Curated, validated links, not live brokerage. Transactions happen on the platforms."}</div>
        </div>
      );
    case "setup": {
      const first = card.steps.find((s) => s.src);
      return (
        <div data-testid="card-setup">
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: ".04em", fontSize: 10 }}>{hi ? "गाइडेड पैक" : "Guided pack"}</div>
          <b>{(hi ? "व्यवसाय शुरुआत: " : "Business setup: ") + tx(card.sector, lang)}</b>
          <div style={{ marginTop: 4 }}>
            {card.steps.map((s, i) => (
              <div className="item" key={i}>
                <span className="num">{i + 1}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{tx(s.title, lang)}</div>
                  {s.src ? <SourceChip src={s.src} /> : <span className="muted">{hi ? "अपने बैंक में" : "At your bank"}</span>}
                </div>
              </div>
            ))}
          </div>
          {first?.src && (
            <a className="cta small" style={{ display: "block", textAlign: "center", marginTop: 8, textDecoration: "none" }} href={first.src.url} target="_blank" rel="noopener noreferrer">
              {hi ? "कदम 1 शुरू करें ↗" : "Start step 1 ↗"}
            </a>
          )}
          <div className="note">{hi ? "यह एक तय क्रम वाला पैक है, स्वायत्त एजेंट नहीं।" : "A reviewed, step-by-step sequence, not an autonomous agent."}</div>
        </div>
      );
    }
    case "grounded":
      return (
        <div data-testid="card-grounded">
          <div>{card.text}</div>
          <div style={{ marginTop: 2 }}>{card.sources.map((s) => <SourceChip key={s.id} src={s} />)}</div>
          <div className="muted" style={{ marginTop: 5, fontSize: 10.5 }}>
            {card.verbatim
              ? hi
                ? "✓ स्वीकृत जानकारी, जैसी प्रकाशित है"
                : "✓ Approved text, exactly as published"
              : hi
                ? "✓ जाँचा गया: हर संख्या स्वीकृत स्रोत में है"
                : "✓ Checked: every number is in the approved source"}
          </div>
        </div>
      );
    case "gate":
      return <GateCard card={card} lang={lang} />;
    case "referral":
      return (
        <div data-testid="card-referral">
          <div style={{ fontSize: 11, color: "var(--green)", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".04em" }}>{hi ? "रेफ़रल बन गया" : "Referral created"}</div>
          <dl className="kv" style={{ fontSize: 12, marginTop: 6 }}>
            <dt>{hi ? "केस आईडी" : "Case ID"}</dt>
            <dd data-testid="case-id"><b>{card.caseId}</b></dd>
            <dt>{hi ? "ज़िम्मेदार" : "Owner"}</dt>
            <dd>{tx(card.owner, lang)}</dd>
            <dt>{hi ? "साझा जानकारी" : "Context"}</dt>
            <dd>{tx(card.context, lang)}</dd>
            <dt>SLA</dt>
            <dd>{tx(card.sla, lang)}</dd>
          </dl>
        </div>
      );
    case "doc_result":
      return (
        <div data-testid="card-doc">
          <div style={{ fontWeight: card.ok ? 600 : 400 }}>{(card.ok ? "✓ " : "") + tx(card.text, lang)}</div>
          {card.details.length > 0 && <div className="sub">{card.details.join(" · ")}</div>}
          {card.ok && <div className="muted">{hi ? "पूरा नंबर सहेजा नहीं जाता।" : "Full numbers are never stored."}</div>}
        </div>
      );
    case "doc_picker":
      return <DocPicker uploadId={card.uploadId} lang={lang} />;
    case "cashflow_form":
      return <CashflowForm lang={lang} />;
    case "pack_ready":
      return <div>✓ {(hi ? "तत्परता पैक तैयार: " : "Readiness pack ready: ") + card.filename}</div>;
  }
}

function CreditCard({ card, lang }: { card: Extract<Card, { type: "credit" }>; lang: Lang }) {
  const docs = useApp((s) => s.docs);
  const set = useApp((s) => s.set);
  const hi = lang === "hi";
  const done = card.docs.filter((d) => docs[d.key]).length;
  return (
    <div data-testid="card-credit">
      <b>{hi ? "ऋण तत्परता चेकलिस्ट" : "Credit-readiness checklist"}</b>
      <div className="muted">{hi ? `${lakh(card.goal, lang)} कार्यशील पूंजी के लिए` : `For ${lakh(card.goal, lang)} working capital`}</div>
      <div className="bar" style={{ margin: "7px 0 4px" }}>
        <span style={{ width: `${Math.round((done / card.docs.length) * 100)}%` }} />
      </div>
      <div style={{ fontSize: 12, color: "var(--green)", fontWeight: 700 }} data-testid="ready-count">
        {done} / {card.docs.length} {hi ? "तैयार" : "ready"}
      </div>
      {card.docs.map((d) => {
        const ok = !!docs[d.key];
        return (
          <div className="item" key={d.key}>
            <span className={"st " + (ok ? "ok" : "no")}>{ok ? "✓" : "!"}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13 }}>
                {tx(d.label, lang)}
                {d.selfDeclared && ok && <span className="muted"> · {hi ? "स्व-घोषित" : "self-declared"}</span>}
              </div>
              {!ok && (
                <div style={{ marginTop: 4 }}>
                  {d.template ? (
                    <button className="btn" style={{ fontSize: 12, padding: "5px 10px" }} onClick={startCashflow}>
                      {hi ? "टेम्पलेट भरें" : "Use template"}
                    </button>
                  ) : (
                    <button
                      className="btn"
                      style={{ fontSize: 12, padding: "5px 10px" }}
                      data-testid={`upload-${d.key}`}
                      onClick={() => {
                        set({ expect: d.key });
                        document.getElementById("saathi-file")?.click();
                      }}
                    >
                      {hi ? "📎 अपलोड करें" : "📎 Upload"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div className="card" style={{ marginTop: 8, background: "var(--surface2)" }}>
        <div className="muted">{hi ? "संबंधित योजनाएँ (सिर्फ़ जानकारी)" : "Relevant schemes (information only)"}</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>
          <b>{hi ? "पीएम मुद्रा योजना: " : "PM Mudra Yojana: "}</b>
          {tx(card.tier, lang)}
        </div>
        <SourceChip src={card.mudra} />
        <div style={{ fontSize: 13, marginTop: 6 }}>
          <b>{hi ? "सीजीटीएमएसई: " : "CGTMSE: "}</b>
          {tx(card.cgtmse.text, lang)}
        </div>
        <SourceChip src={card.cgtmse.src} />
      </div>
      <button className="cta small" style={{ marginTop: 8 }} onClick={downloadPack} data-testid="download-pack">
        {hi ? "⬇ तत्परता पैक डाउनलोड करें (PDF)" : "⬇ Download readiness pack (PDF)"}
      </button>
      <div className="note">{hi ? "साथी आपका स्कोर नहीं बनाता और लोन पर फ़ैसला नहीं करता। यह फ़ैसला बैंक का है।" : "Saathi never scores you or decides on a loan. That stays with the lender."}</div>
    </div>
  );
}

function GateCard({ card, lang }: { card: Extract<Card, { type: "gate" }>; lang: Lang }) {
  const [done, setDone] = useState(false);
  const hi = lang === "hi";
  return (
    <div data-testid="card-gate">
      {card.confidence != null && (
        <div className="conf" data-testid="conf-bar">
          <span>
            {hi ? "भरोसा " : "Confidence "}
            {card.confidence.toFixed(2)}
          </span>
          <div className="bar">
            <span style={{ width: `${Math.round(card.confidence * 100)}%` }} />
          </div>
          <span>&lt; 0.70</span>
        </div>
      )}
      <div>{tx(card.text, lang)}</div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <button
          className="cta small"
          disabled={done}
          data-testid="gate-yes"
          onClick={() => {
            setDone(true);
            connectCounsellor(card.question);
          }}
        >
          {hi ? "हाँ, जोड़ें" : "Yes, connect"}
        </button>
        <button
          className="ghost small"
          disabled={done}
          onClick={() => {
            setDone(true);
            declineCounsellor();
          }}
        >
          {hi ? "अभी नहीं" : "Not now"}
        </button>
      </div>
    </div>
  );
}

function DocPicker({ uploadId, lang }: { uploadId: string; lang: Lang }) {
  const [done, setDone] = useState(false);
  return (
    <div data-testid="card-docpicker">
      <div>{lang === "hi" ? "यह कौन सा दस्तावेज़ है?" : "What is this document?"}</div>
      <div className="muted">{lang === "hi" ? "स्वचालित पहचान उपलब्ध नहीं, कृपया चुनें" : "Automatic reading isn’t available for this file; please choose"}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 2, marginTop: 4 }}>
        {["kyc", "udyam", "bank", "itr", "gstc"].map((k) => (
          <button
            key={k}
            className="chip"
            disabled={done}
            onClick={() => {
              setDone(true);
              tagDoc(uploadId, k);
            }}
          >
            {tx(DOCS[k], lang)}
          </button>
        ))}
      </div>
    </div>
  );
}

function CashflowForm({ lang }: { lang: Lang }) {
  const hi = lang === "hi";
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [done, setDone] = useState(false);
  return (
    <div data-testid="card-cashflow">
      <b>{hi ? "सरल नकदी-प्रवाह" : "Simple cash-flow"}</b>
      <div className="field" style={{ marginTop: 6 }}>
        <label>{hi ? "हर महीने की बिक्री (₹)" : "Monthly sales (₹)"}</label>
        <input inputMode="numeric" value={a} onChange={(e) => setA(e.target.value.replace(/[^\d]/g, ""))} disabled={done} aria-label="Monthly sales" />
      </div>
      <div className="field" style={{ marginTop: 6 }}>
        <label>{hi ? "हर महीने का खर्च (₹)" : "Monthly expenses (₹)"}</label>
        <input inputMode="numeric" value={b} onChange={(e) => setB(e.target.value.replace(/[^\d]/g, ""))} disabled={done} aria-label="Monthly expenses" />
      </div>
      <button
        className="cta small"
        style={{ marginTop: 6 }}
        disabled={done || !a || !b}
        onClick={async () => {
          if (await submitCashflow(+a, +b)) setDone(true);
        }}
      >
        {hi ? "सहेजें" : "Save"}
      </button>
    </div>
  );
}
