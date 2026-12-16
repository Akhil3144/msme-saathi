/**
 * Speech providers. "browser" means the Web Speech API runs in Chrome (hi-IN / en-IN) and the server is not involved:
 * it needs no keys and is the guaranteed fallback.
 * "bhashini" is the Government of India language platform (recommended India-sovereign option).
 * "azure" is Azure AI Speech (centralindia region by default).
 * Server providers expect 16 kHz mono WAV, which the browser produces before upload.
 */
import type { Lang } from "@/lib/types";
import type { STT, TTS } from "./types";

const env = (k: string, d = "") => (process.env[k] || d).trim();
const TIMEOUT = 15_000;

/* ---------------- Bhashini (ULCA pipeline) ---------------- */
type BhashiniCfg = { callbackUrl: string; authName: string; authValue: string; serviceId: string };
const bhashiniCache = new Map<string, { cfg: BhashiniCfg; at: number }>();

async function bhashiniConfig(task: "asr" | "tts", lang: Lang): Promise<BhashiniCfg> {
  const key = task + ":" + lang;
  const hit = bhashiniCache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.cfg;
  const r = await fetch("https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline", {
    method: "POST",
    headers: { "content-type": "application/json", userID: env("BHASHINI_USER_ID"), ulcaApiKey: env("BHASHINI_ULCA_API_KEY") },
    body: JSON.stringify({
      pipelineTasks: [{ taskType: task, config: { language: { sourceLanguage: lang } } }],
      pipelineRequestConfig: { pipelineId: env("BHASHINI_PIPELINE_ID", "64392f96daac500b55c543cd") },
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!r.ok) throw new Error("Bhashini config HTTP " + r.status);
  const j = await r.json();
  const ep = j.pipelineInferenceAPIEndPoint;
  const cfg: BhashiniCfg = {
    callbackUrl: ep.callbackUrl,
    authName: ep.inferenceApiKey.name,
    authValue: ep.inferenceApiKey.value,
    serviceId: j.pipelineResponseConfig[0].config[0].serviceId,
  };
  bhashiniCache.set(key, { cfg, at: Date.now() });
  return cfg;
}

class BhashiniSTT implements STT {
  provider = "bhashini";
  async transcribe(audio: Buffer, lang: Lang) {
    const c = await bhashiniConfig("asr", lang);
    const r = await fetch(c.callbackUrl, {
      method: "POST",
      headers: { "content-type": "application/json", [c.authName]: c.authValue },
      body: JSON.stringify({
        pipelineTasks: [{ taskType: "asr", config: { language: { sourceLanguage: lang }, serviceId: c.serviceId, audioFormat: "wav", samplingRate: 16000 } }],
        inputData: { audio: [{ audioContent: audio.toString("base64") }] },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!r.ok) throw new Error("Bhashini ASR HTTP " + r.status);
    const j = await r.json();
    return String(j.pipelineResponse?.[0]?.output?.[0]?.source || "");
  }
}

class BhashiniTTS implements TTS {
  provider = "bhashini";
  async speak(text: string, lang: Lang) {
    const c = await bhashiniConfig("tts", lang);
    const r = await fetch(c.callbackUrl, {
      method: "POST",
      headers: { "content-type": "application/json", [c.authName]: c.authValue },
      body: JSON.stringify({
        pipelineTasks: [{ taskType: "tts", config: { language: { sourceLanguage: lang }, serviceId: c.serviceId, gender: "female" } }],
        inputData: { input: [{ source: text }] },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!r.ok) throw new Error("Bhashini TTS HTTP " + r.status);
    const j = await r.json();
    return { audio: Buffer.from(j.pipelineResponse?.[0]?.audio?.[0]?.audioContent || "", "base64"), mime: "audio/wav" };
  }
}

/* ---------------- Azure AI Speech ---------------- */
class AzureSTT implements STT {
  provider = "azure";
  async transcribe(audio: Buffer, lang: Lang) {
    const region = env("AZURE_SPEECH_REGION", "centralindia");
    const r = await fetch(
      `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${lang === "hi" ? "hi-IN" : "en-IN"}`,
      {
        method: "POST",
        headers: { "Ocp-Apim-Subscription-Key": env("AZURE_SPEECH_KEY"), "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000" },
        body: new Uint8Array(audio),
        signal: AbortSignal.timeout(TIMEOUT),
      },
    );
    if (!r.ok) throw new Error("Azure STT HTTP " + r.status);
    const j = await r.json();
    return String(j.DisplayText || "");
  }
}

function xmlEsc(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

class AzureTTS implements TTS {
  provider = "azure";
  async speak(text: string, lang: Lang) {
    const region = env("AZURE_SPEECH_REGION", "centralindia");
    const voice = lang === "hi" ? "hi-IN-SwaraNeural" : "en-IN-NeerjaNeural";
    const ssml = `<speak version="1.0" xml:lang="${lang === "hi" ? "hi-IN" : "en-IN"}"><voice name="${voice}">${xmlEsc(text)}</voice></speak>`;
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": env("AZURE_SPEECH_KEY"),
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-128kbitrate-mono-mp3",
        "User-Agent": "msme-saathi",
      },
      body: ssml,
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!r.ok) throw new Error("Azure TTS HTTP " + r.status);
    return { audio: Buffer.from(await r.arrayBuffer()), mime: "audio/mpeg" };
  }
}

/** Returns null for "browser" (handled client-side) or when the server provider lacks credentials. */
export function getSTT(): STT | null {
  const p = env("STT_PROVIDER", "browser");
  if (p === "bhashini" && env("BHASHINI_USER_ID") && env("BHASHINI_ULCA_API_KEY")) return new BhashiniSTT();
  if (p === "azure" && env("AZURE_SPEECH_KEY")) return new AzureSTT();
  return null;
}

export function getTTS(): TTS | null {
  const p = env("TTS_PROVIDER", "browser");
  if (p === "bhashini" && env("BHASHINI_USER_ID") && env("BHASHINI_ULCA_API_KEY")) return new BhashiniTTS();
  if (p === "azure" && env("AZURE_SPEECH_KEY")) return new AzureTTS();
  return null;
}

export function speechStatus() {
  const stt = getSTT();
  const tts = getTTS();
  return {
    sttRequested: env("STT_PROVIDER", "browser"),
    stt: stt ? stt.provider : "browser",
    ttsRequested: env("TTS_PROVIDER", "browser"),
    tts: tts ? tts.provider : "browser",
    region: stt || tts ? (env("STT_PROVIDER") === "azure" || env("TTS_PROVIDER") === "azure" ? "Azure " + env("AZURE_SPEECH_REGION", "centralindia") : "Bhashini (Government of India)") : "On the user's device (Chrome Web Speech)",
  };
}
