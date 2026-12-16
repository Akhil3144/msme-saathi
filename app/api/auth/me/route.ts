import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/session";
import { db } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await currentUser();
  const users = await db.user.findMany({ select: { id: true, name: true, role: true }, orderBy: { id: "asc" } });
  return NextResponse.json({ user: u ? { id: u.u, name: u.n, role: u.r } : null, users });
}
