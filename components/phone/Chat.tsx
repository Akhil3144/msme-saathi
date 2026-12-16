"use client";
import { useEffect, useRef, useState } from "react";
import { useApp, type Msg } from "@/lib/client/store";
import { feedback, listen, send } from "@/lib/client/actions";
import { browserSttAvailable, startBrowserStt, startServerStt, stopListening } from "@/lib/client/voice";
import { toast } from "@/lib/client/toast";
import { T, tx } from "@/lib/i18n/ui";
import { CardView, cardText } from "./Cards";
import type { Lang } from "@/lib/types";

function BotMsg({ m, lang }: { m: Msg; lang: Lang }) {
  const hi = lang === "hi";
  const spoken = m.spoken || (m.cards || []).map((c) => cardText(c, lang)).filter(Boolean).join(" ");
  const interactive = (m.cards || []).some((c) => c.type === "doc_picker" || c.type === "cashflow_form");
  return (
    <div className="msg b" data-testid="bot-msg">
      {(m.cards || []).map((c, i) => (
        <div key={i} style={i ? { marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--line)" } : undefined}>
          <CardView card={c} lang={lang} />
        </div>
      ))}
      {!interactive && spoken && (
        <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 4 }}>
          <button className="chip" onClick={() => listen(spoken)} aria-label="Read aloud" data-testid="listen">
            🔊 {hi ? "सुनें" : "Listen"}
          </button>
          {m.intent && (
            <span style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
              <button className="chip" style={{ background: m.feedback === "up" ? "var(--green-soft)" : undefined }} aria-label="Helpful" disabled={!!m.feedback} onClick={() => feedback(m.id, true)}>
                👍
              </button>
              <button className="chip" style={{ background: m.feedback === "down" ? "var(--amber-soft)" : undefined }} aria-label="Not helpful" disabled={!!m.feedback} onClick={() => feedback(m.id, false)}>
                👎
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function ChatScreen() {
  const { msgs, lang, busy, listening, interim, caseStatus, counsellor, status, set } = useApp();
  const [text, setText] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const hi = lang === "hi";
  const live = caseStatus === "in_progress";

  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" });
  }, [msgs.length]);
  useEffect(() => {
    if (interim) setText(interim);
  }, [interim]);

  const submit = (channel: "text" | "voice") => {
    const v = text.trim();
    if (!v) return;
    setText("");
    set({ interim: "" });
    send(v, channel);
  };

  const mic = () => {
    if (listening) {
      stopListening();
      return;
    }
    const handlers = {
      onInterim: (t: string) => set({ interim: t }),
      onFinal: (t: string) => {
        set({ interim: "" });
        setText("");
        send(t, "voice");
      },
      onState: (l: boolean) => set({ listening: l }),
      onError: (m: string) => {
        set({ listening: false });
        toast(m);
      },
    };
    if (status && status.stt !== "browser") startServerStt(lang, handlers);
    else if (browserSttAvailable()) startBrowserStt(lang, handlers);
    else toast(hi ? "इस ब्राउज़र में आवाज़ उपलब्ध नहीं है; कृपया लिखें (Chrome इस्तेमाल करें)" : "Voice isn’t available in this browser; please type (use Chrome)");
  };

  return (
    <>
      <div className="pbody" ref={body} aria-live="polite" data-testid="chat-body">
        {msgs.length === 0 && (
          <div className="msg b">
            {hi
              ? "नमस्ते! अपने व्यवसाय के बारे में कुछ भी पूछें, बोलकर या लिखकर। आप दस्तावेज़ की फ़ोटो भी भेज सकते हैं।"
              : "Namaste! Ask anything about your business, by voice or text. You can also send a photo of a document."}
          </div>
        )}
        {msgs.map((m) =>
          m.role === "user" ? (
            <div className="msg u" key={m.id} data-testid="user-msg">
              {m.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.thumb} className="thumb" alt="Uploaded document" />
              ) : m.fileName ? (
                <div>📄 {m.fileName}</div>
              ) : (
                tx(m.text, lang)
              )}
              {m.size != null && <span className="via">{Math.round(m.size / 1024)} KB</span>}
              {m.via === "voice" && <span className="via" data-testid="via-voice">🎙 {hi ? "आवाज़ से" : "by voice"}</span>}
            </div>
          ) : m.role === "counsellor" ? (
            <div className="msg c" key={m.id} data-testid="counsellor-msg">
              <b style={{ fontSize: 11, display: "block" }}>👤 {counsellor || (hi ? "सलाहकार" : "Counsellor")}</b>
              {tx(m.text, lang)}
            </div>
          ) : m.role === "note" ? (
            <div className="msg n" key={m.id}>
              {tx(m.text, lang)}
            </div>
          ) : (
            <BotMsg key={m.id} m={m} lang={lang} />
          ),
        )}
      </div>
      <div className="composer">
        <button className="ibtn" aria-label="Upload a document or photo" title="Upload a document or photo (pilot extension)" onClick={() => document.getElementById("saathi-file")?.click()} data-testid="attach">
          📎
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={listening ? (hi ? "सुन रहे हैं…" : "Listening…") : live ? (hi ? "सलाहकार को लिखें…" : "Message your counsellor…") : tx(T.ph, lang)}
          aria-label="Message"
          maxLength={500}
          data-testid="composer"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) submit("text");
          }}
        />
        <button className={"ibtn" + (listening ? " live" : "")} aria-label={listening ? "Stop listening" : "Speak"} title="Speak (pilot extension)" onClick={mic} data-testid="mic">
          🎙
        </button>
        <button className="ibtn send" aria-label="Send" disabled={busy || !text.trim()} onClick={() => submit("text")} data-testid="send">
          ➤
        </button>
      </div>
    </>
  );
}
