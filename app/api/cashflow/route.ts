import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { audit } from "@/lib/server/audit";
import { rateLimit } from "@/lib/server/ratelimit";
import { badSession, docsOf, getSession, profileOf, readJson } from "@/lib/server/msme";

export const dynamic = "force-dynamic";

/** In-chat cash-flow template: monthly sales and expenses → surplus; ticks the checklist item. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "cashflow", 20);
  if (limited) return limited;
  const b = await readJson<{ sessionId: string; sales: number; expenses: number; lang?: string }>(req);
  const s = await getSession(b?.sessionId);
  if (!s || !b) return badSession();
  const sales = Math.round(Number(b.sales));
  const expenses = Math.round(Number(b.expenses));
  if (!(sales > 0 && expenses >= 0 && sales < 1e10 && expenses < 1e10)) return NextResponse.json({ error: "Enter both amounts" }, { status: 400 });
  await db.document.deleteMany({ where: { sessionId: s.id, typ: "cashflow" } });
  await db.document.create({
    data: {
      sessionId: s.id, typ: "cashflow", status: "template", method: "in-chat template", confidence: 1,
      maskedFields: JSON.stringify({ sales, expenses, surplus: sales - expenses }),
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000),
    },
  });
  await audit({ sessionId: s.id, type: "doc", intent: "document_upload", decision: "rules_card", lang: b.lang === "en" ? "en" : "hi", channel: "template", partner: s.partner, detail: { doc: "cashflow" } });
  return NextResponse.json({ ok: true, surplus: sales - expenses, docs: await docsOf(s.id, profileOf(s)) });
}
