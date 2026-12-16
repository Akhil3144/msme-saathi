// Minimal .env loader for scripts (Next.js loads .env itself for the app).
import fs from "fs";
import path from "path";
const f = path.join(process.cwd(), ".env");
if (fs.existsSync(f)) {
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"#]*)"?/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
  }
}
