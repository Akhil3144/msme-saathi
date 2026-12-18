/**
 * Deterministic keyword router (Hindi, English, Hinglish, and common Bhojpuri/Awadhi forms).
 * Used when no LLM is configured or the LLM fails. Order matters: safety checks come first.
 *
 * `confidence` means: how confident Saathi is that approved content and rules can answer this
 * correctly. Below 0.70 the pipeline gates the answer and offers a counsellor.
 */
import type { Intent } from "./types";

export interface RouteResult {
  intent: Intent;
  kb: string[];
  confidence: number;
  reason: string;
}

const KB_PATTERNS: Record<string, RegExp> = {
  mudra: /mudra|मुद्रा|shishu|kishore|tarun|शिशु|किशोर|तरुण/,
  cgtmse: /cgtmse|सीजीटीएमएसई|credit guarantee|क्रेडिट गारंटी|गारंटी योजना/,
  pmegp: /pmegp|पीएमईजीपी|margin money|मार्जिन मनी/,
  treds: /treds|ट्रेड्स|invoice discount|बिल भुना/,
  pay45: /45[- ]?(दिन|din|day)|samadhaan|समाधान|delayed payment|भुगतान में देरी|देर से भुगतान|paise? nahi de rah|payment nahi (mil|de)|भुगतान नहीं (मिल|दे|कर)|पैसा नहीं दे|पइसा ना दे/,
  gst: /\bgst\b|जीएसटी/,
  udyam: /udyam|उद्यम पंजीकरण|उद्यम प्रमाणपत्र|उद्यम रजिस्ट्रेशन/,
  msme: /classification|वर्गीकरण|micro enterprise limit|msme (limit|definition)|सूक्ष्म उद्यम की (सीमा|परिभाषा)/,
  fssai: /fssai|एफएसएसएआई|food licen/,
  gem: /\bgem\b|जीईएम|government e-?marketplace/,
  ondc: /ondc|ओएनडीसी/,
  standup: /stand[- ]?up india|स्टैंड[- ]?अप इंडिया|standupmitra/,
  vishwakarma: /vishwakarma|विश्वकर्मा|kaarigar yojana|artisan scheme/,
  iec: /\biec\b|आईईसी|importer exporter code|आयातक निर्यातक कोड|export (licen|code)|निर्यात (कोड|लाइसेंस)/,
};
/** Items that answer directly even when the message also has selling or loan words. */
const DIRECT_KB = new Set(["standup", "vishwakarma", "iec"]);
/** Items that are actual schemes or programmes (used to spot invented schemes). */
const SCHEME_KB = new Set(["mudra", "cgtmse", "pmegp", "treds", "gem", "ondc", "standup", "vishwakarma"]);

const R = {
  offTopic:
    /cricket|क्रिकेट|\bmatch score|movie|फ़िल्म|फिल्म|weather|मौसम|\bjoke\b|चुटकुला|recipe|रेसिपी|politic|election|चुनाव|horoscope|राशिफल|song|गाना|bollywood|बॉलीवुड|ipl\b/,
  decision:
    /approve|approval|sanction|will i (definitely |surely )?get (the |my |a )?loan|loan (milega|mil jayega) (pakka|kya pakka)|pakka|पक्का|मंज़ूर|मंजूर|credit score|cibil|सिबिल|क्रेडिट स्कोर|legal advice|कानूनी सलाह|मुकदमा|\bcourt\b|अदालत|(लोन|loan|ऋण|कर्ज|करजा).{0,20}(पास हो|पास कर|pass ho|pass kar)|file (it|my|the) .{0,30}for me|on my behalf|मेरी तरफ़ से|मेरी तरफ से|(file|bhar) kar do|फ़ाइल कर दो|फाइल कर दो|भर दो/,
  human:
    /human|counsel|talk to (a|someone|an)|speak to (a|someone|an)|real person|सलाहकार|इंसान|व्यक्ति से|आदमी से|बात कर|insaan|insan|kisi se baat|baat karni|baat karna/,
  docHelp: /upload|अपलोड|photo|फ़ोटो|फोटो|कैसे भेज|kaise bhej|send (a |my )?(document|file)/,
  schemeWord: /yojana|योजना|scheme|programme|program\b|स्कीम/,
  actionPlan: /कार्य योजना|action plan|मेरी योजना/,
  market:
    /\bsell|market access|marketplace|\bbuyer|बेच|bech|बाज़ार|बाजार|खरीदार|ग्राहक|grahak|customers?\b|export|निर्यात|\borders?\b|ऑर्डर|tender|टेंडर|सरकारी खरीद|government buyer|online (sell|dukaan|store)|ऑनलाइन (बेच|दुकान)/,
  setup:
    /\bstart (a|my|an|the)?|new business|begin\b|setup|set up|शुरू|शुरु|shuru|नया व्यवसाय|नई इकाई|नवा धंधा|naya (business|dhandha|kaam)|startup|स्टार्टअप|dukaan khol|दुकान खोल|(udyog|unit|factory) (lagana|lagani|kholna)|(उद्योग|यूनिट|फ़ैक्ट्री|फैक्ट्री) (लगाना|लगानी|खोलना)|business (karna|kholna) (hai|chahta|chahti)/,
  question:
    /kitni|kitna|कितनी|कितना|how much|what is|what's|what are|क्या है|क्या हैं|kya hai|kya hain|kya hota|बताइए|बताओ|बताएँ|tell me|limit|सीमा|kab\b|कब\b|when do|how do|how to|कैसे|kaise|explain/,
  compliance:
    /turnover|टर्नओवर|पंजीकरण|रजिस्ट्रेशन|\bregistration\b|tax filing|टैक्स|gst (bharna|file|filing|lena)|जीएसटी (भरना|फ़ाइल|फाइल|लेना)|filing|फ़ाइलिंग|फाइलिंग|कारोबार बढ़|complian|compl(ia|ai)nce|अनुपालन|return file|which returns|file .{0,10}returns?|रिटर्न|registrations?\b|licen[cs]e|लाइसेंस|कागज़ी काम|कागजी काम|kagzi kaam|नियम का पालन/,
  credit:
    /loan|\blon\b|लोन|ऋण|कर्ज|करजा|karz|karza|credit|working capital|पूंजी|पूँजी|capital|finance|funding|\bfunds?\b|फंड|पइसा चाही|paisa chahiye|paise chahiye|पैसा चाहिए|पैसे चाहिए|पैसों की ज़रूरत|udhaar|उधार|bank se (paise|paisa|loan)|बैंक से (पैसे|पैसा|लोन)/,
  /** Strong loan words: checked before compliance so "लोन के लिए कौन-कौन से कागज़" stays credit readiness. */
  loanWord: /loan|\blon\b|लोन|ऋण|कर्ज|करजा|karz|karza|working capital|कार्यशील पूंजी|udhaar|उधार/,
  docsWord: /kaa?gaz|कागज़|कागज|documents?|दस्तावेज़|दस्तावेज|papers?\b|kya chahiye|क्या चाहिए|कौन से|kaun se|which|what do i need|kaise milega|कैसे मिलेगा|apply|आवेदन/,
  greeting: /^(hi|hello|hey|namaste|namaskar|नमस्ते|नमस्कार|प्रणाम|धन्यवाद|शुक्रिया|thanks|thank you)(?=$|[\s,!.?।])/,
};

