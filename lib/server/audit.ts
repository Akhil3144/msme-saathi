import { db } from "@/lib/db/client";
import { publish } from "./bus";

export interface AuditInput {
  sessionId?: string | null;
  type: string;
  intent?: string | null;
  decision?: string | null;
  confidence?: number | null;
  kbIds?: string | null;
  contentVersion?: string | null;
  rulesVersion?: string | null;
  provider?: string | null;
  model?: string | null;
  latencyMs?: number | null;
  lang?: string | null;
  channel?: string | null;
  partner?: string | null;
  actor?: string | null;
  detail?: Record<string, unknown> | null;
}

/** Step 9: every answer, upload, consent change and staff action is written here. */
export async function audit(e: AuditInput) {
  const row = await db.event.create({
    data: { ...e, detail: e.detail ? JSON.stringify(e.detail).slice(0, 2000) : null },
  });
  publish("events", { type: e.type });
  return row;
}
