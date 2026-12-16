"use client";
import { useApp, freshState, mid, type Msg, type Scene, type State } from "./store";
import { speak, stopSpeaking } from "./voice";
import { toast } from "./toast";
import { tx } from "@/lib/i18n/ui";
import type { Card, ChatResponse, DocsState, Trace } from "@/lib/types";

const get = () => useApp.getState();
const set = (p: Partial<State> | ((s: State) => Partial<State>)) => useApp.getState().set(p);
const hi = () => get().lang === "hi";

async function api<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
  const r = await fetch(path, {
    method,
    headers: body instanceof FormData ? undefined : { "content-type": "application/json" },
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j as T;
}

function push(m: Omit<Msg, "id">): string {
  const id = mid();
  set((s) => ({ msgs: [...s.msgs, { id, ...m }] }));
  return id;
}
function removeMsg(id: string) {
  set((s) => ({ msgs: s.msgs.filter((m) => m.id !== id) }));
}
export function setScene(scene: Scene) {
  set({ scene });
}
function addTrace(t: Trace) {
  set((s) => ({ traces: [t, ...s.traces].slice(0, 30) }));
}
function say(text: string) {
  const s = get();
  speak(text, s.lang, !!s.status && s.status.tts !== "browser");
}

export async function loadStatus() {
  try {
    const st = await api<State["status"]>("/api/system/status", undefined, "GET");
    set({ status: st });
  } catch {
    /* header shows "Starting…" */
  }
}

/* ---------------- onboarding ---------------- */
async function ensureSession(): Promise<string> {
  const s = get();
  if (s.sessionId) return s.sessionId;
  const r = await api<{ sessionId: string }>("/api/session", { lang: s.lang, persona: s.persona, partner: s.partner });
  set({ sessionId: r.sessionId });
  return r.sessionId;
}

export async function pickLang(lang: "hi" | "en") {
  set({ lang });
  try {
    await ensureSession();
  } catch (e) {
    toast((e as Error).message);
  }
  set({ screen: "consent", scene: "consent" });
}

export async function giveConsent() {
  const s = get();
  try {
    const sessionId = await ensureSession();
    await api("/api/consent", { sessionId, lang: s.lang, reminders: s.reminders });
    set({ consent: true, screen: "profile", scene: "profile" });
  } catch (e) {
    toast((e as Error).message);
  }
}

export async function saveProfile() {
  const s = get();
  if (!s.profile.name.trim() || !s.profile.district.trim()) {
    toast(hi() ? "नाम और ज़िला भरें" : "Please fill in name and district");
    return;
  }
  try {
    const r = await api<{ docs: DocsState }>("/api/profile", { sessionId: s.sessionId, profile: s.profile });
    set({ profileSaved: true, docs: r.docs, screen: "home", scene: "home" });
  } catch (e) {
    toast((e as Error).message);
  }
}

/** For test prompts and step jumps: silently complete session + consent + profile with the current persona. */
export async function ensureReady() {
  const s = get();
  const sessionId = await ensureSession();
  if (!s.consent) {
    await api("/api/consent", { sessionId, lang: s.lang, reminders: s.reminders });
    set({ consent: true });
  }
  if (!get().profileSaved) {
    const p = get().profile;
    const profile = { ...p, name: p.name || "MSME", district: p.district || "Varanasi, Uttar Pradesh" };
    const r = await api<{ docs: DocsState }>("/api/profile", { sessionId, profile });
    set({ profileSaved: true, docs: r.docs, profile });
  }
}

export async function openChat() {
  await ensureReady();
  set({ screen: "chat" });
}

/* ---------------- chat ---------------- */
function sceneFor(r: ChatResponse): Scene | null {
  if (["out_of_scope", "no_approved_content", "decision_blocked", "low_confidence", "handoff_created"].includes(r.decision)) return "esc";
  const c = r.cards[0];
  if (!c) return null;
  if (c.type === "compliance") return "comp";
  if (c.type === "credit") return "credit";
  if (c.type === "market") return "market";
  if (c.type === "setup") return "setup";
  return null;
}

export async function send(q: string, channel: "text" | "voice" = "text") {
  const text = q.trim();
  if (!text || get().busy) return;
  try {
    await openChat();
  } catch (e) {
    toast((e as Error).message);
    return;
  }
  const s = get();
  set({ lastVoice: channel === "voice" });
  if (s.caseId && s.caseStatus === "in_progress") {
    push({ role: "user", text, via: channel === "voice" ? "voice" : undefined });
    try {
      await api(`/api/cases/${s.caseId}/messages`, { sessionId: s.sessionId, text });
    } catch (e) {
      toast((e as Error).message);
    }
    return;
  }
  set({ busy: true });
  push({ role: "user", text, via: channel === "voice" ? "voice" : undefined });
  const typing = push({ role: "note", text: { en: "Saathi is thinking…", hi: "साथी सोच रहा है…" } });
  try {
    const r = await api<ChatResponse>("/api/chat", { sessionId: s.sessionId, text, lang: s.lang, channel });
    removeMsg(typing);
    push({ role: "bot", cards: r.cards, intent: r.intent, spoken: r.spoken });
    addTrace(r.trace);
    const flags = { ...get().flags };
    r.cards.forEach((c) => {
      if (c.type === "compliance") flags.compliance = true;
      if (c.type === "credit") flags.credit = true;
      if (c.type === "market") flags.market = true;
      if (c.type === "setup") flags.setup = true;
    });
    set({ flags, docs: r.docs || get().docs });
    const sc = sceneFor(r);
    if (sc) setScene(sc);
    if (r.caseId) watchCase(r.caseId);
    if (channel === "voice" && r.spoken) say(r.spoken);
  } catch (e) {
    removeMsg(typing);
    push({ role: "bot", cards: [{ type: "text", text: { en: "Something went wrong: " + (e as Error).message, hi: "कुछ गड़बड़ हुई: " + (e as Error).message } }] });
  } finally {
    set({ busy: false });
  }
}

export async function feedback(msgId: string, up: boolean) {
  const s = get();
  const m = s.msgs.find((x) => x.id === msgId);
  if (!m || m.feedback) return;
  set({ msgs: s.msgs.map((x) => (x.id === msgId ? { ...x, feedback: up ? "up" : "down" } : x)) });
  api("/api/feedback", { sessionId: s.sessionId, up, intent: m.intent }).catch(() => {});
}

export function listen(text: string) {
  say(text);
}

/* ---------------- gate → case ---------------- */
export async function connectCounsellor(question: string) {
  const s = get();
  try {
    const r = await api<{ caseId: string; card: Card }>("/api/cases", { sessionId: s.sessionId, question, lang: s.lang, channel: s.lastVoice ? "voice" : "text" });
    push({ role: "bot", cards: [r.card] });
    setScene("esc");
    watchCase(r.caseId);
    if (s.lastVoice) say(hi() ? `रेफ़रल बन गया। केस आईडी ${r.caseId}। सलाहकार 2 कार्य दिवस में संपर्क करेंगे।` : `Referral created. Case ID ${r.caseId}. A counsellor will respond within 2 working days.`);
  } catch (e) {
    toast((e as Error).message);
  }
}

export function declineCounsellor() {
  push({ role: "bot", cards: [{ type: "text", text: { en: "Okay. You can reach a counsellor any time.", hi: "ठीक है। जब चाहें, सलाहकार से जुड़ सकते हैं।" } }] });
}

let caseStream: EventSource | null = null;
let casePoll: ReturnType<typeof setInterval> | null = null;
const seenCaseMsgs = new Set<string>();

export function watchCase(caseId: string) {
  set({ caseId, caseStatus: "open", counsellor: null });
  caseStream?.close();
  if (casePoll) clearInterval(casePoll);
  const refresh = async () => {
    const s = get();
    if (s.caseId !== caseId) return;
    try {
      const c = await api<{ status: string; counsellor: string | null; messages: { id: string; sender: string; text: string }[] }>(`/api/cases/${caseId}?session=${s.sessionId}`, undefined, "GET");
      const prev = get().caseStatus;
      if (c.status === "in_progress" && prev !== "in_progress") {
        push({
          role: "bot",
          cards: [{ type: "text", text: { en: `${c.counsellor || "A counsellor"} (counsellor) has picked up your case. You can now chat directly.`, hi: `${c.counsellor || "सलाहकार"} (सलाहकार) ने आपका केस ले लिया है। अब आप सीधे बात कर सकते हैं।` } }],
        });
      }
      if (c.status === "resolved" && prev === "in_progress") {
        push({ role: "bot", cards: [{ type: "text", text: { en: "The counsellor closed the case. You’re back with Saathi.", hi: "सलाहकार ने केस बंद किया। आप फिर से साथी से बात कर रहे हैं।" } }] });
      }
      set({ caseStatus: c.status, counsellor: c.counsellor });
      for (const m of c.messages) {
        if (m.sender !== "counsellor" || seenCaseMsgs.has(m.id)) continue;
        seenCaseMsgs.add(m.id);
        push({ role: "counsellor", text: m.text });
        if (get().lastVoice) say(m.text);
      }
    } catch {
      /* transient */
    }
  };
  try {
    caseStream = new EventSource(`/api/stream?topics=case:${caseId}`);
    caseStream.onmessage = refresh;
    caseStream.onerror = () => {
      caseStream?.close();
      caseStream = null;
      if (!casePoll) casePoll = setInterval(refresh, 2000);
    };
  } catch {
    casePoll = setInterval(refresh, 2000);
  }
}

/* ---------------- documents ---------------- */
type DocResponse = { needsType?: boolean; uploadId?: string; note?: string; cards: Card[]; docs?: DocsState; trace?: Trace; recognised?: boolean; creditCard?: Card };

function handleDocResponse(r: DocResponse) {
  if (r.needsType) {
    push({ role: "bot", cards: r.cards });
    return;
  }
  push({ role: "bot", cards: r.cards });
  if (r.trace) addTrace(r.trace);
  if (r.docs) set({ docs: r.docs });
  if (r.recognised) {
    if (!get().flags.credit && r.creditCard) {
      push({ role: "bot", cards: [r.creditCard] });
      set((s) => ({ flags: { ...s.flags, credit: true } }));
    }
    setScene("credit");
    const c = r.cards[0];
    if (get().lastVoice && c && c.type === "doc_result") say(tx(c.text, get().lang));
  }
}

export async function upload(file: File) {
  if (file.size > 10 * 1024 * 1024) {
    toast(hi() ? "फ़ाइल 10 MB से बड़ी है" : "File is larger than 10 MB");
    return;
  }
  try {
    await openChat();
  } catch (e) {
    toast((e as Error).message);
    return;
  }
  const s = get();
  const isImg = file.type.startsWith("image/");
  push({ role: "user", thumb: isImg ? URL.createObjectURL(file) : undefined, fileName: file.name, size: file.size });
  const typing = push({ role: "note", text: { en: "Reading your document…", hi: "आपका दस्तावेज़ पढ़ा जा रहा है…" } });
  const fd = new FormData();
  fd.set("sessionId", s.sessionId!);
  fd.set("file", file);
  fd.set("lang", s.lang);
  if (s.expect) fd.set("expect", s.expect);
  set({ expect: null });
  try {
    const r = await api<DocResponse>("/api/documents", fd);
    removeMsg(typing);
    handleDocResponse(r);
  } catch (e) {
    removeMsg(typing);
    toast((e as Error).message);
  }
}

export async function tagDoc(uploadId: string, type: string) {
  const s = get();
  try {
    const r = await api<DocResponse>("/api/documents/tag", { sessionId: s.sessionId, uploadId, type, lang: s.lang, note: "Manual tag (type picker)" });
    handleDocResponse(r);
  } catch (e) {
    toast((e as Error).message);
  }
}

export function startCashflow() {
  push({ role: "bot", cards: [{ type: "cashflow_form" }] });
}

export async function submitCashflow(sales: number, expenses: number) {
  const s = get();
  try {
    const r = await api<{ surplus: number; docs: DocsState }>("/api/cashflow", { sessionId: s.sessionId, sales, expenses, lang: s.lang });
    set({ docs: r.docs, cash: { sales, expenses, surplus: r.surplus } });
    const amt = r.surplus.toLocaleString("en-IN");
    push({
      role: "bot",
      cards: [{ type: "text", text: { en: `Cash-flow prepared: monthly surplus ₹${amt}. Added to your readiness pack.`, hi: `नकदी-प्रवाह बन गया: हर महीने बचत ₹${amt}। यह आपके तत्परता पैक में जुड़ गया।` } }],
    });
    return true;
  } catch (e) {
    toast((e as Error).message);
    return false;
  }
}

export async function downloadPack() {
  const s = get();
  try {
    const r = await fetch(`/api/pack?session=${s.sessionId}&lang=${s.lang}`);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "HTTP " + r.status);
    const blob = await r.blob();
    const name = (r.headers.get("content-disposition") || "").match(/filename="([^"]+)"/)?.[1] || "Credit_Readiness_Pack.pdf";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    set((st) => ({ flags: { ...st.flags, pack: true } }));
    push({ role: "bot", cards: [{ type: "pack_ready", filename: name }] });
  } catch (e) {
    toast((hi() ? "पैक नहीं बना: " : "Pack failed: ") + (e as Error).message);
  }
}

