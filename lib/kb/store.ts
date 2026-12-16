/** Server-side KB: the live, published content set in the database (seeded from /data/kb.json). */
import { db } from "@/lib/db/client";
import type { KbItem, KbMap } from "@/lib/types";
import type { KbItem as Row } from "@prisma/client";

let cache: { at: number; kb: KbMap } | null = null;

export function rowToKb(r: Row): KbItem {
  return {
    id: r.id,
    version: r.version,
    status: r.status,
    source: r.source,
    url: r.url,
    title: { en: r.titleEn, hi: r.titleHi },
    text: { en: r.textEn, hi: r.textHi },
    reviewed_on: r.reviewedOn,
    needs_verification: r.needsVerification,
  };
}

export async function getKb(): Promise<KbMap> {
  if (cache && Date.now() - cache.at < 5_000) return cache.kb;
  const rows = await db.kbItem.findMany({ orderBy: { id: "asc" } });
  const kb: KbMap = {};
  for (const r of rows) kb[r.id] = rowToKb(r);
  cache = { at: Date.now(), kb };
  return kb;
}

export function invalidateKb() {
  cache = null;
}

/** "v1.3" or "v1.3–v1.4" when items differ. */
export function contentSetVersion(kb: KbMap): string {
  const vs = Array.from(new Set(Object.values(kb).map((k) => k.version))).sort();
  return vs.length <= 1 ? vs[0] || "v1.3" : `${vs[0]}–${vs[vs.length - 1]}`;
}