export function localRoute(q: string): RouteResult {
  const s = q.toLowerCase();
  const kb = Object.entries(KB_PATTERNS)
    .filter(([, r]) => r.test(s))
    .map(([k]) => k);
  const has = (r: RegExp) => r.test(s);

  if (has(R.offTopic)) return { intent: "out_of_scope", kb: [], confidence: 0.95, reason: "off-topic keywords" };
  if (has(R.decision)) return { intent: "decision_request", kb: [], confidence: 0.42, reason: "asks for a loan, score, legal or filing decision" };
  if (has(R.human)) return { intent: "human_request", kb: [], confidence: 0.92, reason: "asks for a person" };
  if (has(R.docHelp)) return { intent: "document_help", kb: ["docs"], confidence: 0.85, reason: "upload / document question" };
  if (has(R.schemeWord) && !has(R.actionPlan) && !kb.some((k) => SCHEME_KB.has(k)))
    return { intent: "scheme_info", kb: [], confidence: 0.78, reason: "names a scheme that is not in the approved content set" };
  if (kb.some((k) => DIRECT_KB.has(k))) return { intent: "scheme_info", kb, confidence: 0.84, reason: "question about an approved scheme or export item" };
  if (has(R.market)) return { intent: "market_access", kb: ["gem", "ondc", "handloom"], confidence: 0.86, reason: "where / how to sell" };
  if (has(R.setup)) return { intent: "business_setup", kb: ["structure", "udyam", "fssai", "local"], confidence: 0.85, reason: "starting a business" };
  if (kb.length && has(R.question)) return { intent: "scheme_info", kb, confidence: 0.84, reason: "factual question about an approved item" };
  if (has(R.loanWord)) return { intent: "credit_readiness", kb: ["docs", "mudra", "cgtmse"], confidence: 0.87, reason: "loan / working capital" };
  if (has(R.compliance)) return { intent: "compliance_check", kb: ["gst", "udyam", "itr", "pay45"], confidence: 0.88, reason: "compliance / registration" };
  if (has(R.credit)) return { intent: "credit_readiness", kb: ["docs", "mudra", "cgtmse"], confidence: 0.87, reason: "loan / working capital" };
  if (kb.length) return { intent: "scheme_info", kb, confidence: 0.8, reason: "mentions an approved item" };
  if (has(R.schemeWord)) return { intent: "scheme_info", kb: [], confidence: 0.75, reason: "scheme question, no approved item" };
  if (has(R.greeting)) return { intent: "greeting", kb: [], confidence: 0.9, reason: "greeting" };
  return { intent: "out_of_scope", kb: [], confidence: 0.4, reason: "no rule matched" };
}

/** "Which papers do I need for a loan?" — credit readiness, never upload help. */
export function isLoanDocsQuestion(q: string): boolean {
  const s = q.toLowerCase();
  return R.loanWord.test(s) && R.docsWord.test(s) && !/upload|अपलोड|कैसे भेज|kaise bhej/.test(s);
}

/** Code-level policy net: these patterns always mean a decision request, whatever a model says. */
export function isDecisionRequest(q: string): boolean {
  return R.decision.test(q.toLowerCase());
}
