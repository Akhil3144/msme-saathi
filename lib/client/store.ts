"use client";
import { create } from "zustand";
import { PERSONAS } from "@/lib/i18n/ui";
import type { Card, DocsState, Lang, Profile, SourceRef, Trace, Txt } from "@/lib/types";

export type Screen = "welcome" | "consent" | "profile" | "home" | "chat" | "plan" | "settings";
export type Scene =
  | "welcome"
  | "consent"
  | "profile"
  | "home"
  | "comp"
  | "credit"
  | "market"
  | "setup"
  | "esc"
  | "track"
  | "dash"
  | "assure";

export interface Msg {
  id: string;
  role: "user" | "bot" | "counsellor" | "note";
  text?: Txt;
  cards?: Card[];
  via?: "voice";
  thumb?: string;
  fileName?: string;
  size?: number;
  intent?: string;
  spoken?: string;
  feedback?: "up" | "down";
}

export interface SysStatus {
  mode: "ai" | "rules";
  llm: { provider: string; model: string | null };
  stt: string;
  tts: string;
  ocr: string[];
  contentVersion: string;
  rulesVersion: string;
}

export interface State {
  lang: Lang;
  screen: Screen;
  scene: Scene;
  persona: "meena" | "rohit" | "blank";
  partner: string;
  sessionId: string | null;
  consent: boolean;
  reminders: boolean;
  profile: Profile;
  profileSaved: boolean;
  docs: DocsState;
  msgs: Msg[];
  flags: { compliance?: boolean; credit?: boolean; market?: boolean; setup?: boolean; pack?: boolean };
  caseId: string | null;
  caseStatus: string | null;
  counsellor: string | null;
  busy: boolean;
  lastVoice: boolean;
  traces: Trace[];
  notif: string | null;
  status: SysStatus | null;
  expect: string | null;
  cash: { sales: number; expenses: number; surplus: number } | null;
  listening: boolean;
  interim: string;
  sheet: SourceRef | null;
  set: (p: Partial<State> | ((s: State) => Partial<State>)) => void;
}

export const BLANK: Profile = { name: "", stage: "existing", sector: "retail", district: "", udyam: "no", turn: "lt20", goal: "200000" };

export function freshState(persona: State["persona"]): Omit<State, "set" | "status" | "partner"> {
  const p = persona === "blank" ? BLANK : PERSONAS[persona];
  return {
    lang: persona === "blank" ? "hi" : PERSONAS[persona].lang,
    screen: "welcome",
    scene: "welcome",
    persona,
    sessionId: null,
    consent: false,
    reminders: true,
    profile: { name: p.name, stage: p.stage, sector: p.sector, district: p.district, udyam: p.udyam, turn: p.turn, goal: p.goal },
    profileSaved: false,
    docs: { kyc: true, udyam: p.udyam === "yes" },
    msgs: [],
    flags: {},
    caseId: null,
    caseStatus: null,
    counsellor: null,
    busy: false,
    lastVoice: false,
    traces: [],
    notif: null,
    expect: null,
    cash: null,
    listening: false,
    interim: "",
    sheet: null,
  };
}

export const useApp = create<State>((set) => ({
  ...freshState("meena"),
  partner: "A",
  status: null,
  set: (p) => set(typeof p === "function" ? p : () => p),
}));

let n = 0;
export const mid = () => `m${Date.now().toString(36)}${(n++).toString(36)}`;
