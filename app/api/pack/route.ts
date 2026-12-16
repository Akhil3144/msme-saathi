import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { renderPack, packFilename } from "@/lib/pdf/pack";
import { getKb } from "@/lib/kb/store";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, docsOf, getSession, profileOf } from "@/lib/server/msme";
import { RULES_VERSION } from "@/lib/rules/engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const limited = rateLimit(req, "pack", 10);
  if (limited) return limited;
  const u = new URL(req.url);
  const s = await getSession(u.searchParams.get("session"));
  if (!s) return badSession();
  const lang = u.searchParams.get("lang") === "en" ? "en" : "hi";
  const p = profileOf(s);
  const docs = await docsOf(s.id, p);
  const cf = await db.document.findFirst({ where: { sessionId: s.id, typ: "cashflow", status: "template" } });
  const cash = cf ? (JSON.parse(cf.maskedFields) as { sales: number; expenses: number; surplus: number }) : null;
  const lastCase = await db.case.findFirst({ where: { sessionId: s.id }, orderBy: { createdAt: "desc" } });
  const kb = await getKb();
  const pdf = await renderPack({ profile: p, docs, cash, kb, lang, caseId: lastCase?.id || null, sessionId: s.id, rulesVersion: RULES_VERSION });
  await audit({ sessionId: s.id, type: "pack", lang, partner: s.partner, kbIds: `mudra@${kb.mudra.version},cgtmse@${kb.cgtmse.version}`, contentVersion: kb.mudra.version, rulesVersion: RULES_VERSION });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${packFilename(p)}"`, "cache-control": "no-store" },
  });
}
