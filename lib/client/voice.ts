"use client";
/**
 * Voice in the browser.
 *  - STT "browser": Web Speech API (webkitSpeechRecognition, hi-IN / en-IN) with live interim text.
 *  - STT server (Bhashini/Azure): MediaRecorder → decoded → 16 kHz mono WAV → /api/stt.
 *  - TTS: /api/tts when a server provider is active, else speechSynthesis with a hi-IN voice.
 */
import type { Lang } from "@/lib/types";

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
};

export interface VoiceHandlers {
  onInterim(text: string): void;
  onFinal(text: string): void;
  onState(listening: boolean): void;
  onError(msg: string): void;
}

let rec: SR | null = null;
let media: { stop(): void } | null = null;

export function browserSttAvailable(): boolean {
  return typeof window !== "undefined" && !!((window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition || (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition);
}

export function stopListening() {
  if (rec) rec.stop();
  if (media) media.stop();
}

export function startBrowserStt(lang: Lang, h: VoiceHandlers) {
  const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
  if (!Ctor) {
    h.onError(lang === "hi" ? "इस ब्राउज़र में आवाज़ उपलब्ध नहीं है; कृपया लिखें" : "Voice isn’t available in this browser; please type");
    return;
  }
  let finalText = "";
  rec = new Ctor();
  rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    let interim = "";
    finalText = "";
    for (const r of Array.from(e.results)) {
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    h.onInterim(finalText || interim);
  };
  rec.onerror = (e) => {
    const denied = e.error === "not-allowed" || e.error === "service-not-allowed";
    h.onError(
      denied
        ? lang === "hi"
          ? "माइक की अनुमति नहीं मिली। आप लिखकर पूछ सकते हैं।"
          : "Microphone permission denied. You can keep typing."
        : e.error === "no-speech"
          ? lang === "hi"
            ? "कुछ सुनाई नहीं दिया। फिर से माइक दबाएँ।"
            : "Didn’t catch that. Tap the mic again."
          : (lang === "hi" ? "माइक: " : "Mic: ") + e.error,
    );
  };
  rec.onend = () => {
    h.onState(false);
    rec = null;
    if (finalText.trim()) h.onFinal(finalText.trim());
  };
  h.onState(true);
  try {
    rec.start();
  } catch {
    h.onState(false);
  }
}

/** Record with MediaRecorder, convert to 16 kHz mono WAV, send to the server STT provider. Stops after maxMs or on stopListening(). */
export async function startServerStt(lang: Lang, h: VoiceHandlers, maxMs = 8000) {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    h.onError(lang === "hi" ? "माइक की अनुमति नहीं मिली। आप लिखकर पूछ सकते हैं।" : "Microphone permission denied. You can keep typing.");
    return;
  }
  const mr = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  mr.ondataavailable = (e) => chunks.push(e.data);
  const timer = setTimeout(() => mr.state === "recording" && mr.stop(), maxMs);
  media = { stop: () => mr.state === "recording" && mr.stop() };
  mr.onstop = async () => {
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    media = null;
    h.onState(false);
    h.onInterim(lang === "hi" ? "पहचान रहे हैं…" : "Transcribing…");
    try {
      const wav = await toWav16k(new Blob(chunks, { type: mr.mimeType }));
      const r = await fetch(`/api/stt?lang=${lang}`, { method: "POST", body: wav, headers: { "content-type": "audio/wav" } });
      const j = await r.json();
      if (!r.ok || !j.text) throw new Error(j.error || "empty");
      h.onFinal(j.text);
    } catch (e) {
      h.onInterim("");
      h.onError((lang === "hi" ? "आवाज़ पहचान नहीं हुई, कृपया लिखें: " : "Couldn’t transcribe, please type: ") + (e as Error).message);
    }
  };
  h.onState(true);
  mr.start();
}

async function toWav16k(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  const out = await off.startRendering();
  ctx.close();
  const pcm = out.getChannelData(0);
  const ab = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(ab);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([ab], { type: "audio/wav" });
}

let audioEl: HTMLAudioElement | null = null;

export async function speak(text: string, lang: Lang, serverTts: boolean) {
  if (!text) return;
  stopSpeaking();
  if (serverTts) {
    try {
      const r = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1500), lang }) });
      if (r.ok) {
        audioEl = new Audio(URL.createObjectURL(await r.blob()));
        await audioEl.play();
        return;
      }
    } catch {
      /* fall through to the browser voice */
    }
  }
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "hi" ? "hi-IN" : "en-IN";
  const voices = speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang === u.lang) || voices.find((x) => x.lang.startsWith(lang));
  if (v) u.voice = v;
  u.rate = lang === "hi" ? 0.95 : 1;
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (audioEl) {
    audioEl.pause();
    audioEl = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) speechSynthesis.cancel();
}
