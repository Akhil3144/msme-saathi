import { expect, type Page, type Response } from "@playwright/test";
import path from "node:path";

export const SAMPLES = path.join(process.cwd(), "data", "samples");
export const PASSWORD = "e2e-pass";

/** Fake Web Speech: recognition returns window.__voiceText; synthesis records what was spoken. */
export async function mockSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__spoken = [] as string[];
    w.__voiceText = "";
    class FakeSR {
      lang = "";
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      start() {
        const text = String(w.__voiceText || "");
        setTimeout(() => {
          this.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: true })] });
          this.onend?.();
        }, 250);
      }
      stop() {
        this.onend?.();
      }
    }
    w.webkitSpeechRecognition = FakeSR;
    w.SpeechRecognition = FakeSR;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: (u: { text: string; lang: string }) => (w.__spoken as string[]).push(u.lang + "|" + u.text),
        cancel: () => {},
        getVoices: () => [],
        speaking: false,
      },
    });
  });
}

/** Meena's onboarding in Hindi: language → consent → profile → home. */
export async function onboardHindi(page: Page) {
  await page.goto("/");
  await page.getByTestId("pick-hi").click();
  await page.getByTestId("agree").click();
  await page.getByTestId("continue").click();
  await page.getByTestId("save-profile").click();
  await page.getByTestId("tab-chat").click();
  await expect(page.getByTestId("composer")).toBeVisible();
}

type ChatJson = { intent: string; decision?: string; trace?: { decision?: string; confidence?: number }; caseId?: string };

/** Type a question, send it and return the /api/chat JSON. */
export async function ask(page: Page, text: string): Promise<ChatJson> {
  const wait = page.waitForResponse((r: Response) => r.url().endsWith("/api/chat") && r.request().method() === "POST");
  await page.getByTestId("composer").fill(text);
  await page.getByTestId("send").click();
  const res = await wait;
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as ChatJson;
}

export const decisionOf = (j: ChatJson) => j.decision || j.trace?.decision;

export async function login(page: Page, name: RegExp, next: string) {
  await page.goto("/login?next=" + encodeURIComponent(next));
  await page.getByText(name).click();
  await page.getByTestId("password").fill(PASSWORD);
  await page.getByTestId("login").click();
  await page.waitForURL("**" + next);
}
