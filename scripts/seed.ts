/** Idempotent seed: staff users and the approved KB (only if the KB table is empty). Runs before dev/start. */
import "./env";
import { PrismaClient } from "@prisma/client";
import kb from "../data/kb.json";

export const USERS = [
  { id: "sunita", name: "Sunita Verma", role: "counsellor", region: "Varanasi" },
  { id: "sidbi", name: "SIDBI programme viewer", role: "sidbi_viewer", region: "" },
  { id: "editor", name: "Content editor (SIDBI)", role: "content_editor", region: "" },
  { id: "approver", name: "Content approver (SIDBI)", role: "content_approver", region: "" },
  { id: "admin", name: "Demo presenter (admin)", role: "admin", region: "" },
];

export async function seed(db: PrismaClient, opts: { resetKb?: boolean } = {}) {
  for (const u of USERS) await db.user.upsert({ where: { id: u.id }, update: u, create: u });
  if (opts.resetKb) {
    await db.kbVersionHistory.deleteMany();
    await db.kbItem.deleteMany();
  }
  if ((await db.kbItem.count()) === 0) {
    for (const k of kb) {
      const data = {
        version: k.version, status: k.status, source: k.source, url: k.url,
        titleEn: k.title.en, titleHi: k.title.hi, textEn: k.text.en, textHi: k.text.hi,
        reviewedOn: k.reviewed_on, needsVerification: k.needs_verification,
      };
      await db.kbItem.create({ data: { id: k.id, ...data } });
      await db.kbVersionHistory.create({
        data: { itemId: k.id, version: k.version, status: "published", source: k.source, url: k.url, titleEn: k.title.en, titleHi: k.title.hi, textEn: k.text.en, textHi: k.text.hi, needsVerification: k.needs_verification, editedBy: "seed", approvedBy: "seed", note: "Initial approved demo content set", publishedAt: new Date() },
      });
    }
    console.log(`Seeded ${kb.length} KB items (v1.3)`);
  }
}

if (require.main === module) {
  const db = new PrismaClient();
  seed(db).then(() => db.$disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
