/** npm run reset-demo — wipes sessions, profiles, documents (and encrypted files), cases and events; restores KB v1.3. */
import "./env";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { seed } from "./seed";

async function main() {
  const db = new PrismaClient();
  await db.event.deleteMany();
  await db.caseMessage.deleteMany();
  await db.case.deleteMany();
  await db.document.deleteMany();
  await db.message.deleteMany();
  await db.profile.deleteMany();
  await db.consent.deleteMany();
  await db.session.deleteMany();
  await db.setting.deleteMany();
  await seed(db, { resetKb: true });
  fs.rmSync(path.join(process.cwd(), "data", "uploads"), { recursive: true, force: true });
  await db.$disconnect();
  console.log("Demo reset: data cleared, KB restored to v1.3, uploads deleted. Illustrative toggle is OFF.");
}
main();
