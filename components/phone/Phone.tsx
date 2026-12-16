"use client";
import { useEffect } from "react";
import { useApp, type Screen } from "@/lib/client/store";
import { giveConsent, logPlanView, openChat, pickLang, saveProfile, send, sendReminder, setScene, upload, withdrawConsent } from "@/lib/client/actions";
import { OPT, T, lakh, tx } from "@/lib/i18n/ui";
import { goalOf } from "@/lib/rules/engine";
import { ChatScreen } from "./Chat";
import type { Lang } from "@/lib/types";

function Header({ sub }: { sub?: string }) {
  const { lang, set, screen, consent } = useApp();
  return (
    <div className="ahead">
      <div className="orb" />
      <div style={{ minWidth: 0 }}>
        <b>MSME Saathi</b>
        <small>{sub || (lang === "hi" ? "आपका MSME साथी" : "Your MSME companion")}</small>
      </div>
      <button className="iconbtn" style={{ marginLeft: "auto" }} aria-label="Switch language" data-testid="lang-toggle" onClick={() => set({ lang: lang === "hi" ? "en" : "hi" })}>
        {lang === "hi" ? "EN" : "हि"}
      </button>
      {consent && screen !== "settings" && (
        <button className="iconbtn" aria-label="Privacy and consent settings" onClick={() => set({ screen: "settings" })} data-testid="settings">
          ⚙
        </button>
      )}
    </div>
  );
}

function TabBar() {
  const { screen, lang, set } = useApp();
  const tabs: [Screen, string, { en: string; hi: string }][] = [
    ["home", "⌂", T.home],
    ["chat", "✉", T.chat],
    ["plan", "✓", T.plan],
  ];
  return (
    <div className="tabbar">
      {tabs.map(([k, i, l]) => (
        <button
          key={k}
          className={screen === k ? "on" : ""}
          data-testid={`tab-${k}`}
          onClick={() => {
            if (k === "chat") openChat();
            else set({ screen: k });
            if (k === "plan") setScene("track");
            if (k === "home") setScene("home");
          }}
        >
          {i} {tx(l, lang)}
        </button>
      ))}
    </div>
  );
}

function Welcome() {
  return (
    <>
      <Header />
      <div className="pbody" style={{ justifyContent: "center", textAlign: "center", gap: 12 }}>
        <div className="orb lg" style={{ margin: "0 auto 6px" }} />
        <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: "-.02em" }}>Welcome to MSME Saathi</h2>
        <div lang="hi" style={{ fontWeight: 600 }}>MSME साथी में आपका स्वागत है</div>
        <p className="muted" style={{ margin: "4px 0" }}>
          Choose your language · <span lang="hi">अपनी भाषा चुनें</span>
        </p>
        <button className="ghost" onClick={() => pickLang("en")} data-testid="pick-en">
          English
        </button>
        <button className="cta" lang="hi" onClick={() => pickLang("hi")} data-testid="pick-hi">
          हिन्दी
        </button>
        <p className="muted">Opened from the SIDBI website</p>
      </div>
    </>
  );
}

function Consent() {
  const { lang, consent, reminders, set } = useApp();
  const [agree, setAgree] = [consent, (v: boolean) => set({ consent: v })];
  return (
    <>
      <Header />
      <div className="pbody">
        <h3 style={{ margin: 0 }}>{tx(T.consent, lang)}</h3>
        <div className="card">
          <b>{tx(T.collect, lang)}</b>
          <div className="sub">{tx(T.collectX, lang)}</div>
        </div>
        <div className="card">
          <b>{tx(T.why, lang)}</b>
          <div className="sub">{tx(T.whyX, lang)}</div>
        </div>
        <div className="card toggle">
          <div>
            <b>{lang === "hi" ? "मेरी भाषा में याद दिलाएँ" : "Reminders in my language"}</b>
            <div className="muted">{tx(T.withdraw, lang)}</div>
          </div>
          <button className="sw" aria-pressed={reminders} aria-label="Reminders" onClick={() => set({ reminders: !reminders })} />
        </div>
        <div className="card toggle">
          <b>{tx(T.agree, lang)}</b>
          <button className="sw" aria-pressed={agree} aria-label={tx(T.agree, lang)} data-testid="agree" onClick={() => setAgree(!agree)} />
        </div>
        <div style={{ flex: 1 }} />
        <div className="muted" style={{ textAlign: "center" }}>
          {lang === "hi" ? "सहमति संस्करण consent-v1.0 · उद्देश्य-सीमित" : "Consent version consent-v1.0 · purpose-limited"}
        </div>
        <button className="cta" disabled={!agree} onClick={giveConsent} data-testid="continue">
          {tx(T.cont, lang)}
        </button>
      </div>
    </>
  );
}

