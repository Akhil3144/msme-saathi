import type { Scene } from "@/lib/client/store";

export interface Feature {
  ic: string;
  b: string;
  s: string;
  tag?: string;
  live?: "profile";
}
export interface Narr {
  e: string;
  h: string;
  f: Feature[];
}

export const STEPS = [
  { k: "lang", l: "Language & consent" },
  { k: "profile", l: "Profile" },
  { k: "comp", l: "Compliance" },
  { k: "credit", l: "Credit readiness" },
  { k: "esc", l: "Escalation" },
  { k: "track", l: "Tracking" },
  { k: "dash", l: "Dashboard" },
  { k: "assure", l: "Assurance" },
] as const;
export type StepKey = (typeof STEPS)[number]["k"];

export const SCENE_STEP: Record<Scene, StepKey> = {
  welcome: "lang",
  consent: "lang",
  profile: "profile",
  home: "profile",
  comp: "comp",
  credit: "credit",
  market: "credit",
  setup: "credit",
  esc: "esc",
  track: "track",
  dash: "dash",
  assure: "assure",
};

export function narrative(scene: Scene, name: string, hindi: boolean): Narr {
  const who = name || "The MSME";
  const her = name === "Rohit" ? "his" : name ? "her" : "their";
  const langWord = hindi ? "Hindi" : "English";
  const N: Record<Scene, Narr> = {
    welcome: {
      e: "Step 1 · Language & consent",
      h: `${who} opens Saathi in ${langWord}`,
      f: [
        { ic: "अ", b: "English or Hindi, mobile-first", s: "Journeys in the user’s chosen language, by voice or text, opened from the SIDBI website or a partner channel." },
        { ic: "✓", b: "Purpose-limited consent", s: "A plain-language notice of what is collected and why. Nothing sensitive by default." },
        { ic: "↺", b: "Revocable at any time", s: "Consent can be withdrawn; the profile and documents are deleted and the withdrawal is logged." },
      ],
    },
    consent: { e: "", h: "", f: [] },
    profile: {
      e: "Step 2 · Profile",
      h: "Only the essentials, captured once",
      f: [
        { ic: "◎", b: "Consented profile", s: "Stage, sector, district, Udyam status, turnover band and goal. Finance details stay optional.", live: "profile" },
        { ic: "⇆", b: "Reused across every journey", s: `Agents and packs read the same consented profile, so ${who} never repeats ${her}self.` },
      ],
    },
    home: {
      e: "Step 2 · Home",
      h: "A starting point, not a menu",
      f: [
        { ic: "1", b: "Recommended order", s: "The profile decides what comes first: a compliance check for a growing business, a setup pack for a new one." },
        { ic: "◇", b: "Three AI agents", s: "Compliance Navigator, Credit Readiness and Market Access, plus two guided packs: Business Setup and Talk to a counsellor." },
      ],
    },
    comp: {
      e: "Step 3 · Compliance Navigator",
      h: `A cited checklist, in ${langWord}`,
      f: [
        { ic: "§", b: "Rules-led, profile-matched", s: "Versioned rules (v1.3) pick and order items for her stage, sector, turnover and Udyam status." },
        { ic: "▤", b: "Every item cites a dated source", s: "Answers come only from the SIDBI-approved content set; tap a chip to see source, version and review date." },
        { ic: "×", b: "Explains, never files", s: "No statutory filing and no legal determinations in the pilot." },
      ],
    },
    credit: {
      e: "Step 4 · Credit readiness",
      h: "Ready for the bank, before the bank",
      f: [
        { ic: "☑", b: "Document checklist with status", s: "Upload a document or a photo: Saathi recognises it and ticks the item. ID numbers are masked, files auto-delete.", tag: "Pilot extension" },
        { ic: "₹", b: "Scheme pointers, cited", s: "Mudra tier for the amount she needs, and CGTMSE, from approved, versioned sources." },
        { ic: "↓", b: "Downloadable readiness pack", s: "A one-page PDF in her language to take to any lender or counsellor." },
        { ic: "!", b: "No scoring, no loan decisions", s: "No bureau feeds, no underwriting. The lender decides." },
      ],
    },
    market: {
      e: "Step 4 · Market Access",
      h: "Where to sell next",
      f: [
        { ic: "⌖", b: "Validated market links", s: "GeM, ONDC and sector channels such as handloom buyer-seller meets." },
        { ic: "✓", b: "Eligibility notes per channel", s: "What each channel needs, and whether her profile already matches." },
        { ic: "⊘", b: "No live brokerage in the pilot", s: "Saathi points to official platforms; transactions happen there." },
      ],
    },
    setup: {
      e: "Step 4 · Business Setup pack",
      h: "For aspiring entrepreneurs, too",
      f: [
        { ic: "≡", b: "Curated, step-by-step pack", s: "Structure → Udyam → FSSAI (food) → current account → MSME-DFO / DIC → PMEGP." },
        { ic: "↗", b: "Official links at each step", s: "Every step points to the official portal, with content version." },
        { ic: "अ", b: "Same journey in English or Hindi", s: "Switch language at any point; the pack follows." },
      ],
    },
    esc: {
      e: "Step 5 · Escalation",
      h: "When unsure, Saathi hands off",
      f: [
        { ic: "◐", b: "Confidence gate", s: "Below 0.70, or for any loan, score, legal or filing decision, Saathi does not answer. Invented schemes and off-topic questions are declined." },
        { ic: "✓", b: "Honest, plain-language reply", s: "It says why it won’t guess, in her language, and offers a person." },
        { ic: "⇄", b: "Institutional Referral pack", s: "Case ID, named owner, consented context and a 2-working-day SLA. The counsellor replies live." },
      ],
    },
    track: {
      e: "Step 6 · Tracking",
      h: "Progress you can see",
      f: [
        { ic: "✓", b: "Tracked action plan", s: "Done, next and in-progress steps across every agent and pack." },
        { ic: "🔔", b: `Reminders in ${her} language`, s: "Gentle nudges when a step is due, only if she opted in." },
        { ic: "⏱", b: "Time to next action, measured", s: "Every completed step is logged and feeds the pilot KPIs." },
      ],
    },
    dash: { e: "Programme view", h: "SIDBI dashboard, live", f: [] },
    assure: { e: "Assurance", h: "Built to be trusted by SIDBI and MSMEs", f: [] },
  };
  if (scene === "consent") return N.welcome;
  return N[scene];
}

export const ASSURANCE = [
  { ic: "✓", b: "DPDP-aligned consent", s: "Purpose-limited, versioned, timestamped and revocable; withdrawal deletes the profile and documents." },
  { ic: "⚿", b: "Role-based access", s: "MSME, counsellor, SIDBI viewer, content editor, content approver and admin roles." },
  { ic: "🔒", b: "Encryption", s: "Uploads encrypted at rest (AES-256-GCM) and auto-deleted; TLS in transit; ID numbers masked before storage." },
  { ic: "≡", b: "Audit logs", s: "Every answer, upload and staff action is logged with content version, model and latency; export CSV/JSON." },
  { ic: "⌂", b: "India-hosted", s: "Data and processing in Indian regions; self-hosted open models and Bhashini supported." },
  { ic: "◐", b: "Confidence gates", s: "Below 0.70 Saathi hands off; numbers in AI answers must match the approved source." },
  { ic: "▤", b: "Versioned content", s: "SIDBI edits, approves and publishes content; answers cite the version immediately." },
  { ic: "⇄", b: "Human escalation", s: "Case ID, named owner, consented context and SLA, with live counsellor chat." },
];
