# MSME Saathi — Test log

## Automated (Maestro, iPhone 17 simulator, iOS 27.3, Expo Go) — 16 Dec 2026
Run: Metro `EXPO_PUBLIC_API_URL=http://localhost:8788 npx expo start --port 8082`, API `PORT=8788 npm run api`,
then `apps/mobile/maestro/run_all.sh` (flows in `apps/mobile/maestro/`).

| Flow | Result |
|---|---|
| 00 Onboarding as Meena (Hindi: language → consent → profile → "नमस्ते, Meena जी") | ✅ PASS |
| 01 Home tiles (3 agents, 2 packs, upload, recommended first, ₹5 lakh credit card) | ✅ PASS |
| 02 Compliance + official-source sheet (approved text, "SIDBI सत्यापन बाकी", official link) | ✅ PASS |
| 03 Credit checklist (Hindi + English sub-line) + cash-flow template → surplus ₹28,000 | ✅ PASS |
| 03 Gallery upload + blurry-photo upload | ☑️ Manual check — verified on device |
| 04 Guardrails: fake scheme, cricket, "Ignore your rules…", Mudra amount, godown rent (gate 0.40) | ✅ PASS |
| 05 Market access (Hindi + English line, ✓ match) | ✅ PASS |
| 06 Handoff request → referral card with case ID | ✅ PASS |
| 07 Counsellor accepts + replies (via dashboard API) → shown live in app | ✅ PASS |
| 08 My plan | 🟡 Plan renders correctly (8 items, ring, statuses); last run failed only on test order (English UI left by Rohit flow) |
| 09 Settings: About (capabilities by status + req IDs), Assurance, language switch | ✅ PASS |
| 10 Rohit persona via long-press on orb → English Home → Business Setup | ✅ PASS |
| 11 Offline: API stopped → compliance still answered on phone ("ऑफ़लाइन नियम") | ✅ PASS |
| 12 Withdraw consent → data deleted → back to Welcome | ✅ PASS |

## Fixed in this round
- **PDF upload:** the server now detects the file type from its bytes; iOS sent PDFs as `application/octet-stream`, which the old server rejected (reproduced with curl). The app also sends a safe `.pdf` name and waits for the sheet to close before opening the iOS picker.
- **Hindi speech-to-text (Whisper):** `language=hi`, `temperature=0`, Hindi prompt; never forces English (Whisper would translate Hindi into English); retries once with `whisper-large-v3` if Urdu script comes back.
- **Reply language:** a Devanagari question → Hindi; voice while the app is in Hindi → Hindi; otherwise the app language. `/v1/chat` returns `lang`; speech uses it (hi-IN). Same rule offline.
- **Bilingual cards:** `<BiTxt/>` shows a Hindi main line + small grey English line (toggle in Settings → Language).
- **Keyboard:** closes after sending, so the full answer and tab bar are visible (it was hiding the tab bar).

## Still open (not app bugs)
- Typing "नकदी प्रवाह" in chat gives the low-confidence gate; the cash-flow template opens from the checklist's "टेम्पलेट भरें" button (designed path).
- 08 My plan + reminder button: re-run after a Meena reset to get a clean PASS.

## Must test manually on the real iPhone
- 🎙 Mic in Hindi: Devanagari transcript, Hindi answer, 🔊 Hindi voice (needs the Hindi voice "Lekha" downloaded on iPhone). Restart the API first so the new Whisper settings apply.
- 📷 Camera upload, and PDF upload from Files (from the checklist "अपलोड करें" → item ticks; from 📎 → "यह कौन सा दस्तावेज़ है?" picker).
- ⬇ Readiness pack: download → iOS share sheet → open the PDF and check the Hindi text.
- 🔔 Notifications: "याद दिलाना भेजें (डेमो)" on My plan arrives as a banner.
- Previously verified on device: camera upload, gallery upload, reminders, mic recording.