function Select({ k, lbl }: { k: "stage" | "sector" | "udyam" | "turn" | "goal"; lbl: { en: string; hi: string } }) {
  const { profile, lang, set } = useApp();
  return (
    <div className="field">
      <label>{tx(lbl, lang)}</label>
      <select aria-label={tx(lbl, lang)} value={profile[k]} onChange={(e) => set({ profile: { ...profile, [k]: e.target.value } })}>
        {Object.entries(OPT[k]).map(([v, o]) => (
          <option key={v} value={v}>
            {tx(o, lang)}
          </option>
        ))}
      </select>
    </div>
  );
}

function ProfileScreen() {
  const { profile, lang, set } = useApp();
  const hi = lang === "hi";
  return (
    <>
      <Header />
      <div className="pbody">
        <h3 style={{ margin: 0 }}>{tx(T.profile, lang)}</h3>
        <div className="bar">
          <span style={{ width: "66%", background: "var(--blue)" }} />
        </div>
        <div className="field">
          <label>{hi ? "नाम" : "Name"}</label>
          <input value={profile.name} maxLength={40} aria-label="Name" onChange={(e) => set({ profile: { ...profile, name: e.target.value } })} />
        </div>
        <Select k="stage" lbl={T.f_stage} />
        <Select k="sector" lbl={T.f_sector} />
        <div className="field">
          <label>{tx(T.f_district, lang)}</label>
          <input value={profile.district} maxLength={60} aria-label={tx(T.f_district, lang)} onChange={(e) => set({ profile: { ...profile, district: e.target.value } })} />
        </div>
        <Select k="udyam" lbl={T.f_udyam} />
        <Select k="turn" lbl={T.f_turn} />
        <Select k="goal" lbl={T.f_goal} />
        <div className="field toggle">
          <div>
            <label>{tx(T.f_fin, lang)}</label>
            <span className="sub">{hi ? "वैकल्पिक · नहीं लिया गया" : "Optional · not collected"}</span>
          </div>
          <span className="pill warn">{tx(T.skipped, lang)}</span>
        </div>
        <button className="cta" onClick={saveProfile} data-testid="save-profile">
          {tx(T.save, lang)}
        </button>
      </div>
    </>
  );
}