/* ---------------- plan, settings, personas ---------------- */
export function sendReminder(text: string) {
  const s = get();
  set({ notif: text });
  api("/api/events", { sessionId: s.sessionId, type: "reminder", lang: s.lang }).catch(() => {});
  setTimeout(() => set({ notif: null }), 5000);
}

export function logPlanView(done: number) {
  const s = get();
  if (s.sessionId) api("/api/events", { sessionId: s.sessionId, type: "plan_view", lang: s.lang, detail: { done } }).catch(() => {});
}

export async function withdrawConsent() {
  const s = get();
  try {
    const r = await api<{ profileDeleted: boolean; documentsDeleted: number }>("/api/consent", { sessionId: s.sessionId }, "DELETE");
    toast(hi() ? `सहमति वापस ली गई। प्रोफ़ाइल और ${r.documentsDeleted} दस्तावेज़ हटाए गए।` : `Consent withdrawn. Profile and ${r.documentsDeleted} document(s) deleted.`);
    resetPhone(s.persona, s.lang);
  } catch (e) {
    toast((e as Error).message);
  }
}

export function resetPhone(persona: State["persona"], lang?: "hi" | "en") {
  stopSpeaking();
  caseStream?.close();
  if (casePoll) clearInterval(casePoll);
  casePoll = null;
  seenCaseMsgs.clear();
  const f = freshState(persona);
  set({ ...f, lang: lang || f.lang });
}

export function loadPersona(p: State["persona"]) {
  resetPhone(p);
}
