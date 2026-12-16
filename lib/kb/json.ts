import kbJson from "@/data/kb.json";
import type { KbItem, KbMap } from "@/lib/types";

/** The seed content set straight from /data/kb.json (used by tests, the eval and first-run seeding). */
export function kbFromJson(): KbMap {
  const out: KbMap = {};
  for (const k of kbJson as KbItem[]) out[k.id] = k;
  return out;
}
