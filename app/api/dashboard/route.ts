import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/session";
import { illustrativeDashboard, liveDashboard } from "@/lib/server/dashboard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await requireRole(["sidbi_viewer", "admin"]);
  if (u instanceof NextResponse) return u;
  const illustrative = new URL(req.url).searchParams.get("illustrative") === "1";
  return NextResponse.json(illustrative ? illustrativeDashboard() : await liveDashboard());
}
