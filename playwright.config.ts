import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  use: { baseURL: "http://localhost:3100", channel: "chrome", viewport: { width: 1440, height: 950 } },
  webServer: {
    command: "npx prisma db push --skip-generate && npx tsx scripts/seed.ts && npx next dev -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    timeout: 180_000,
    env: { LLM_PROVIDER: "none", DEMO_PASSWORD: "e2e-pass", SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret", DATABASE_URL: "file:../data/e2e.db" },
  },
});
