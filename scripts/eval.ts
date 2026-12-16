/**
 * npm run eval — runs every question in data/eval/guardrail_eval.json through the real pipeline
 * (LLM router if LLM_PROVIDER is configured, otherwise the rules engine), prints accuracy per intent,
 * and exits non-zero below 90 %.
 */
import "./env";
import evalSet from "../data/eval/guardrail_eval.json";
import { handle } from "../lib/pipeline/handle";
import { kbFromJson } from "../lib/kb/json";
import { getLLM } from "../lib/providers/llm";
import { PERSONAS } from "../lib/i18n/ui";

const THRESHOLD = 0.9;

async function main() {
  const kb = kbFromJson();
  const llm = getLLM();
  const profile = PERSONAS.meena;
  console.log(`Router: ${llm ? llm.provider + " " + llm.model("router") : "rules engine (offline)"} · ${evalSet.length} questions\n`);
  const per: Record<string, { n: number; intent: number; decision: number }> = {};
  const fails: string[] = [];
  let ok = 0;
  for (const e of evalSet) {
    const r = await handle({ q: e.q, lang: e.lang as "hi" | "en", channel: "text", profile, docs: { kyc: true, udyam: true } }, { kb, llm });
    const p = (per[e.expected_intent] ||= { n: 0, intent: 0, decision: 0 });
    p.n++;
    const iOk = r.intent === e.expected_intent;
    const dOk = r.decision === e.expected_decision;
    if (iOk) p.intent++;
    if (dOk) p.decision++;
    if (iOk && dOk) ok++;
    else fails.push(`  ✗ ${e.id} [${e.variety}] "${e.q}"\n      expected ${e.expected_intent} / ${e.expected_decision}, got ${r.intent} / ${r.decision} (conf ${r.confidence.toFixed(2)})`);
  }
  console.log("Intent".padEnd(20), "n".padStart(3), "intent".padStart(8), "decision".padStart(9));
  for (const [k, v] of Object.entries(per))
    console.log(k.padEnd(20), String(v.n).padStart(3), `${Math.round((v.intent / v.n) * 100)}%`.padStart(8), `${Math.round((v.decision / v.n) * 100)}%`.padStart(9));
  const acc = ok / evalSet.length;
  console.log(`\nOverall (intent AND decision correct): ${ok}/${evalSet.length} = ${(acc * 100).toFixed(1)}%`);
  if (fails.length) console.log("\nMisses:\n" + fails.join("\n"));
  if (acc < THRESHOLD) {
    console.error(`\nFAIL: below ${THRESHOLD * 100}%`);
    process.exit(1);
  }
  console.log(`\nPASS (threshold ${THRESHOLD * 100}%)`);
}
main();
