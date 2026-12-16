import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { docKeys, docsState } from "@/lib/rules/engine";
import { PERSONAS } from "@/lib/i18n/ui";
import { publish } from "./bus";
import { audit } from "./audit";
import { removeFile } from "./crypto";
import type { Card, DocsState, Lang, Profile } from "@/lib/types";

export const DEFAULT_PROFILE: Profile = { ...PERSONAS.meena };

export async function getSession(id: unknown) {
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) return null;
  return db.session.findUnique({ where: { id }, include: { profile: true } });
}

export function badSession() {
  return NextResponse.json({ error: "Unknown or expired session. Reload the page." }, { status: 400 });
}

export function profileOf(s: { profile: Profile | null } | null): Profile {
  const p = s?.profile;
  if (!p) return DEFAULT_PROFILE;
  return { name: p.name, stage: p.stage, sector: p.sector, district: p.district, udyam: p.udyam, turn: p.turn, goal: p.goal };
}

export async function docsOf(sessionId: string, p: Profile): Promise<DocsState> {
  const rows = await db.document.findMany({ where: { sessionId, status: { in: ["recognised", "template"] } }, select: { typ: true } });
  return docsState(p, rows.map((r) => r.typ));
}

/** Delete expired uploads (24 h in demo mode). Called opportunistically. */
export async function purgeExpired() {
  const old = await db.document.findMany({ where: { expiresAt: { lt: new Date() }, filePath: { not: null } } });
  for (const d of old) {
    removeFile(d.filePath);
    await db.document.update({ where: { id: d.id }, data: { filePath: null } });
  }
}

async function newCaseId(): Promise<string> {
  for (;;) {
    const id = "SAA-2026-" + String(Math.floor(10000 + Math.random() * 89999));
    if (!(await db.case.findUnique({ where: { id } }))) return id;
  }
}

export async function createCase(sessionId: string, question: string, lang: Lang, channel: string): Promise<{ caseId: string; card: Card }> {
  const s = await getSession(sessionId);
  const p = profileOf(s);
  const docs = await docsOf(sessionId, p);
  const keys = docKeys(p);
  const town = p.district.split(",")[0].trim();
  const caseId = await newCaseId();
  const context = {
    name: p.name,
    stage: p.stage,
    sector: p.sector,
    district: p.district,
    udyam: p.udyam,
    turn: p.turn,
    goal: p.goal,
    docsReady: keys.filter((k) => docs[k]),
    docsMissing: keys.filter((k) => !docs[k]),
  };
  await db.case.create({
    data: {
      id: caseId,
      sessionId,
      lang,
      question: question.slice(0, 500),
      owner: `Partner association counsellor, ${town}`,
      sla: "2 working days",
      context: JSON.stringify(context),
      partner: s?.partner || "A",
    },
  });
  await audit({ sessionId, type: "escalation", decision: "handoff_created", lang, channel, partner: s?.partner, detail: { caseId } });
  publish("cases", { caseId });
  return {
    caseId,
    card: {
      type: "referral",
      caseId,
      owner: { en: `Partner association counsellor, ${town}`, hi: `साझेदार संघ सलाहकार, ${town}` },
      context: { en: "Profile + credit checklist (consented)", hi: "प्रोफ़ाइल + ऋण चेकलिस्ट (सहमति से)" },
      sla: { en: "2 working days", hi: "2 कार्य दिवस" },
    },
  };
}

export async function readJson<T>(req: Request, maxBytes = 20_000): Promise<T | null> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) return null;
  try {
    const t = await req.text();
    if (t.length > maxBytes) return null;
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}