function Home() {
  const { profile: P, lang } = useApp();
  const hi = lang === "hi";
  const asp = P.stage === "aspiring";
  const rq = asp
    ? {
        t: T.p_setup,
        s: hi ? "पहले कदम, आधिकारिक लिंक के साथ" : "First steps, with official links",
        q: hi ? `मैं ${tx(OPT.sector[P.sector], "hi")} इकाई शुरू करना चाहता हूँ। कहाँ से शुरू करूँ?` : `I want to start a ${tx(OPT.sector[P.sector], "en").toLowerCase()} unit. Where do I begin?`,
      }
    : {
        t: T.a_comp,
        s: hi ? "अनुपालन जाँच · कारोबार बढ़ रहा है" : "Compliance check · turnover is growing",
        q: hi ? "मेरा टर्नओवर बढ़ रहा है। अब मुझे कौन-कौन से अनुपालन करने होंगे?" : "My turnover is growing. What compliance do I need now?",
      };
  const goal = goalOf(P);
  const tiles: [{ en: string; hi: string }, { en: string; hi: string }, string][] = [
    [T.a_comp, T.agent, hi ? "मुझे कौन-कौन से अनुपालन करने होंगे?" : "What compliance do I need?"],
    [T.a_cred, T.agent, hi ? "लोन के लिए क्या तैयारी करूँ?" : "How do I get ready for a loan?"],
    [T.a_mkt, T.agent, hi ? "मैं अपने उत्पाद और कहाँ बेच सकती हूँ?" : "Where else can I sell my products?"],
    [T.p_setup, T.pack, hi ? "नया व्यवसाय शुरू करने के कदम बताइए" : "What are the steps to start a new business?"],
    [T.p_ref, T.pack, hi ? "मैं किसी सलाहकार से बात करना चाहती हूँ" : "I want to talk to a counsellor"],
  ];
  return (
    <>
      <Header />
      <div className="pbody">
        <h3 style={{ margin: 0, fontSize: 19 }}>{tx(T.hello, lang).replace("{n}", P.name || "")} 👋</h3>
        <button className="reco" onClick={() => send(rq.q)} data-testid="reco">
          <div style={{ fontSize: 10, opacity: 0.85, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>1 · {tx(T.first, lang)}</div>
          <b style={{ fontSize: 15 }}>{tx(rq.t, lang)}</b>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{rq.s}</div>
        </button>
        {!asp && (
          <button className="tile" onClick={() => send(hi ? `मुझे ${lakh(goal, "hi")} की कार्यशील पूंजी चाहिए। क्या तैयारी करूँ?` : `I need ${lakh(goal, "en")} working capital. What should I prepare?`)} data-testid="credit-tile">
            <span className="kind">2 · {tx(T.a_cred, lang)}</span>
            <b>{hi ? `${lakh(goal, "hi")} के लिए ऋण तत्परता` : `Credit readiness for ${lakh(goal, "en")}`}</b>
          </button>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {tiles.map(([t, k, q]) => (
            <button key={t.en} className="tile" onClick={() => send(q)}>
              <span className="kind">{tx(k, lang)}</span>
              <b>{tx(t, lang)}</b>
            </button>
          ))}
          <button
            className="tile"
            onClick={async () => {
              await openChat();
              document.getElementById("saathi-file")?.click();
            }}
          >
            <span className="kind">⇪ {hi ? "पायलट विस्तार" : "Pilot extension"}</span>
            <b>{hi ? "दस्तावेज़ / फ़ोटो भेजें" : "Upload document / photo"}</b>
          </button>
        </div>
      </div>
      <TabBar />
    </>
  );
}

function Plan() {
  const { flags: F, docs, caseId, caseStatus, lang } = useApp();
  const hi = lang === "hi";
  const items: [boolean | "prog", { en: string; hi: string }][] = [
    [true, { en: "Profile completed", hi: "प्रोफ़ाइल पूरी" }],
    [!!F.compliance, { en: "Compliance checklist reviewed", hi: "अनुपालन चेकलिस्ट देखी" }],
    [!!F.pack, { en: "Readiness pack downloaded", hi: "तत्परता पैक डाउनलोड" }],
    [!!docs.bank, { en: "Bank statements uploaded", hi: "बैंक स्टेटमेंट अपलोड" }],
    [!!docs.cashflow, { en: "Prepare cash-flow statement", hi: "नकदी-प्रवाह विवरण बनाएँ" }],
    [!!docs.itr, { en: "Add ITR copies", hi: "आयकर रिटर्न की प्रतियाँ जोड़ें" }],
    [caseId ? (caseStatus === "resolved" ? true : "prog") : false, { en: "Counsellor session" + (caseId ? " · " + caseId : ""), hi: "सलाहकार सत्र" + (caseId ? " · " + caseId : "") }],
  ];
  if (F.market) items.push(["prog", { en: "GeM seller onboarding", hi: "जीईएम विक्रेता पंजीकरण" }]);
  const done = items.filter((i) => i[0] === true).length;
  const next = items.find((i) => i[0] !== true);
  useEffect(() => {
    logPlanView(done);
  }, [done]);
  return (
    <>
      <Header />
      <div className="pbody">
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="ring" style={{ background: `conic-gradient(var(--green) ${(done / items.length) * 360}deg,var(--line) 0)` }}>
            <div className="ring" style={{ width: 42, height: 42, background: "var(--surface)" }} data-testid="plan-ring">
              {done}/{items.length}
            </div>
          </div>
          <div>
            <b style={{ fontSize: 16 }}>{tx(T.myplan, lang)}</b>
            <div className="muted">{hi ? "आज अपडेट" : "Updated today"}</div>
          </div>
        </div>
        <div className="card">
          {items.map(([st, t], i) => (
            <div className="item" key={i}>
              <span className={"st " + (st === true ? "ok" : st === "prog" ? "prog" : "no")}>{st === true ? "✓" : st === "prog" ? "…" : "○"}</span>
              <div style={{ fontSize: 13, flex: 1 }}>
                {tx(t, lang)}
                {next && next[1] === t && <span className="pill info" style={{ marginLeft: 6 }}>{hi ? "अगला" : "next"}</span>}
                {st === "prog" && <span className="pill warn" style={{ marginLeft: 6 }}>{hi ? "जारी" : "in progress"}</span>}
              </div>
            </div>
          ))}
        </div>
        <button
          className="ghost small"
          data-testid="send-reminder"
          onClick={() => sendReminder((hi ? "याद दिलाना: " : "Reminder: ") + (next ? tx(next[1], lang) + (hi ? " — आज 5 मिनट लगाएँ।" : " — take 5 minutes today.") : hi ? "सब पूरा!" : "All done!"))}
        >
          {hi ? "🔔 याद दिलाना भेजें (डेमो)" : "🔔 Send reminder now (demo)"}
        </button>
      </div>
      <TabBar />
    </>
  );
}

function Settings() {
  const { lang, reminders, set } = useApp();
  const hi = lang === "hi";
  return (
    <>
      <Header sub={hi ? "गोपनीयता और सहमति" : "Privacy and consent"} />
      <div className="pbody">
        <div className="card">
          <b>{tx(T.consent, lang)}</b>
          <div className="sub">{hi ? "उद्देश्य: सही चेकलिस्ट और अगले कदम सुझाना · संस्करण consent-v1.0" : "Purpose: suggest the right checklists and next steps · version consent-v1.0"}</div>
          <div className="muted" style={{ marginTop: 4 }}>{tx(T.withdraw, lang)}</div>
        </div>
        <div className="card toggle">
          <b>{hi ? "मेरी भाषा में याद दिलाएँ" : "Reminders in my language"}</b>
          <button className="sw" aria-pressed={reminders} aria-label="Reminders" onClick={() => set({ reminders: !reminders })} />
        </div>
        <div className="card">
          <b>{hi ? "सहमति वापस लें" : "Withdraw consent"}</b>
          <div className="sub">{hi ? "आपकी प्रोफ़ाइल और सभी दस्तावेज़ तुरंत हटा दिए जाएँगे। यह लॉग में दर्ज होगा।" : "Your profile and all documents are deleted immediately. This is recorded in the audit log."}</div>
          <button className="ghost small" style={{ marginTop: 8, color: "var(--red)", borderColor: "var(--red)" }} onClick={withdrawConsent} data-testid="withdraw">
            {hi ? "सहमति वापस लें और डेटा हटाएँ" : "Withdraw consent and delete my data"}
          </button>
        </div>
        <button className="ghost small" onClick={() => set({ screen: "home" })}>
          ← {hi ? "वापस" : "Back"}
        </button>
      </div>
    </>
  );
}

function SourceSheet({ lang }: { lang: Lang }) {
  const { sheet, set } = useApp();
  if (!sheet) return null;
  const hi = lang === "hi";
  return (
    <>
      <div className="scrim" onClick={() => set({ sheet: null })} />
      <div className="sheet" role="dialog" aria-label="Official source" data-testid="source-sheet">
        <div className="eyebrow" style={{ fontSize: 10.5 }}>{hi ? "आधिकारिक स्रोत" : "Official source"}</div>
        <b style={{ fontSize: 16 }}>{tx(sheet.title, lang)}</b>
        <dl className="kv" style={{ fontSize: 12.5, marginTop: 8 }}>
          <dt>{hi ? "स्रोत" : "Source"}</dt>
          <dd>{sheet.source}</dd>
          <dt>{hi ? "सामग्री" : "Content"}</dt>
          <dd>{hi ? "स्वीकृत SIDBI सामग्री सेट" : "Approved SIDBI content set"}</dd>
          <dt>{hi ? "संस्करण" : "Version"}</dt>
          <dd data-testid="sheet-version">{sheet.version}</dd>
          <dt>{hi ? "अंतिम जाँच" : "Last verified"}</dt>
          <dd>{sheet.verifiedOn}</dd>
        </dl>
        {sheet.needsVerification && (
          <div className="note" style={{ marginTop: 8 }}>{hi ? "डेमो सामग्री: SIDBI द्वारा अंतिम सत्यापन बाकी" : "Demo content: final SIDBI verification pending"}</div>
        )}
        <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
          <a className="cta small" style={{ textAlign: "center", textDecoration: "none" }} href={sheet.url} target="_blank" rel="noopener noreferrer">
            {hi ? "आधिकारिक पेज खोलें ↗" : "Open official page ↗"}
          </a>
          <button className="ghost small" onClick={() => set({ sheet: null })}>
            {hi ? "बंद करें" : "Close"}
          </button>
        </div>
      </div>
    </>
  );
}

export default function Phone() {
  const { screen, lang, notif, caseStatus } = useApp();
  const hi = lang === "hi";
  const sub = caseStatus === "in_progress" ? (hi ? "सलाहकार से जुड़े हैं" : "Connected to counsellor") : hi ? "3 AI एजेंट · 2 पैक" : "3 AI agents · 2 packs";
  return (
    <div className="phone" data-testid="phone">
      <div className="screen" lang={lang}>
        <div className="notch" />
        <div className="sbar">
          <span>9:41</span>
          <span>5G ▮▮▮</span>
        </div>
        {screen === "welcome" && <Welcome />}
        {screen === "consent" && <Consent />}
        {screen === "profile" && <ProfileScreen />}
        {screen === "home" && <Home />}
        {screen === "chat" && (
          <>
            <Header sub={sub} />
            <ChatScreen />
            <TabBar />
          </>
        )}
        {screen === "plan" && <Plan />}
        {screen === "settings" && <Settings />}
        {notif && (
          <div className="notif" role="status" data-testid="notif">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div className="orb sm" />
              <b>MSME Saathi</b>
              <span className="muted" style={{ marginLeft: "auto" }}>{hi ? "अभी" : "now"}</span>
            </div>
            <div style={{ marginTop: 3 }}>{notif}</div>
          </div>
        )}
        <SourceSheet lang={lang} />
        <input
          id="saathi-file"
          type="file"
          accept="image/*,application/pdf"
          style={{ display: "none" }}
          aria-label="Upload a document or photo"
          data-testid="file-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) upload(f);
          }}
        />
      </div>
    </div>
  );
}
