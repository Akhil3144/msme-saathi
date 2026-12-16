# MSME Saathi — Manual test log (iPhone, Expo Go + APK)

## Working
- Camera photo upload: document read correctly, correct data shown (S2)
- Reminders / notifications from My plan: arrive on phone
- Mic records (after Groq STT key added)

## Not working
- PDF upload: shows an error (from checklist Upload and from 📎)
- Hindi voice: speech is not transcribed as Hindi (Devanagari)
- Answers come in English, not Hindi with English sub-line as in the demo video

## Config
- STT: Groq Whisper (STT_PROVIDER=openai_compatible_whisper)
- TTS: phone voice (iPhone needs Hindi voice "Lekha" downloaded)

## Not yet tested
- Guardrails (fake scheme, cricket, injection, Mudra, godown rent)
- Handoff with counsellor reply
- PDF readiness pack Hindi rendering
- Settings (About, Assurance, language), Rohit persona, offline mode, withdraw consent